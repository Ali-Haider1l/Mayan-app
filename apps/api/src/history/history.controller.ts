import { Body, Controller, Get, Post, Query, Req, UseGuards } from '@nestjs/common';
import { IsNumber, IsOptional, IsUUID, Min } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { HistoryService } from './history.service';
class HistoryDto { @IsUUID() profileId!: string; @IsUUID() contentId!: string; @IsNumber() @Min(0) positionSeconds!: number; @IsOptional() @IsNumber() @Min(0) durationSeconds?: number; }
@Controller('history')
@UseGuards(JwtAuthGuard)
export class HistoryController {
  constructor(private readonly service: HistoryService) {}
  @Get() list(@Req() req: AuthenticatedRequest, @Query('profileId') profileId: string) { return this.service.list(req.user.id, profileId); }
  @Post() record(@Req() req: AuthenticatedRequest, @Body() body: HistoryDto) { return this.service.record({ ...body, userId: req.user.id }); }
}
