import { Injectable, OnModuleDestroy } from '@nestjs/common';
import Redis from 'ioredis';
@Injectable()
export class RedisService implements OnModuleDestroy {
  private readonly client = new Redis(process.env.REDIS_URL ?? 'redis://127.0.0.1:6379', { lazyConnect: true, maxRetriesPerRequest: 1, enableOfflineQueue: false });
  async ping() { await this.ensureConnected(); return this.client.ping(); }
  async get(key: string) { await this.ensureConnected(); return this.client.get(key); }
  async set(key: string, value: string, ttlSeconds: number) { await this.ensureConnected(); await this.client.set(key, value, 'EX', ttlSeconds); }
  async incrementWindow(key: string, ttlSeconds: number) {
    await this.ensureConnected();
    const count = await this.client.incr(key);
    if (count === 1) await this.client.expire(key, ttlSeconds);
    return count;
  }
  async enqueue(queue: string, payload: unknown) { await this.ensureConnected(); await this.client.lpush(queue, JSON.stringify(payload)); }
  private async ensureConnected() { if (this.client.status === 'wait') await this.client.connect(); }
  async onModuleDestroy() { if (this.client.status !== 'end') await this.client.quit(); }
}
