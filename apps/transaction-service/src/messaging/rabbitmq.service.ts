import { Global, Injectable, Module, OnModuleDestroy, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import {
  EXCHANGE_DOMAIN_EVENTS,
  IntegrationEvent,
} from '@fintech/shared-kernel';
import * as amqp from 'amqplib';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { CircuitBreakerService } from '../circuit-breaker/circuit-breaker.service';

export const QUEUES = {
  TRANSACTION: 'transaction.queue',
  WALLET: 'wallet.queue',
  AUDIT: 'audit.queue',
  TRANSACTION_DLQ: 'transaction.queue.dlq',
  WALLET_DLQ: 'wallet.queue.dlq',
  AUDIT_DLQ: 'audit.queue.dlq',
} as const;

type AmqpConnection = Awaited<ReturnType<typeof amqp.connect>>;

@Injectable()
export class RabbitMqService implements OnModuleInit, OnModuleDestroy {
  private connection: AmqpConnection | null = null;
  private channel: amqp.Channel | null = null;

  constructor(
    @InjectPinoLogger(RabbitMqService.name) private readonly logger: PinoLogger,
    private readonly configService: ConfigService,
    private readonly circuitBreaker: CircuitBreakerService,
  ) {}

  async onModuleInit(): Promise<void> {
    if (!this.configService.get<boolean>('rabbitmq.enabled', true)) {
      this.logger.info('RabbitMQ disabled — skipping connection');
      return;
    }
    await this.connect();
  }

  async onModuleDestroy(): Promise<void> {
    await this.channel?.close().catch(() => undefined);
    await this.connection?.close().catch(() => undefined);
  }

  async connect(): Promise<void> {
    await this.circuitBreaker.execute({ name: 'rabbitmq-connect' }, async () => {
      const url = this.configService.get<string>('rabbitmq.url')!;
      this.connection = await amqp.connect(url);
      this.channel = await this.connection.createChannel();
      await this.assertTopology(this.channel);
      this.logger.info('RabbitMQ connected and topology asserted');
    });
  }

  async publishEvent(event: IntegrationEvent): Promise<void> {
    if (!this.channel) {
      await this.connect();
    }
    const channel = this.channel!;
    await this.circuitBreaker.execute({ name: 'rabbitmq-publish' }, async () => {
      const buffer = Buffer.from(JSON.stringify(event));
      const published = channel.publish(
        EXCHANGE_DOMAIN_EVENTS,
        event.routingKey,
        buffer,
        { persistent: true, contentType: 'application/json' },
      );
      if (!published) {
        throw new Error('RabbitMQ publish buffer full');
      }
    });
  }

  async consume(
    queue: string,
    handler: (msg: amqp.ConsumeMessage) => Promise<void>,
  ): Promise<void> {
    if (!this.channel) {
      await this.connect();
    }
    const channel = this.channel!;
    await channel.consume(queue, (msg) => {
      if (!msg) {
        return;
      }
      void handler(msg)
        .then(() => channel.ack(msg))
        .catch((error) => {
          this.logger.error({ error, queue }, 'Message handler failed');
          channel.nack(msg, false, false);
        });
    });
  }

  getChannel(): amqp.Channel {
    if (!this.channel) {
      throw new Error('RabbitMQ channel not initialized');
    }
    return this.channel;
  }

  isConnected(): boolean {
    if (!this.configService.get<boolean>('rabbitmq.enabled', true)) {
      return true;
    }
    return this.connection !== null && this.channel !== null;
  }

  private async assertTopology(channel: amqp.Channel): Promise<void> {
    await channel.assertExchange(EXCHANGE_DOMAIN_EVENTS, 'topic', { durable: true });

    const queueConfigs = [
      { queue: QUEUES.TRANSACTION, dlq: QUEUES.TRANSACTION_DLQ, bindings: ['transaction.#', 'transfer.#'] },
      { queue: QUEUES.WALLET, dlq: QUEUES.WALLET_DLQ, bindings: ['wallet.#'] },
      { queue: QUEUES.AUDIT, dlq: QUEUES.AUDIT_DLQ, bindings: ['#'] },
    ];

    for (const config of queueConfigs) {
      await channel.assertQueue(config.dlq, { durable: true });
      await channel.assertQueue(config.queue, {
        durable: true,
        arguments: {
          'x-dead-letter-exchange': '',
          'x-dead-letter-routing-key': config.dlq,
        },
      });
      for (const binding of config.bindings) {
        await channel.bindQueue(config.queue, EXCHANGE_DOMAIN_EVENTS, binding);
      }
    }
  }
}

@Global()
@Module({
  providers: [RabbitMqService],
  exports: [RabbitMqService],
})
export class MessagingModule {}
