import { Body, Controller, Delete, Param, Post, Req, UseGuards } from '@nestjs/common';
import { IsUUID } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { PlaybackService } from './playback.service';
class CreatePlaybackDto { @IsUUID() profileId!: string; @IsUUID() contentId!: string; }
@Controller('playback')
@UseGuards(JwtAuthGuard, RedisRateLimitGuard)
export class PlaybackController {
  constructor(private readonly playback: PlaybackService) {}
  @Post('sessions') create(@Req() req: AuthenticatedRequest, @Body() body: CreatePlaybackDto) { return this.playback.createSession(req.user.id, req.user.deviceId, body); }
  @Delete('sessions/:id') stop(@Req() req: AuthenticatedRequest, @Param('id') id: string) { return this.playback.stop(req.user.id, id); }
}
