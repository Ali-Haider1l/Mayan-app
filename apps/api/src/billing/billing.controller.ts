import { Body, Controller, Get, Headers, Post, Req, UseGuards } from '@nestjs/common';
import { IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { BillingService } from './billing.service';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
class CheckoutDto { @IsUUID() planId!: string; @IsString() @MaxLength(128) idempotencyKey!: string; }
class WebhookDto { @IsUUID() paymentId!: string; @IsIn(['SUCCEEDED', 'FAILED']) status!: 'SUCCEEDED' | 'FAILED'; @IsString() providerReference!: string; }
@Controller('billing')
export class BillingController {
  constructor(private readonly billing: BillingService) {}
  @Get('plans') plans() { return this.billing.listPlans(); }
  @Get('me') @UseGuards(JwtAuthGuard) me(@Req() req: AuthenticatedRequest) { return this.billing.mySubscription(req.user.id); }
  @Post('checkout') @UseGuards(JwtAuthGuard, RedisRateLimitGuard) checkout(@Req() req: AuthenticatedRequest, @Body() body: CheckoutDto) { return this.billing.checkout(req.user.id, body.planId, body.idempotencyKey); }
  @Post('webhook') webhook(@Body() body: WebhookDto, @Headers('x-mayan-signature') signature: string, @Req() req: { rawBody?: Buffer }) { return this.billing.webhook(body, signature, req.rawBody); }
}
