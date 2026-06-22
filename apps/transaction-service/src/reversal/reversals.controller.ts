import {
  Body,
  Controller,
  Headers,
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
import { ReverseTransactionUseCase } from './reverse-transaction.use-case';
import { ReverseTransactionDto } from './dto/reverse-transaction.dto';

@Controller('internal/reversals')
@UseGuards(InternalApiGuard)
export class ReversalsController {
  constructor(private readonly reverseTransactionUseCase: ReverseTransactionUseCase) {}

  @Post()
  async reverse(
    @Body() dto: ReverseTransactionDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string,
    @Headers(CORRELATION_ID_HEADER) correlationId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const key = requireIdempotencyKey(idempotencyKey);
    const result = await this.reverseTransactionUseCase.execute({
      transactionId: dto.transactionId,
      reason: dto.reason,
      idempotencyKey: key,
      correlationId,
    });

    res.status(result.statusCode);
    return {
      reversal: result.reversal,
      reversalTransaction: result.reversalTransaction,
    };
  }
}
