import { MiddlewareConsumer, Module, NestModule } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import { DatabaseModule } from './database/database.module';
import { RetryModule } from './retry/retry.module';
import { CircuitBreakerModule } from './circuit-breaker/circuit-breaker.module';
import { RedisModule } from './redis/redis-lock.service';
import { MessagingModule } from './messaging/rabbitmq.service';
import { OutboxModule } from './outbox/outbox.module';
import { InboxModule } from './inbox/inbox.module';
import { IdempotencyModule } from './idempotency/idempotency.module';
import { LedgerModule } from './ledger/ledger.module';
import { FraudModule } from './fraud/fraud.module';
import { TransactionsModule } from './transactions/transactions.module';
import { TransferModule } from './transfer/transfer.module';
import { ReversalModule } from './reversal/reversal.module';
import { HealthModule } from './health/health.module';
import { OperationsModule } from './operations/operations.module';
import { SagaModule } from './saga/saga.module';
import { WalletModule } from './wallet/wallet.module';
import { CorrelationIdMiddleware } from './middleware/correlation-id.middleware';

const PINO_REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-internal-api-key"]',
  'req.headers["idempotency-key"]',
  'req.body.password',
  'req.body.token',
  'req.body.access_token',
  'req.body.secret',
  'req.body.apikey',
  'res.headers["set-cookie"]',
];

@Module({
  imports: [
    LoggerModule.forRoot({
      pinoHttp: {
        transport:
          process.env.NODE_ENV !== 'production'
            ? { target: 'pino-pretty', options: { singleLine: true } }
            : undefined,
        redact: {
          paths: PINO_REDACT_PATHS,
          censor: '[REDACTED]',
        },
      },
    }),
    DatabaseModule,
    RetryModule,
    CircuitBreakerModule,
    RedisModule,
    MessagingModule,
    OutboxModule,
    InboxModule,
    IdempotencyModule,
    LedgerModule,
    FraudModule,
    WalletModule,
    TransactionsModule,
    TransferModule,
    ReversalModule,
    HealthModule,
    OperationsModule,
    SagaModule,
  ],
})
export class AppModule implements NestModule {
  configure(consumer: MiddlewareConsumer): void {
    consumer.apply(CorrelationIdMiddleware).forRoutes('*');
  }
}
