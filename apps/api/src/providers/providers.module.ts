import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { AdminProviderController } from './admin-provider.controller';
import { ProviderService } from './provider.service';
@Module({ imports: [AuthModule], controllers: [AdminProviderController], providers: [ProviderService], exports: [ProviderService] })
export class ProvidersModule {}
