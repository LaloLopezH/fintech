import { Injectable, Logger, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ConfigService } from '@nestjs/config';
import { createHash } from 'crypto';
import { Repository } from 'typeorm';
import { formatMoneyDisplay, Money, TransactionType } from '@fintech/shared-kernel';
import { WalletEntity } from '../database/entities/wallet.entity';
import { WalletBalanceEntity } from '../database/entities/wallet-balance.entity';
import { MovementProjectionEntity } from '../database/entities/movement-projection.entity';
import { RedisService } from '../redis/redis.service';
import { LedgerBalanceClient } from './ledger-balance.client';
import { MovementsQueryDto } from './dto/movements-query.dto';

@Injectable()
export class WalletService {
  private readonly logger = new Logger(WalletService.name);

  constructor(
    @InjectRepository(WalletEntity)
    private readonly wallets: Repository<WalletEntity>,
    @InjectRepository(WalletBalanceEntity)
    private readonly balances: Repository<WalletBalanceEntity>,
    @InjectRepository(MovementProjectionEntity)
    private readonly movements: Repository<MovementProjectionEntity>,
    private readonly redis: RedisService,
    private readonly config: ConfigService,
    private readonly ledgerBalanceClient: LedgerBalanceClient,
  ) {}

  async getWallet(externalId: string) {
    const wallet = await this.wallets.findOne({ where: { externalId } });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${externalId} not found`);
    }
    return { externalId: wallet.externalId, status: wallet.status };
  }

  async getBalance(externalId: string, currency: string) {
    const normalizedCurrency = currency.toUpperCase();

    const ledgerBalance = await this.ledgerBalanceClient.getBalance(externalId, normalizedCurrency);
    if (ledgerBalance) {
      return {
        walletId: externalId,
        currency: normalizedCurrency,
        availableBalance: ledgerBalance.availableBalance,
        version: ledgerBalance.version,
        lastSyncedAt: ledgerBalance.lastSyncedAt,
        source: ledgerBalance.source,
      };
    }

    const wallet = await this.resolveWallet(externalId);
    const cacheKey = this.redis.balanceKey(wallet.id, normalizedCurrency);
    const ttl = this.config.get<number>('redis.balanceTtlSeconds', 30);

    const cached = await this.redis.client.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const balance = await this.balances.findOne({
      where: { walletId: wallet.id, currency: normalizedCurrency },
    });

    const result = {
      walletId: externalId,
      currency: normalizedCurrency,
      availableBalance: formatMoneyDisplay(balance?.availableBalance ?? '0', normalizedCurrency),
      version: balance?.version ?? 0,
      lastSyncedAt: new Date().toISOString(),
      source: 'projection' as const,
    };

    await this.redis.client.setex(cacheKey, ttl, JSON.stringify(result));
    return result;
  }

  async getMovements(externalId: string, query: MovementsQueryDto) {
    const wallet = await this.resolveWallet(externalId);
    const page = Math.max(1, query.page ?? 1);
    const pageSize = Math.min(100, Math.max(1, query.pageSize ?? 20));
    const queryHash = createHash('sha256')
      .update(JSON.stringify({ ...query, page, pageSize }))
      .digest('hex')
      .slice(0, 16);
    const cacheKey = this.redis.movementsKey(wallet.id, queryHash);
    const ttl = this.config.get<number>('redis.movementsTtlSeconds', 30);

    const cached = await this.redis.client.get(cacheKey);
    if (cached) {
      return JSON.parse(cached);
    }

    const qb = this.movements
      .createQueryBuilder('m')
      .where('m.wallet_id = :walletId', { walletId: wallet.id });

    WalletService.applyMovementsSort(qb, query.sort);

    const normalizedType = query.type?.toUpperCase();
    if (normalizedType && normalizedType !== 'ALL') {
      qb.andWhere('m.type = :type', { type: normalizedType });
    }
    if (query.status) {
      qb.andWhere('m.status = :status', { status: query.status });
    }
    if (query.currency) {
      qb.andWhere('m.currency = :currency', { currency: query.currency.toUpperCase() });
    }

    const [items, total] = await qb
      .skip((page - 1) * pageSize)
      .take(pageSize)
      .getManyAndCount();

    const result = {
      walletId: externalId,
      page,
      pageSize,
      total,
      movements: items.map((m) => ({
        transactionId: m.transactionId,
        amount: formatMoneyDisplay(m.amount, m.currency),
        type: m.type,
        status: m.status,
      })),
    };

    await this.redis.client.setex(cacheKey, ttl, JSON.stringify(result));
    return result;
  }

  async invalidateCache(walletId: string, currency?: string): Promise<void> {
    if (currency) {
      await this.redis.client.del(this.redis.balanceKey(walletId, currency.toUpperCase()));
    } else {
      const keys = await this.redis.client.keys(`wallet:balance:${walletId}:*`);
      if (keys.length) {
        await this.redis.client.del(...keys);
      }
    }
    const movementKeys = await this.redis.client.keys(`wallet:movements:${walletId}:*`);
    if (movementKeys.length) {
      await this.redis.client.del(...movementKeys);
    }
  }

  private async resolveWallet(externalId: string): Promise<WalletEntity> {
    const wallet = await this.wallets.findOne({ where: { externalId } });
    if (!wallet) {
      throw new NotFoundException(`Wallet ${externalId} not found`);
    }
    return wallet;
  }

  static applyMovementsSort(
    qb: ReturnType<Repository<MovementProjectionEntity>['createQueryBuilder']>,
    sort?: string,
  ): void {
    const fieldMap: Record<string, string> = {
      createdAt: 'm.created_at',
      amount: 'm.amount',
      type: 'm.type',
    };

    if (!sort) {
      qb.orderBy('m.created_at', 'DESC');
      return;
    }

    const [rawField, rawDirection] = sort.split(':');
    const column = fieldMap[rawField ?? ''] ?? 'm.created_at';
    const direction = rawDirection?.toUpperCase() === 'ASC' ? 'ASC' : 'DESC';
    qb.orderBy(column, direction);
  }

  static computeBalanceAfter(
    type: string,
    currentBalance: string,
    amount: string,
    currency: string,
  ): string {
    const current = Money.fromPersistence(currentBalance, currency);
    const delta = Money.create(amount, currency);
    const next =
      type === TransactionType.DEBIT ? current.subtract(delta) : current.add(delta);
    return next.toString();
  }
}
