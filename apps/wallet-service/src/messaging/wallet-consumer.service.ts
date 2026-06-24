import { Injectable, Logger, OnModuleInit } from '@nestjs/common';

import { InjectRepository } from '@nestjs/typeorm';

import { ConfigService } from '@nestjs/config';

import { DataSource, Repository } from 'typeorm';

import * as amqp from 'amqplib';

import {

  IntegrationEvent,

  ROUTING_KEYS,

  TransactionStatus,

  TransactionType,

  generateId,

} from '@fintech/shared-kernel';

import { InboxEventEntity } from '../database/entities/inbox-event.entity';

import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';

import { MovementProjectionEntity } from '../database/entities/movement-projection.entity';

import { WalletEntity } from '../database/entities/wallet.entity';

import { WalletService } from '../wallet/wallet.service';



interface WalletMovementPayload {

  transactionId: string;

  walletId: string;

  type: string;

  amount: string;

  currency: string;

  status: string;

  balanceBefore?: string;

  balanceAfter?: string;

}



@Injectable()

export class WalletConsumerService implements OnModuleInit {

  private readonly logger = new Logger(WalletConsumerService.name);

  private connection: amqp.ChannelModel | null = null;



  constructor(

    private readonly config: ConfigService,

    private readonly dataSource: DataSource,

    @InjectRepository(InboxEventEntity)

    private readonly inbox: Repository<InboxEventEntity>,

    @InjectRepository(WalletBalanceEntity)

    private readonly balances: Repository<WalletBalanceEntity>,

    @InjectRepository(MovementProjectionEntity)

    private readonly movements: Repository<MovementProjectionEntity>,

    @InjectRepository(WalletEntity)

    private readonly wallets: Repository<WalletEntity>,

    private readonly walletService: WalletService,

  ) {}



  async onModuleInit(): Promise<void> {

    const url = this.config.get<string>('rabbitmq.url')!;

    const queue = this.config.get<string>('rabbitmq.queue', 'wallet.queue');

    const exchange = this.config.get<string>('rabbitmq.exchange', 'domain.events');



    this.connection = await amqp.connect(url);

    const channel = await this.waitForQueue(this.connection, queue);

    await channel.assertExchange(exchange, 'topic', { durable: true });



    await channel.consume(queue, async (msg) => {

      if (!msg) {

        return;

      }



      try {

        const event = JSON.parse(msg.content.toString()) as IntegrationEvent<WalletMovementPayload>;

        if (

          event.routingKey !== ROUTING_KEYS.WALLET_DEBITED

          && event.routingKey !== ROUTING_KEYS.WALLET_CREDITED

        ) {

          channel.ack(msg);

          return;

        }



        await this.handleEvent(event);

        channel.ack(msg);

      } catch (error) {

        this.logger.error('Failed to process wallet event', error);

        channel.nack(msg, false, false);

      }

    });



    this.logger.log(`Consuming ${queue} for wallet.debited and wallet.credited`);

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



  private async handleEvent(event: IntegrationEvent<WalletMovementPayload>): Promise<void> {

    const existing = await this.inbox.findOne({ where: { eventId: event.eventId } });

    if (existing) {

      return;

    }



    const payload = event.payload;

    let walletIdForCache = payload.walletId;



    await this.dataSource.transaction(async (manager) => {

      await manager.save(InboxEventEntity, {

        id: generateId('ibx'),

        eventId: event.eventId,

        eventType: event.eventType,

        payload: event.payload as unknown as Record<string, unknown>,

      });



      const wallet = await manager.findOne(WalletEntity, {

        where: [{ id: payload.walletId }, { externalId: payload.walletId }],

      });

      if (!wallet) {

        return;

      }

      walletIdForCache = wallet.id;



      let balance = await manager.findOne(WalletBalanceEntity, {

        where: { walletId: wallet.id, currency: payload.currency },

      });



      const balanceBefore = payload.balanceBefore ?? balance?.availableBalance ?? '0';
      const balanceAfter = payload.balanceAfter
        ?? WalletService.computeBalanceAfter(
          payload.type,
          balanceBefore,
          payload.amount,
          payload.currency,
        );

      if (!balance) {

        balance = manager.create(WalletBalanceEntity, {

          walletId: wallet.id,

          currency: payload.currency,

          availableBalance: balanceAfter,

        });

      } else {

        balance.availableBalance = balanceAfter;

      }

      await manager.save(balance);



      const movementType =

        payload.type === TransactionType.DEBIT || event.routingKey === ROUTING_KEYS.WALLET_DEBITED

          ? TransactionType.DEBIT

          : TransactionType.CREDIT;

      await manager.save(MovementProjectionEntity, {

        id: generateId('mov'),

        walletId: wallet.id,

        transactionId: payload.transactionId,

        type: movementType,

        amount: payload.amount,

        currency: payload.currency,

        status: (payload.status as TransactionStatus) ?? TransactionStatus.COMPLETED,

        balanceBefore,

        balanceAfter,

      });

    });



    await this.walletService.invalidateCache(walletIdForCache, payload.currency);

  }



}


