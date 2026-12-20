import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { AdminModule } from './admin/admin.module';
import { BillingModule } from './billing/billing.module';
import { CatalogModule } from './catalog/catalog.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { HistoryModule } from './history/history.module';
import { MediaModule } from './media/media.module';
import { MetricsModule } from './metrics/metrics.module';
import { MyListModule } from './my-list/my-list.module';
import { PlaybackModule } from './playback/playback.module';
import { RedisModule } from './redis/redis.module';
@Module({ imports: [DatabaseModule, RedisModule, AuthModule, AdminModule, MediaModule, MetricsModule, PlaybackModule, BillingModule, CatalogModule, HistoryModule, MyListModule, HealthModule] })
export class AppModule {}
