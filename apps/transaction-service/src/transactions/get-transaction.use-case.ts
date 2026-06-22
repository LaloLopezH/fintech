import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { TransactionEntity } from '../database/entities/transaction.entity';
import { TransferEntity } from '../database/entities/transfer.entity';
import { TransactionNotFoundException } from '../domain/exceptions/domain.exceptions';

@Injectable()
export class GetTransactionUseCase {
  constructor(
    @InjectRepository(TransactionEntity)
    private readonly transactions: Repository<TransactionEntity>,
    @InjectRepository(TransferEntity)
    private readonly transfers: Repository<TransferEntity>,
  ) {}

  async execute(id: string): Promise<Record<string, unknown>> {
    const transfer = await this.transfers.findOne({ where: { id } });
    if (transfer) {
      return {
        transactionId: transfer.id,
        status: transfer.status,
        externalReference: transfer.reference ?? transfer.id,
        type: 'TRANSFER',
      };
    }

    const transaction = await this.transactions.findOne({ where: { id } });
    if (!transaction) {
      throw new TransactionNotFoundException(id);
    }

    return {
      transactionId: transaction.id,
      status: transaction.status,
      externalReference: transaction.reference ?? transaction.id,
    };
  }
}
