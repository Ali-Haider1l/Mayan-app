import { Controller, Get } from '@nestjs/common';
import { HealthService } from './health.service';

@Controller('health')
export class HealthController {
  constructor(private readonly healthService: HealthService) {}

  @Get()
  check() {
    return {
      data: this.healthService.check(),
      meta: { requestId: null },
      error: null,
    };
  }
}
