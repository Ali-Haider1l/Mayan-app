import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class HistoryService {
  constructor(private readonly prisma: PrismaService) {}
  list(userId: string, profileId: string) {
    if (!userId || !profileId) throw new BadRequestException('userId and profileId are required');
    return this.prisma.watchHistory.findMany({ where: { userId, profileId }, orderBy: { updatedAt: 'desc' }, include: { content: true }, take: 100 });
  }
  async record(input: { userId: string; profileId: string; contentId: string; positionSeconds: number; durationSeconds?: number }) {
    if (!input.userId || !input.profileId || !input.contentId || !Number.isFinite(input.positionSeconds) || input.positionSeconds < 0)
      throw new BadRequestException('Invalid history payload');
    return this.prisma.watchHistory.upsert({ where: { profileId_contentId: { profileId: input.profileId, contentId: input.contentId } },
      create: { ...input }, update: { positionSeconds: input.positionSeconds, durationSeconds: input.durationSeconds } });
  }
}
