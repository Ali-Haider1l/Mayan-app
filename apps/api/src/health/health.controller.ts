import { Controller, Get, ServiceUnavailableException } from '@nestjs/common';
import { PrismaService } from '../database/prisma.service';
import { RedisService } from '../redis/redis.service';
import { HealthService } from './health.service';
@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService, private readonly prisma: PrismaService, private readonly redis: RedisService) {}
  @Get() check() { return { data: this.healthService.check(), meta: { requestId: null }, error: null }; }
  @Get('ready') async ready() {
    try { await this.prisma.$queryRawUnsafe('SELECT 1'); await this.redis.ping(); return { status: 'ready', database: 'ok', redis: 'ok' }; }
    catch { throw new ServiceUnavailableException('A required dependency is unavailable'); }
  }
}
