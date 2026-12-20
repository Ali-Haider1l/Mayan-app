import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { IsString, IsUUID, MaxLength } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
class CheckoutDto { @IsUUID() planId!: string; @IsString() @MaxLength(128) idempotencyKey!: string; }
class WebhookDto { @IsUUID() paymentId!: string; @IsString() status!: 'SUCCEEDED' | 'FAILED'; @IsString() providerReference!: string; }
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}
  @Get('plans') plans() { return this.billing.listPlans(); }
  @Post('checkout') @UseGuards(JwtAuthGuard) checkout(@Req() req: AuthenticatedRequest, @Body() body: CheckoutDto) { return this.billing.checkout(req.user.id, body.planId, body.idempotencyKey); }
  @Post('webhook') webhook(@Body() body: WebhookDto, @Headers('x-mayan-signature') signature: string) { return this.billing.webhook(body, signature); }
}
