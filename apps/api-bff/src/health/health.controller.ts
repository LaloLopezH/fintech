import { Controller, Get } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { CircuitBreakerService } from '../resilience/circuit-breaker.service';

interface ServiceHealth {
  name: string;
  status: 'up' | 'down';
  circuitState: string;
}

@ApiTags('health')
@Controller('health')
export class HealthController {
  constructor(
    private readonly config: ConfigService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  @Get()
  @ApiOperation({ summary: 'Aggregate health status' })
  async aggregate() {
    const services = await this.checkServices();
    const allUp = services.every((s) => s.status === 'up');
    return {
      status: allUp ? 'ok' : 'degraded',
      services,
      timestamp: new Date().toISOString(),
    };
  }

  @Get('live')
  @ApiOperation({ summary: 'Liveness probe' })
  live() {
    return { status: 'ok' };
  }

  @Get('readiness')
  @ApiOperation({ summary: 'Readiness probe (aggregate)' })
  async readiness() {
    return this.aggregate();
  }

  private async checkServices(): Promise<ServiceHealth[]> {
    const serviceMap = this.config.get<Record<string, string>>('services') ?? {};
    const apiKey = this.config.get<string>('internalApiKey');

    const checks = Object.entries(serviceMap).map(async ([name, baseUrl]) => {
      try {
        await axios.get(`${baseUrl}/health/live`, {
          timeout: 3000,
          headers: { 'X-Internal-Api-Key': apiKey },
        });
        return {
          name,
          status: 'up' as const,
          circuitState: this.circuitBreaker.getState(name),
        };
      } catch {
        return {
          name,
          status: 'down' as const,
          circuitState: this.circuitBreaker.getState(name),
        };
      }
    });

    return Promise.all(checks);
  }
}
