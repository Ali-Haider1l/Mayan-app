import { Body, Controller, Get, Param, Patch, Post, UseGuards } from '@nestjs/common';
import { IsBoolean, IsObject, IsOptional, IsString, MaxLength } from 'class-validator';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { ProviderService } from './provider.service';
class CreateProviderDto { @IsString() @MaxLength(64) code!: string; @IsString() @MaxLength(120) name!: string; @IsString() adapterType!: string; @IsObject() config!: object; @IsOptional() @IsBoolean() isActive?: boolean; }
class UpdateProviderDto { @IsOptional() @IsString() name?: string; @IsOptional() @IsString() adapterType?: string; @IsOptional() @IsObject() config?: object; @IsOptional() @IsBoolean() isActive?: boolean; }
@Controller('admin/providers')
@UseGuards(JwtAuthGuard, AdminGuard, RedisRateLimitGuard)
export class AdminProviderController {
  constructor(private readonly providers: ProviderService) {}
  @Get() list() { return this.providers.list(); }
  @Post() create(@Body() body: CreateProviderDto) { return this.providers.create(body); }
  @Patch(':id') update(@Param('id') id: string, @Body() body: UpdateProviderDto) { return this.providers.update(id, body); }
}
