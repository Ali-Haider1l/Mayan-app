import { Injectable, ForbiddenException, NotFoundException, ServiceUnavailableException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { AssetKind, ContentStatus, SubscriptionStatus } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { ProviderService } from '../providers/provider.service';
@Injectable()
export class PlaybackService {
  constructor(private readonly prisma: PrismaService, private readonly jwt: JwtService, private readonly providers: ProviderService) {}
  async createSession(userId: string, deviceId: string, input: { profileId: string; contentId: string }) {
    const profile = await this.prisma.profile.findFirst({ where: { id: input.profileId, userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    const content = await this.prisma.content.findFirst({ where: { id: input.contentId, status: ContentStatus.PUBLISHED }, select: { id: true, providerId: true, providerContentId: true } });
    if (!content) throw new NotFoundException('Published content not found');
    const now = new Date();
    const [subscription, entitlement] = await Promise.all([
      this.prisma.subscription.findFirst({ where: { userId, status: SubscriptionStatus.ACTIVE, currentPeriodEnd: { gt: now } }, select: { id: true } }),
      this.prisma.entitlement.findFirst({ where: { userId, contentId: input.contentId, revokedAt: null, startsAt: { lte: now }, OR: [{ expiresAt: null }, { expiresAt: { gt: now } }] }, select: { id: true } }),
    ]);
    if (!subscription && !entitlement) throw new ForbiddenException('An active entitlement is required');
    if (content.providerId) {
      if (!content.providerContentId) throw new ServiceUnavailableException('Provider content mapping is missing');
      const user = await this.prisma.user.findUnique({ where: { id: userId }, select: { countryCode: true } });
      if (!user) throw new ForbiddenException('Account not found');
      const resolved = await this.providers.resolvePlayback({ providerId: content.providerId, providerContentId: content.providerContentId, userId, deviceId, profileId: input.profileId, countryCode: user.countryCode });
      const session = await this.prisma.playbackSession.create({ data: { userId, profileId: input.profileId, contentId: input.contentId, deviceId, providerKey: resolved.providerCode, manifestUrl: resolved.manifestUrl, expiresAt: resolved.expiresAt } });
      return { sessionId: session.id, manifestUrl: resolved.manifestUrl, format: resolved.format, expiresAt: resolved.expiresAt, drm: resolved.drm };
    }
    const edgeUrl = process.env.PLAYBACK_EDGE_URL;
    const secret = process.env.PLAYBACK_TOKEN_SECRET;
    if (!edgeUrl || !secret) throw new ServiceUnavailableException('Secure playback edge is not configured');
    const manifest = await this.prisma.mediaAsset.findFirst({ where: { contentId: input.contentId, kind: AssetKind.HLS_MANIFEST }, orderBy: { createdAt: 'desc' } });
    if (!manifest) throw new ServiceUnavailableException('This title has not completed HLS packaging');
    const expiresAt = new Date(Date.now() + 4 * 60 * 60 * 1000);
    const token = await this.jwt.signAsync({ sub: userId, deviceId, contentId: input.contentId, scope: 'playback' }, { secret, expiresIn: '4h' });
    const manifestUrl = `${(edgeUrl.endsWith('/') ? edgeUrl.slice(0, -1) : edgeUrl)}/${manifest.storageKey}?token=${encodeURIComponent(token)}`;
    const session = await this.prisma.playbackSession.create({ data: { userId, profileId: input.profileId, contentId: input.contentId, deviceId, providerKey: 'first-party-edge', manifestUrl, expiresAt } });
    return { sessionId: session.id, manifestUrl, format: 'HLS', expiresAt, drm: { enabled: false, reason: 'DRM provider is not configured' } };
  }
  async stop(userId: string, sessionId: string) {
    const result = await this.prisma.playbackSession.deleteMany({ where: { id: sessionId, userId } });
    if (!result.count) throw new NotFoundException('Playback session not found');
    return { success: true };
  }
}
