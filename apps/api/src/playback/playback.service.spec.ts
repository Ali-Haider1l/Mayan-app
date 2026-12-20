import { ForbiddenException } from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { PrismaService } from '../database/prisma.service';
import { PlaybackService } from './playback.service';

describe('PlaybackService', () => {
  it('rejects a profile that does not belong to the authenticated user', async () => {
    const prisma = { profile: { findFirst: jest.fn().mockResolvedValue(null) } } as unknown as PrismaService;
    const jwt = {} as JwtService;
    const service = new PlaybackService(prisma, jwt, {} as any);
    await expect(service.createSession('user-a', 'device-a', { profileId: 'profile-b', contentId: 'content-a' })).rejects.toBeInstanceOf(ForbiddenException);
  });
});
