import { Injectable, ServiceUnavailableException } from '@nestjs/common';

export interface SmsSender {
  sendOtp(phoneNumber: string, code: string): Promise<void>;
}

@Injectable()
export class UnconfiguredSmsSender implements SmsSender {
  async sendOtp(_phoneNumber: string, _code: string): Promise<void> {
    throw new ServiceUnavailableException('SMS provider is not configured');
  }
}
