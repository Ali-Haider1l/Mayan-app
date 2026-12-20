import { AuthService } from './auth.service';

describe('AuthService OTP primitives', () => {
  it('creates a salted hash that verifies only the matching code', () => {
    const service = new AuthService({} as never, {} as never, {} as never);
    const hash = service.hashOtp('123456', 'salt-value');

    expect(service.verifyOtpHash('123456', 'salt-value', hash)).toBe(true);
    expect(service.verifyOtpHash('123457', 'salt-value', hash)).toBe(false);
  });
});
