import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { BillingController } from './billing.controller';
import { BillingService } from './billing.service';
import { AdminBillingController } from './admin-billing.controller';
@Module({ imports: [AuthModule], controllers: [BillingController, AdminBillingController], providers: [BillingService] })
export class BillingModule {}
