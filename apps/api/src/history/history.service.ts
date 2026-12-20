import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}
  async list(userId: string, profileId: string) {
    if (!profileId) throw new BadRequestException('profileId is required');
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    return this.prisma.watchHistory.findMany({ where: { userId, profileId }, orderBy: { updatedAt: 'desc' }, include: { content: true }, take: 100 });
  }
  async record(input: { userId: string; profileId: string; contentId: string; positionSeconds: number; durationSeconds?: number }) {
    if (!input.profileId || !input.contentId || !Number.isFinite(input.positionSeconds) || input.positionSeconds < 0) throw new BadRequestException('Invalid history payload');
    const profile = await this.prisma.profile.findFirst({ where: { id: input.profileId, userId: input.userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    return this.prisma.watchHistory.upsert({ where: { profileId_contentId: { profileId: input.profileId, contentId: input.contentId } }, create: input, update: { positionSeconds: input.positionSeconds, durationSeconds: input.durationSeconds } });
  }
}
