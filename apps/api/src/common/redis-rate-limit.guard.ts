import { CanActivate, ExecutionContext, Injectable, ServiceUnavailableException, TooManyRequestsException } from '@nestjs/common';
import { createHash } from 'node:crypto';
import { RedisService } from '../redis/redis.service';
@Injectable()
export class RedisRateLimitGuard implements CanActivate {
  constructor(private readonly redis: RedisService) {}
  async canActivate(context: ExecutionContext): Promise<boolean> {
    const req = context.switchToHttp().getRequest<{ ip?: string; path?: string }>();
    const ip = req.ip ?? 'unknown';
    const path = req.path ?? 'unknown';
    const fingerprint = createHash('sha256').update(ip).digest('hex').slice(0, 24);
    try {
      const count = await this.redis.incrementWindow(`rl:${path}:${fingerprint}`, 60);
      if (count > 30) throw new TooManyRequestsException('Rate limit exceeded');
      return true;
    } catch (error) {
      if (error instanceof TooManyRequestsException) throw error;
      throw new ServiceUnavailableException('Rate limiting service is unavailable');
    }
  }
}
