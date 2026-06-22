import { Global, Inject, Injectable, Module, OnModuleDestroy } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import Redis from 'ioredis';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';

export const REDIS_CLIENT = 'REDIS_CLIENT';

@Injectable()
export class RedisLockService implements OnModuleDestroy {
  constructor(
    @InjectPinoLogger(RedisLockService.name) private readonly logger: PinoLogger,
    private readonly configService: ConfigService,
    @Inject(REDIS_CLIENT) private readonly redis: Redis,
  ) {}

  private get lockTtlSeconds(): number {
    return this.configService.get<number>('lockTtlSeconds', 30);
  }

  async acquireWalletLock(walletId: string): Promise<string | null> {
    return this.acquireLockInternal(`lock:wallet:${walletId}`);
  }

  async acquireTransferLock(transferId: string): Promise<string | null> {
    return this.acquireLockInternal(`lock:transfer:${transferId}`);
  }

  async acquireLock(key: string): Promise<string | null> {
    return this.acquireLockInternal(key);
  }

  async releaseLock(key: string, token: string): Promise<void> {
    const script = `
      if redis.call("get", KEYS[1]) == ARGV[1] then
        return redis.call("del", KEYS[1])
      else
        return 0
      end
    `;
    try {
      await this.redis.eval(script, 1, key, token);
    } catch (error) {
      this.logger.warn({ error, key }, 'Failed to release redis lock');
    }
  }

  async ping(): Promise<boolean> {
    const result = await this.redis.ping();
    return result === 'PONG';
  }

  async onModuleDestroy(): Promise<void> {
    await this.redis.quit();
  }

  private async acquireLockInternal(key: string): Promise<string | null> {
    const token = `${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const result = await this.redis.set(key, token, 'EX', this.lockTtlSeconds, 'NX');
    return result === 'OK' ? token : null;
  }
}

const redisProvider = {
  provide: REDIS_CLIENT,
  useFactory: (configService: ConfigService) =>
    new Redis({
      host: configService.get<string>('redis.host'),
      port: configService.get<number>('redis.port'),
      maxRetriesPerRequest: 3,
    }),
  inject: [ConfigService],
};

@Global()
@Module({
  providers: [redisProvider, RedisLockService],
  exports: [RedisLockService, REDIS_CLIENT],
})
export class RedisModule {}
