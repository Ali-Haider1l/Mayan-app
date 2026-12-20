export interface HealthStatus {
  status: 'ok';
  timestamp: string;
}

export class HealthService {
  check(): HealthStatus {
    return {
      status: 'ok',
      timestamp: new Date().toISOString(),
    };
  }
}
