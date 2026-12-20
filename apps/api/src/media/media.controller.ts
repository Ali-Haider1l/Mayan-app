import { Body, Controller, Get, Post, UseGuards } from '@nestjs/common';
import { IsString, MaxLength } from 'class-validator';
import { AdminGuard } from '../auth/guards/admin.guard';
import { JwtAuthGuard } from '../auth/guards/jwt-auth.guard';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { MediaService } from './media.service';
class UploadUrlDto { @IsString() contentId!: string; @IsString() @MaxLength(160) fileName!: string; @IsString() @MaxLength(120) contentType!: string; }
class TranscodeDto { @IsString() contentId!: string; @IsString() sourceKey!: string; }
@Controller('admin/media')
@UseGuards(JwtAuthGuard, AdminGuard, RedisRateLimitGuard)
export class MediaController {
  constructor(private readonly media: MediaService) {}
  @Get('jobs') jobs() { return this.media.listJobs(); }
  @Post('upload-url') uploadUrl(@Body() body: UploadUrlDto) { return this.media.createUploadUrl(body); }
  @Post('transcode') transcode(@Body() body: TranscodeDto) { return this.media.enqueueTranscode(body.contentId, body.sourceKey); }
}
