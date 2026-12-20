import { Injectable } from '@nestjs/common';
import { Counter, Histogram, Registry, collectDefaultMetrics } from 'prom-client';
@Injectable()
export class MetricsService {
  readonly registry = new Registry();
  private readonly requests: Counter<string>;
  private readonly latency: Histogram<string>;
  constructor() {
    collectDefaultMetrics({ register: this.registry });
    this.requests = new Counter({ name: 'mayan_http_requests_total', help: 'HTTP requests served by the API', labelNames: ['method', 'status'], registers: [this.registry] });
    this.latency = new Histogram({ name: 'mayan_http_request_duration_seconds', help: 'HTTP request duration in seconds', labelNames: ['method', 'status'], buckets: [0.05, 0.1, 0.25, 0.5, 1, 2, 5], registers: [this.registry] });
  }
  observe(method: string, status: number, durationMs: number) {
    const labels = { method, status: String(status) };
    this.requests.inc(labels);
    this.latency.observe(labels, durationMs / 1000);
  }
  scrape() { return this.registry.metrics(); }
  get contentType() { return this.registry.contentType; }
}
