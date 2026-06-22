import {
  BadRequestException,
  Body,
  Controller,
  Get,
  Headers,
  Param,
  Post,
  UseGuards,
} from '@nestjs/common';
import { ApiBearerAuth, ApiHeader, ApiOperation, ApiTags } from '@nestjs/swagger';
import { ConfigService } from '@nestjs/config';
import { DownstreamClient } from '../resilience/downstream.client';
import { JwtAuthGuard } from '../guards/jwt-auth.guard';
import { CORRELATION_ID_HEADER } from '../middleware/correlation-id.middleware';
import {
  CreateTransactionDto,
  ReversalDto,
  TransferDto,
} from './dto/transaction.dto';

@ApiTags('transactions')
@ApiBearerAuth()
@Controller()
@UseGuards(JwtAuthGuard)
export class TransactionsController {
  constructor(
    private readonly downstream: DownstreamClient,
    private readonly config: ConfigService,
  ) {}

  @Post(['transactions', 'api/v1/transactions'])
  @ApiOperation({ summary: 'Create a transaction' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async create(
    @Body() dto: CreateTransactionDto,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers(CORRELATION_ID_HEADER) correlationId?: string,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const transactionUrl = this.config.get<string>('services.transaction');
    const response = await this.downstream.request('transaction', {
      method: 'POST',
      url: `${transactionUrl}/internal/transactions`,
      data: {
        walletId: dto.walletId,
        type: dto.type,
        amount: dto.amount,
        currency: dto.currency,
        description: dto.description,
        externalReference: dto.externalReference,
      },
      headers: {
        'Idempotency-Key': idempotencyKey,
        [CORRELATION_ID_HEADER]: correlationId,
      },
    });
    return response.data;
  }

  @Get(['transactions/:id', 'api/v1/transactions/:id'])
  @ApiOperation({ summary: 'Get transaction by id' })
  async getById(@Param('id') id: string) {
    const transactionUrl = this.config.get<string>('services.transaction');
    const response = await this.downstream.request('transaction', {
      method: 'GET',
      url: `${transactionUrl}/internal/transactions/${id}`,
    });
    return response.data;
  }

  @Post(['transactions/transfer', 'api/v1/transactions/transfer'])
  @ApiOperation({ summary: 'Transfer between wallets' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async transfer(
    @Body() dto: TransferDto,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers(CORRELATION_ID_HEADER) correlationId?: string,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const transactionUrl = this.config.get<string>('services.transaction');
    const response = await this.downstream.request('transaction', {
      method: 'POST',
      url: `${transactionUrl}/internal/transfers`,
      data: {
        sourceWalletId: dto.sourceWalletId,
        targetWalletId: dto.targetWalletId,
        amount: dto.amount,
        currency: dto.currency,
        reference: dto.description,
      },
      headers: {
        'Idempotency-Key': idempotencyKey,
        [CORRELATION_ID_HEADER]: correlationId,
      },
    });
    return response.data;
  }

  @Post(['transactions/:id/reversal', 'api/v1/transactions/:id/reversal'])
  @ApiOperation({ summary: 'Reverse a transaction' })
  @ApiHeader({ name: 'Idempotency-Key', required: true })
  async reversal(
    @Param('id') id: string,
    @Body() dto: ReversalDto,
    @Headers('idempotency-key') idempotencyKey?: string,
    @Headers(CORRELATION_ID_HEADER) correlationId?: string,
  ) {
    if (!idempotencyKey) {
      throw new BadRequestException('Idempotency-Key header is required');
    }

    const transactionUrl = this.config.get<string>('services.transaction');
    const response = await this.downstream.request('transaction', {
      method: 'POST',
      url: `${transactionUrl}/internal/reversals`,
      data: {
        transactionId: id,
        reason: dto.reason,
        externalReference: dto.externalReference,
      },
      headers: {
        'Idempotency-Key': idempotencyKey,
        [CORRELATION_ID_HEADER]: correlationId,
      },
    });
    return response.data;
  }
}
