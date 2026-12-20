import { BadRequestException, Injectable, NotFoundException } from '@nestjs/common';
import { AssetKind, ContentStatus, ContentType } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { CreateContentDto } from './dto/create-content.dto';
import { UpdateContentDto } from './dto/update-content.dto';
@Injectable()
export class AdminService {
  constructor(private readonly prisma: PrismaService) {}
  createContent(input: CreateContentDto) { return this.prisma.content.create({ data: input }); }
  async updateContent(id: string, input: UpdateContentDto) {
    await this.requireContent(id);
    return this.prisma.content.update({ where: { id }, data: input });
  }
  async publishContent(id: string) {
    const content = await this.prisma.content.findUnique({ where: { id }, include: { assets: { where: { kind: AssetKind.HLS_MANIFEST }, select: { id: true } } } });
    if (!content) throw new NotFoundException('Content not found');
    if (content.providerId && !content.providerContentId) throw new BadRequestException('Provider content mapping is required before publishing');
    if (content.type !== ContentType.SERIES && !content.providerId && content.assets.length === 0) throw new BadRequestException('A completed HLS package or licensed provider mapping is required before publishing');
    return this.prisma.content.update({ where: { id }, data: { status: ContentStatus.PUBLISHED, publishedAt: new Date() } });
  }
  async unpublishContent(id: string) {
    await this.requireContent(id);
    return this.prisma.content.update({ where: { id }, data: { status: ContentStatus.DRAFT, publishedAt: null } });
  }
  async deleteContent(id: string) {
    await this.requireContent(id);
    await this.prisma.content.delete({ where: { id } });
    return { success: true };
  }
  listContent() { return this.prisma.content.findMany({ orderBy: { updatedAt: 'desc' }, take: 200 }); }
  private async requireContent(id: string) {
    const found = await this.prisma.content.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException('Content not found');
  }
}
