import { Body, Controller, Post } from '@nestjs/common';
import { AuthService } from './auth.service';
import { UseGuards } from '@nestjs/common';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';

@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Post('otp/request')
  @UseGuards(RedisRateLimitGuard)
  async requestOtp(@Body() body: RequestOtpDto) {
    return {
      data: await this.auth.requestOtp(body.phoneNumber, body.countryCode),
      meta: { requestId: null },
      error: null,
    };
  }

  @Post('otp/verify')
  async verifyOtp(@Body() body: VerifyOtpDto) {
    return {
      data: await this.auth.verifyOtp(body),
      meta: { requestId: null },
      error: null,
    };
  }
}
