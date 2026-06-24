import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { IntegrationEvent } from '@fintech/shared-kernel';
import { AuditService } from '../audit/audit.service';

@Injectable()
export class AuditConsumerService implements OnModuleInit {
  private readonly logger = new Logger(AuditConsumerService.name);
  private connection: amqp.ChannelModel | null = null;

  constructor(
    private readonly config: ConfigService,
    private readonly auditService: AuditService,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('rabbitmq.url')!;
    const queue = this.config.get<string>('rabbitmq.queue', 'audit.queue');
    const exchange = this.config.get<string>('rabbitmq.exchange', 'domain.events');

    this.connection = await amqp.connect(url);
    const channel = await this.waitForQueue(this.connection, queue);
    await channel.assertExchange(exchange, 'topic', { durable: true });

    await channel.consume(queue, async (msg) => {
      if (!msg) {
        return;
      }

      try {
        const event = JSON.parse(msg.content.toString()) as IntegrationEvent;
        await this.auditService.appendEvent(event);
        channel.ack(msg);
      } catch (error) {
        this.logger.error('Failed to process audit event', error);
        channel.nack(msg, false, false);
      }
    });

    this.logger.log(`Consuming ${queue} for all domain events`);
  }

  private async waitForQueue(
    connection: amqp.ChannelModel,
    queue: string,
    retries = 30,
  ): Promise<amqp.Channel> {
    for (let attempt = 0; attempt < retries; attempt++) {
      const channel = await connection.createChannel();
      channel.on('error', () => undefined);

      try {
        await channel.checkQueue(queue);
        return channel;
      } catch {
        await channel.close().catch(() => undefined);
        await new Promise((resolve) => setTimeout(resolve, 2000));
      }
    }
    throw new Error(`Queue ${queue} is not available`);
  }
}

