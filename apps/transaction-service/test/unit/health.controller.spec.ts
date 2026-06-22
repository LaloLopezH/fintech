import { Test, TestingModule } from '@nestjs/testing';
import { HealthCheckService, TypeOrmHealthIndicator } from '@nestjs/terminus';
import { HealthController } from '../../src/health/health.controller';
import { RedisLockService } from '../../src/redis/redis-lock.service';
import { RabbitMqService } from '../../src/messaging/rabbitmq.service';

describe('HealthController', () => {
  let controller: HealthController;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      controllers: [HealthController],
      providers: [
        {
          provide: HealthCheckService,
          useValue: {
            check: jest.fn(async (checks) => {
              const results = await Promise.all(checks.map((check: () => Promise<unknown>) => check()));
              return { status: 'ok', info: Object.assign({}, ...results), details: {} };
            }),
          },
        },
        {
          provide: TypeOrmHealthIndicator,
          useValue: { pingCheck: jest.fn().mockResolvedValue({ database: { status: 'up' } }) },
        },
        {
          provide: RedisLockService,
          useValue: { ping: jest.fn().mockResolvedValue(true) },
        },
        {
          provide: RabbitMqService,
          useValue: { isConnected: jest.fn().mockReturnValue(true) },
        },
      ],
    }).compile();

    controller = module.get(HealthController);
  });

  it('returns ok on liveness', () => {
    expect(controller.live()).toEqual({ status: 'ok' });
  });

  it('checks postgres, redis and rabbitmq on readiness', async () => {
    const result = await controller.ready();
    expect(result.status).toBe('ok');
  });
});
