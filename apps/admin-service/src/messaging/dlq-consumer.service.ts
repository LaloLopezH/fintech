import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import * as amqp from 'amqplib';
import { EXCHANGE_DOMAIN_EVENTS, generateId } from '@fintech/shared-kernel';
import { Repository } from 'typeorm';
import { DlqMessageEntity } from '../database/entities/dlq-message.entity';

const DLQ_QUEUES = [
  'transaction.queue.dlq',
  'wallet.queue.dlq',
  'audit.queue.dlq',
] as const;

@Injectable()
export class DlqConsumerService implements OnModuleInit {
  private readonly logger = new Logger(DlqConsumerService.name);
  private connection: amqp.ChannelModel | null = null;

  constructor(
    private readonly config: ConfigService,
    @InjectRepository(DlqMessageEntity)
    private readonly dlqMessages: Repository<DlqMessageEntity>,
  ) {}

  async onModuleInit(): Promise<void> {
    const url = this.config.get<string>('rabbitmq.url')!;
    this.connection = await amqp.connect(url);
    const channel = await this.connection.createChannel();

    for (const queue of DLQ_QUEUES) {
      await this.consumeDlq(channel, queue);
    }
  }

  private async consumeDlq(channel: amqp.Channel, queue: string): Promise<void> {
    try {
      await channel.checkQueue(queue);
    } catch {
      this.logger.warn(`DLQ ${queue} not ready yet`);
      return;
    }

    await channel.consume(queue, async (msg: amqp.ConsumeMessage | null) => {
      if (!msg) {
        return;
      }

      try {
        const payload = JSON.parse(msg.content.toString()) as Record<string, unknown>;
        const existing = await this.dlqMessages.findOne({
          where: { id: `${queue}:${msg.properties.messageId ?? msg.fields.deliveryTag}` },
        });

        if (!existing) {
          await this.dlqMessages.save({
            id: generateId('dlq'),
            queue,
            routingKey: msg.fields.routingKey,
            payload,
            status: 'PENDING',
            errorMessage: msg.properties.headers?.['x-death']?.toString?.() ?? null,
          });
        }

        channel.ack(msg);
      } catch (error) {
        this.logger.error(`Failed to persist DLQ message from ${queue}`, error);
        channel.nack(msg, false, true);
      }
    });

    this.logger.log(`Listening on DLQ ${queue}`);
  }

  async republish(message: DlqMessageEntity): Promise<void> {
    if (!this.connection) {
      throw new Error('RabbitMQ not connected');
    }
    const channel = await this.connection.createChannel();
    const event = message.payload as { routingKey?: string };
    const routingKey = event.routingKey ?? message.routingKey;
    channel.publish(
      EXCHANGE_DOMAIN_EVENTS,
      routingKey,
      Buffer.from(JSON.stringify(message.payload)),
      { persistent: true, contentType: 'application/json' },
    );
    await channel.close();
  }
}
