import { Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { AuthController } from './auth.controller';
import { AuthService } from './auth.service';
import { UnconfiguredSmsSender } from './sms-sender';

@Module({
  imports: [JwtModule.register({})],
  controllers: [AuthController],
  providers: [
    AuthService,
    UnconfiguredSmsSender,
    { provide: 'SMS_SENDER', useExisting: UnconfiguredSmsSender },
  ],
  exports: [AuthService],
})
export class AuthModule {}
