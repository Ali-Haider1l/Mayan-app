import { BadRequestException, Injectable } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
@Injectable()
export class MyListService {
  constructor(private readonly prisma: PrismaService) {}
  list(profileId: string) {
    if (!profileId) throw new BadRequestException('profileId is required');
    return this.prisma.myListItem.findMany({ where: { profileId }, orderBy: { createdAt: 'desc' }, include: { content: true } });
  }
  add(input: { userId: string; profileId: string; contentId: string }) {
    if (!input.userId || !input.profileId || !input.contentId) throw new BadRequestException('Invalid list payload');
    return this.prisma.myListItem.upsert({ where: { profileId_contentId: { profileId: input.profileId, contentId: input.contentId } }, create: input, update: {} });
  }
  async remove(profileId: string, contentId: string) {
    if (!profileId) throw new BadRequestException('profileId is required');
    await this.prisma.myListItem.deleteMany({ where: { profileId, contentId } });
    return { success: true };
  }
}
