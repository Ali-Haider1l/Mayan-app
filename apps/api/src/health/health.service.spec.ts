import { HealthService } from './health.service';

describe('HealthService', () => {
  it('returns an ok status and a timestamp', () => {
    const service = new HealthService();

    const result = service.check();

    expect(result.status).toBe('ok');
    expect(result.timestamp).toEqual(expect.any(String));
    expect(Number.isNaN(Date.parse(result.timestamp))).toBe(false);
  });
});
