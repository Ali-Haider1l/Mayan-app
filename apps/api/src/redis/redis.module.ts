import { Global, Module } from '@nestjs/common';
import { RedisService } from './redis.service';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
@Global()
@Module({ providers: [RedisService, RedisRateLimitGuard], exports: [RedisService, RedisRateLimitGuard] })
export class RedisModule {}
