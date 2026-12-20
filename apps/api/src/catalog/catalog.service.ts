import { Injectable, NotFoundException } from '@nestjs/common';
import { ContentStatus, ContentType, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService) {}

  async list(input: { type?: string; category?: string; limit: number }) {
    const take = Math.min(Math.max(input.limit || 24, 1), 100);
    const type = input.type && Object.values(ContentType).includes(input.type as ContentType)
      ? (input.type as ContentType) : undefined;
    return this.prisma.content.findMany({
      where: { status: ContentStatus.PUBLISHED, ...(type ? { type } : {}),
        ...(input.category ? { categories: { some: { category: { slug: input.category } } } } : {}) },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], take,
      include: { categories: { include: { category: true } }, assets: { where: { kind: 'POSTER' }, take: 1 } },
    });
  }

  async detail(slug: string) {
    const item = await this.prisma.content.findFirst({
      where: { slug, status: ContentStatus.PUBLISHED },
      include: { categories: { include: { category: true } }, assets: true,
        seasons: { orderBy: { seasonNumber: 'asc' }, include: { episodes: { where: { status: ContentStatus.PUBLISHED }, orderBy: { episodeNumber: 'asc' } } } } },
    });
    if (!item) throw new NotFoundException('Content not found');
    return item;
  }

  rails(platform: string) {
    return this.prisma.homeRail.findMany({ where: { isActive: true, platforms: { has: platform } },
      orderBy: { sortOrder: 'asc' }, include: { items: { orderBy: { sortOrder: 'asc' }, include: { content: true } } } });
  }

  search(query: string, limit: number) {
    const q = query.trim();
    if (!q) return Promise.resolve([]);
    return this.prisma.content.findMany({ where: { status: ContentStatus.PUBLISHED,
      OR: [{ title: { contains: q, mode: Prisma.QueryMode.insensitive } },
        { description: { contains: q, mode: Prisma.QueryMode.insensitive } }] },
      take: Math.min(Math.max(limit, 1), 50), orderBy: { publishedAt: 'desc' } });
  }
}
