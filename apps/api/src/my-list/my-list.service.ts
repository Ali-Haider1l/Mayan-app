import { BadRequestException, ForbiddenException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class MyListService {
  constructor(private readonly prisma: PrismaService) {}
  async list(userId: string, profileId: string) {
    if (!profileId) throw new BadRequestException('profileId is required');
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    return this.prisma.myListItem.findMany({ where: { userId, profileId }, orderBy: { createdAt: 'desc' }, include: { content: true } });
  }
  async add(input: { userId: string; profileId: string; contentId: string }) {
    if (!input.profileId || !input.contentId) throw new BadRequestException('Invalid list payload');
    const profile = await this.prisma.profile.findFirst({ where: { id: input.profileId, userId: input.userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    return this.prisma.myListItem.upsert({ where: { profileId_contentId: { profileId: input.profileId, contentId: input.contentId } }, create: input, update: {} });
  }
  async remove(userId: string, profileId: string, contentId: string) {
    if (!profileId) throw new BadRequestException('profileId is required');
    const profile = await this.prisma.profile.findFirst({ where: { id: profileId, userId }, select: { id: true } });
    if (!profile) throw new ForbiddenException('Profile does not belong to this account');
    await this.prisma.myListItem.deleteMany({ where: { userId, profileId, contentId } });
    return { success: true };
  }
}
