import { Module } from '@nestjs/common';
import { AuthModule } from './auth/auth.module';
import { CatalogModule } from './catalog/catalog.module';
import { DatabaseModule } from './database/database.module';
import { HealthModule } from './health/health.module';
import { HistoryModule } from './history/history.module';
import { MyListModule } from './my-list/my-list.module';

@Module({ imports: [DatabaseModule, AuthModule, CatalogModule, HistoryModule, MyListModule, HealthModule] })
export class AppModule {}
