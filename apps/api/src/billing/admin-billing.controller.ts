import { Body, Controller, Get, Param, Patch, Post, Delete, UseGuards } from '@nestjs/common';
import { IsBoolean, IsDateString, IsIn, IsInt, IsOptional, IsString, IsUUID, MaxLength, Min } from 'class-validator';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { BillingService } from './billing.service';
class CreatePlanDto { @IsString() @MaxLength(64) code!: string; @IsString() @MaxLength(120) name!: string; @IsOptional() @IsString() description?: string; @IsInt() @Min(0) priceMinor!: number; @IsString() @MaxLength(3) currency!: string; @IsIn(['month','year']) interval!: string; }
class UpdatePlanDto { @IsOptional() @IsString() code?: string; @IsOptional() @IsString() name?: string; @IsOptional() @IsString() description?: string; @IsOptional() @IsInt() @Min(0) priceMinor?: number; @IsOptional() @IsString() currency?: string; @IsOptional() @IsIn(['month','year']) interval?: string; @IsOptional() @IsBoolean() isActive?: boolean; }
class GrantEntitlementDto { @IsUUID() userId!: string; @IsOptional() @IsUUID() contentId?: string; @IsString() feature!: string; @IsOptional() @IsDateString() expiresAt?: string; @IsString() source!: string; }
@Controller('admin')
@UseGuards(JwtAuthGuard, AdminGuard)
export class AdminBillingController {
  constructor(private readonly billing: BillingService) {}
  @Get('plans') plans() { return this.billing.listAllPlans(); }
  @Post('plans') createPlan(@Body() body: CreatePlanDto) { return this.billing.createPlan(body); }
  @Patch('plans/:id') updatePlan(@Param('id') id: string, @Body() body: UpdatePlanDto) { return this.billing.updatePlan(id, body); }
  @Post('entitlements') grant(@Body() body: GrantEntitlementDto) { return this.billing.grantEntitlement({ ...body, expiresAt: body.expiresAt ? new Date(body.expiresAt) : undefined }); }
  @Delete('entitlements/:id') revoke(@Param('id') id: string) { return this.billing.revokeEntitlement(id); }
}
