import { Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { DatabaseModule } from './database/database.module';
import { RetryModule } from './retry/retry.module';
import { CircuitBreakerModule } from './circuit-breaker/circuit-breaker.module';
import { RedisModule } from './redis/redis-lock.service';
import { MessagingModule } from './messaging/rabbitmq.service';
import { OutboxModule } from './outbox/outbox.module';
import { InboxModule } from './inbox/inbox.module';
import { LedgerModule } from './ledger/ledger.module';
import { SagaModule } from './saga/saga.module';

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { singleLine: true } }
            : undefined,
      },
    }),
    DatabaseModule,
    RetryModule,
    CircuitBreakerModule,
    RedisModule,
    MessagingModule,
    OutboxModule,
    InboxModule,
    LedgerModule,
    SagaModule,
  ],
})
export class WorkerModule {}
