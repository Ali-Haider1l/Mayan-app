import { Injectable, NotFoundException } from '@nestjs/common';
import { ContentStatus, ContentType, Prisma } from '@prisma/client';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';

@Injectable()
export class CatalogService {
  constructor(private readonly prisma: PrismaService, private readonly redis: RedisService) {}
  private async cached<T>(key: string, ttlSeconds: number, load: () => Promise<T>): Promise<T> {
    try { const value = await this.redis.get(key); if (value) return JSON.parse(value) as T; } catch { /* cache is optional; database remains authoritative */ }
    const value = await load();
    try { await this.redis.set(key, JSON.stringify(value), ttlSeconds); } catch { /* cache failure must not fail catalog reads */ }
    return value;
  }
  list(input: { type?: string; category?: string; limit: number }) {
    const take = Math.min(Math.max(input.limit || 24, 1), 100);
    const type = input.type && Object.values(ContentType).includes(input.type as ContentType) ? (input.type as ContentType) : undefined;
    const key = 'catalog:list:' + JSON.stringify({ type, category: input.category ?? '', take });
    return this.cached(key, 45, () => this.prisma.content.findMany({
      where: { status: ContentStatus.PUBLISHED, ...(type ? { type } : {}), ...(input.category ? { categories: { some: { category: { slug: input.category } } } } : {}) },
      orderBy: [{ publishedAt: 'desc' }, { createdAt: 'desc' }], take,
      include: { categories: { include: { category: true } }, assets: { where: { kind: 'POSTER' }, take: 1 } },
    }));
  }
  detail(slug: string) {
    return this.cached('catalog:detail:' + slug, 60, async () => {
      const item = await this.prisma.content.findFirst({ where: { slug, status: ContentStatus.PUBLISHED },
        include: { categories: { include: { category: true } }, assets: true, seasons: { orderBy: { seasonNumber: 'asc' }, include: { episodes: { where: { status: ContentStatus.PUBLISHED }, orderBy: { episodeNumber: 'asc' } } } } } });
      if (!item) throw new NotFoundException('Content not found');
      return item;
    });
  }
  rails(platform: string) {
    return this.cached('catalog:rails:' + platform, 45, () => this.prisma.homeRail.findMany({ where: { isActive: true, platforms: { has: platform } }, orderBy: { sortOrder: 'asc' }, include: { items: { orderBy: { sortOrder: 'asc' }, include: { content: true } } } }));
  }
  search(query: string, limit: number) {
    const q = query.trim();
    if (!q) return Promise.resolve([]);
    const take = Math.min(Math.max(limit, 1), 50);
    return this.cached('catalog:search:' + q.toLowerCase() + ':' + take, 20, () => this.prisma.content.findMany({
      where: { status: ContentStatus.PUBLISHED, OR: [{ title: { contains: q, mode: Prisma.QueryMode.insensitive } }, { description: { contains: q, mode: Prisma.QueryMode.insensitive } }] },
      take, orderBy: { publishedAt: 'desc' },
    }));
  }
}
