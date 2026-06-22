import { Controller, Get } from '@nestjs/common';
import {
  HealthCheck,
  HealthCheckService,
  TypeOrmHealthIndicator,
} from '@nestjs/terminus';
import { RedisLockService } from '../redis/redis-lock.service';
import { RabbitMqService } from '../messaging/rabbitmq.service';

@Controller('health')
export class HealthController {
  constructor(
    private readonly health: HealthCheckService,
    private readonly db: TypeOrmHealthIndicator,
    private readonly redisLockService: RedisLockService,
    private readonly rabbitMqService: RabbitMqService,
  ) {}

  @Get('live')
  live(): { status: string } {
    return { status: 'ok' };
  }

  @Get('ready')
  @HealthCheck()
  ready() {
    return this.health.check([
      () => this.db.pingCheck('database'),
      async () => {
        const redisOk = await this.redisLockService.ping();
        return { redis: { status: redisOk ? 'up' : 'down' } };
      },
      async () => ({
        rabbitmq: { status: this.rabbitMqService.isConnected() ? 'up' : 'down' },
      }),
    ]);
  }
}
