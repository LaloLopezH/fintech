import {
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  Res,
  UseGuards,
} from '@nestjs/common';
import { Response } from 'express';
import { CORRELATION_ID_HEADER } from '@fintech/shared-kernel';
import { InternalApiGuard } from '../common/internal-api.guard';
import {
  IDEMPOTENCY_KEY_HEADER,
  requireIdempotencyKey,
} from '../idempotency/idempotency.interceptor';
import { CreateTransactionUseCase } from './create-transaction.use-case';
import { GetTransactionUseCase } from './get-transaction.use-case';
import { CreateTransactionDto } from './dto/create-transaction.dto';

@Controller('internal/transactions')
@UseGuards(InternalApiGuard)
export class TransactionsController {
  constructor(
    private readonly createTransactionUseCase: CreateTransactionUseCase,
    private readonly getTransactionUseCase: GetTransactionUseCase,
  ) {}

  @Post()
  async create(
    @Body() dto: CreateTransactionDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string,
    @Headers(CORRELATION_ID_HEADER) correlationId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const key = requireIdempotencyKey(idempotencyKey);
    const result = await this.createTransactionUseCase.execute({
      walletId: dto.walletId,
      type: dto.type,
      amount: dto.amount,
      currency: dto.currency,
      reference: dto.externalReference ?? dto.description ?? dto.reference,
      idempotencyKey: key,
      correlationId: correlationId ?? dto.correlationId,
    });
    const txn = result.transaction;
    res.status(result.statusCode);
    return {
      transactionId: txn.id,
      status: txn.status,
      externalReference: txn.reference ?? txn.id,
      walletId: txn.walletId,
      amount: txn.amount,
      currency: txn.currency,
      availableBalance: txn.availableBalance,
    };
  }

  @Get(':id')
  async getById(@Param('id') id: string) {
    return this.getTransactionUseCase.execute(id);
  }
}
