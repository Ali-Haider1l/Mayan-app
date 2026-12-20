import { Body, Controller, Get, Post, Query } from '@nestjs/common';
import { HistoryService } from './history.service';
@Controller('history')
export class HistoryController {
  constructor(private readonly service: HistoryService) {}
  @Get() list(@Query('userId') userId: string, @Query('profileId') profileId: string) {
    return this.service.list(userId, profileId);
  }
  @Post() record(@Body() body: { userId: string; profileId: string; contentId: string; positionSeconds: number; durationSeconds?: number }) {
    return this.service.record(body);
  }
}
