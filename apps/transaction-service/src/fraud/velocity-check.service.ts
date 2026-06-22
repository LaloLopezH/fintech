import { HttpException, HttpStatus, Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { InjectRepository } from '@nestjs/typeorm';
import { MoreThan, Repository } from 'typeorm';
import { TransactionEntity } from '../database/entities/transaction.entity';

@Injectable()
export class VelocityCheckService {
  private readonly limitPerMinute: number;

  constructor(
    @InjectRepository(TransactionEntity)
    private readonly transactionRepository: Repository<TransactionEntity>,
    configService: ConfigService,
  ) {
    this.limitPerMinute = configService.get<number>('velocityLimitPerMinute', 10);
  }

  async assertWithinLimit(walletId: string): Promise<void> {
    const since = new Date(Date.now() - 60_000);
    const count = await this.transactionRepository.count({
      where: {
        walletId,
        createdAt: MoreThan(since),
      },
    });

    if (count >= this.limitPerMinute) {
      throw new HttpException(
        `Velocity limit exceeded: max ${this.limitPerMinute} transactions per minute`,
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }
}
