import {
  Injectable,
  Inject,
  TooManyRequestsException,
  UnauthorizedException,
  InternalServerErrorException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { createHash, randomBytes, randomInt, scryptSync, timingSafeEqual } from 'node:crypto';
import { PrismaService } from '../database/prisma.service';
import { SmsSender } from './sms-sender';

const OTP_TTL_MS = 5 * 60 * 1000;
const MAX_OTP_ATTEMPTS = 5;
const MAX_REQUESTS_PER_HOUR = 5;

@Injectable()
export class AuthService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly jwt: JwtService,
    @Inject('SMS_SENDER') private readonly sms: SmsSender,
  ) {}

  hashOtp(code: string, salt: string): string {
    return scryptSync(code, salt, 64).toString('hex');
  }

  verifyOtpHash(code: string, salt: string, expectedHex: string): boolean {
    const actual = Buffer.from(this.hashOtp(code, salt), 'hex');
    const expected = Buffer.from(expectedHex, 'hex');
    return actual.length === expected.length && timingSafeEqual(actual, expected);
  }

  async requestOtp(phoneNumber: string, countryCode: string) {
    const since = new Date(Date.now() - 60 * 60 * 1000);
    const recentCount = await this.prisma.otpChallenge.count({
      where: { phoneNumber, createdAt: { gte: since } },
    });
    if (recentCount >= MAX_REQUESTS_PER_HOUR) {
      throw new TooManyRequestsException('OTP request limit reached');
    }

    const code = randomInt(0, 1_000_000).toString().padStart(6, '0');
    const salt = randomBytes(16).toString('hex');
    const challenge = await this.prisma.otpChallenge.create({
      data: {
        phoneNumber,
        countryCode,
        codeHash: `${salt}:${this.hashOtp(code, salt)}`,
        expiresAt: new Date(Date.now() + OTP_TTL_MS),
      },
      select: { id: true },
    });

    try {
      await this.sms.sendOtp(phoneNumber, code);
    } catch (error) {
      await this.prisma.otpChallenge.delete({ where: { id: challenge.id } });
      throw error;
    }

    return { challengeId: challenge.id, expiresInSeconds: OTP_TTL_MS / 1000 };
  }

  async verifyOtp(input: {
    challengeId: string;
    code: string;
    platform: string;
    appVersion: string;
  }) {
    const challenge = await this.prisma.otpChallenge.findUnique({
      where: { id: input.challengeId },
    });
    if (!challenge || challenge.verifiedAt || challenge.expiresAt <= new Date()) {
      throw new UnauthorizedException('OTP challenge is invalid or expired');
    }
    if (challenge.attempts >= MAX_OTP_ATTEMPTS) {
      throw new TooManyRequestsException('OTP attempt limit reached');
    }

    await this.prisma.otpChallenge.update({
      where: { id: challenge.id },
      data: { attempts: { increment: 1 } },
    });

    const [salt, expected] = challenge.codeHash.split(':');
    if (!salt || !expected || !this.verifyOtpHash(input.code, salt, expected)) {
      throw new UnauthorizedException('Invalid OTP');
    }

    const accessSecret = process.env.JWT_ACCESS_SECRET;
    const refreshSecret = process.env.JWT_REFRESH_SECRET;
    if (!accessSecret || !refreshSecret) {
      throw new InternalServerErrorException('Authentication secrets are not configured');
    }

    const existingUser = await this.prisma.user.findUnique({ where: { phoneNumber: challenge.phoneNumber } });
    const result = await this.prisma.$transaction(async (tx) => {
      const claimed = await tx.otpChallenge.updateMany({
        where: { id: challenge.id, verifiedAt: null, expiresAt: { gt: new Date() } },
        data: { verifiedAt: new Date() },
      });
      if (claimed.count !== 1) {
        throw new UnauthorizedException('OTP challenge has already been used or expired');
      }
      const user = await tx.user.upsert({
        where: { phoneNumber: challenge.phoneNumber },
        update: {},
        create: {
          phoneNumber: challenge.phoneNumber,
          countryCode: challenge.countryCode,
          profiles: { create: { name: 'Mayan User', isDefault: true } },
        },
      });
      if (user.status !== 'ACTIVE') {
        throw new UnauthorizedException('Account is not active');
      }
      const device = await tx.device.create({
        data: {
          userId: user.id,
          platform: input.platform,
          appVersion: input.appVersion,
        },
      });
      await tx.otpChallenge.update({
        where: { id: challenge.id },
        data: { userId: user.id },
      });
      return { user, device, isNewUser: !existingUser };
    });

    const accessToken = await this.jwt.signAsync(
      { sub: result.user.id, deviceId: result.device.id, type: 'access' },
      { secret: accessSecret, expiresIn: '15m' },
    );
    const refreshToken = await this.jwt.signAsync(
      { sub: result.user.id, deviceId: result.device.id, type: 'refresh' },
      { secret: refreshSecret, expiresIn: '30d' },
    );
    await this.prisma.refreshSession.create({
      data: {
        userId: result.user.id,
        tokenHash: createHash('sha256').update(refreshToken).digest('hex'),
        expiresAt: new Date(Date.now() + 30 * 24 * 60 * 60 * 1000),
      },
    });

    return {
      isNewUser: result.isNewUser,
      user: { id: result.user.id, phoneNumber: result.user.phoneNumber },
      deviceId: result.device.id,
      accessToken,
      refreshToken,
      tokenType: 'Bearer',
      expiresInSeconds: 900,
    };
  }

  async refreshSession(refreshToken: string) {
    const secret = process.env.JWT_REFRESH_SECRET;
    const accessSecret = process.env.JWT_ACCESS_SECRET;
    if (!secret || !accessSecret) throw new InternalServerErrorException('Authentication secrets are not configured');
    let payload: { sub: string; deviceId: string; type: string };
    try { payload = await this.jwt.verifyAsync(refreshToken, { secret }); }
    catch { throw new UnauthorizedException('Refresh token is invalid or expired'); }
    if (payload.type !== 'refresh' || !payload.sub || !payload.deviceId) throw new UnauthorizedException('Refresh token is invalid');
    const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
    const session = await this.prisma.refreshSession.findUnique({ where: { tokenHash } });
    if (!session || session.userId !== payload.sub || session.revokedAt || session.expiresAt <= new Date()) throw new UnauthorizedException('Refresh session is revoked or expired');
    const [user, device] = await Promise.all([
      this.prisma.user.findUnique({ where: { id: payload.sub } }),
      this.prisma.device.findFirst({ where: { id: payload.deviceId, userId: payload.sub, revokedAt: null } }),
    ]);
    if (!user || user.status !== 'ACTIVE' || !device) throw new UnauthorizedException('Account or device is not active');
    const nextAccess = await this.jwt.signAsync({ sub: user.id, deviceId: device.id, type: 'access' }, { secret: accessSecret, expiresIn: '15m' });
    const nextRefresh = await this.jwt.signAsync({ sub: user.id, deviceId: device.id, type: 'refresh' }, { secret, expiresIn: '30d' });
    const now = new Date();
    await this.prisma.$transaction(async tx => {
      const claimed = await tx.refreshSession.updateMany({ where: { id: session.id, revokedAt: null, expiresAt: { gt: now } }, data: { revokedAt: now } });
      if (claimed.count !== 1) throw new UnauthorizedException('Refresh token has already been used');
      await tx.refreshSession.create({ data: { userId: user.id, tokenHash: createHash('sha256').update(nextRefresh).digest('hex'), expiresAt: new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000) } });
      await tx.device.update({ where: { id: device.id }, data: { lastSeenAt: now } });
    });
    return { accessToken: nextAccess, refreshToken: nextRefresh, tokenType: 'Bearer', expiresInSeconds: 900 };
  }

  async logout(refreshToken: string) {
    const secret = process.env.JWT_REFRESH_SECRET;
    if (!secret) throw new InternalServerErrorException('Authentication secrets are not configured');
    try {
      const payload = await this.jwt.verifyAsync<{ sub: string; type: string }>(refreshToken, { secret });
      if (payload.type === 'refresh' && payload.sub) {
        const tokenHash = createHash('sha256').update(refreshToken).digest('hex');
        await this.prisma.refreshSession.updateMany({ where: { tokenHash, userId: payload.sub, revokedAt: null }, data: { revokedAt: new Date() } });
      }
    } catch { /* logout is idempotent for invalid or expired tokens */ }
    return { success: true };
  }

  async logoutAll(userId: string) {
    const now = new Date();
    await this.prisma.$transaction([
      this.prisma.refreshSession.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } }),
      this.prisma.device.updateMany({ where: { userId, revokedAt: null }, data: { revokedAt: now } }),
    ]);
    return { success: true };
  }

}
