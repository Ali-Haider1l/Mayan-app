import { Module } from '@nestjs/common';
import { AuthModule } from '../auth/auth.module';
import { PlaybackController } from './playback.controller';
import { PlaybackService } from './playback.service';
import { ProvidersModule } from '../providers/providers.module';
@Module({ imports: [AuthModule, ProvidersModule], controllers: [PlaybackController], providers: [PlaybackService] })
export class PlaybackModule {}
