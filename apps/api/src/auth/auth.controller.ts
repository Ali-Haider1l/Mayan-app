import { Body, Controller, Post, Req, UseGuards } from '@nestjs/common';
import { IsString, IsUUID } from 'class-validator';
import { AuthenticatedRequest, JwtAuthGuard } from './guards/jwt-auth.guard';
import { RedisRateLimitGuard } from '../common/redis-rate-limit.guard';
import { AuthService } from './auth.service';
import { RequestOtpDto } from './dto/request-otp.dto';
import { VerifyOtpDto } from './dto/verify-otp.dto';
class RefreshTokenDto { @IsString() refreshToken!: string; }
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}
  @Post('otp/request') @UseGuards(RedisRateLimitGuard)
  async requestOtp(@Body() body: RequestOtpDto) { return { data: await this.auth.requestOtp(body.phoneNumber, body.countryCode), meta: { requestId: null }, error: null }; }
  @Post('otp/verify') @UseGuards(RedisRateLimitGuard)
  async verifyOtp(@Body() body: VerifyOtpDto) { return { data: await this.auth.verifyOtp(body), meta: { requestId: null }, error: null }; }
  @Post('token/refresh') @UseGuards(RedisRateLimitGuard)
  refresh(@Body() body: RefreshTokenDto) { return this.auth.refreshSession(body.refreshToken); }
  @Post('logout') logout(@Body() body: RefreshTokenDto) { return this.auth.logout(body.refreshToken); }
  @Post('logout-all') @UseGuards(JwtAuthGuard) logoutAll(@Req() req: AuthenticatedRequest) { return this.auth.logoutAll(req.user.id); }
}
