import { Test, TestingModule } from '@nestjs/testing';
import { ConfigService } from '@nestjs/config';
import { CircuitBreakerService, CircuitState } from '../../src/circuit-breaker/circuit-breaker.service';

describe('CircuitBreakerService', () => {
  let service: CircuitBreakerService;

  beforeEach(async () => {
    const module: TestingModule = await Test.createTestingModule({
      providers: [
        CircuitBreakerService,
        {
          provide: ConfigService,
          useValue: {
            get: (key: string, defaultValue?: unknown) => {
              if (key === 'circuitBreaker.failureThreshold') return 3;
              if (key === 'circuitBreaker.resetTimeoutMs') return 1000;
              return defaultValue;
            },
          },
        },
      ],
    }).compile();

    service = module.get(CircuitBreakerService);
  });

  it('executes successfully when CLOSED', async () => {
    const result = await service.execute({ name: 'rabbitmq' }, async () => 'ok');
    expect(result).toBe('ok');
    expect(service.getState('rabbitmq')).toBe(CircuitState.CLOSED);
  });

  it('opens after repeated failures', async () => {
    for (let i = 0; i < 3; i++) {
      await expect(
        service.execute({ name: 'redis' }, async () => {
          throw new Error('fail');
        }),
      ).rejects.toThrow('fail');
    }
    expect(service.getState('redis')).toBe(CircuitState.OPEN);
  });
});
