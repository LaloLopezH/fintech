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
import { InitiateTransferUseCase } from './initiate-transfer.use-case';
import { InitiateTransferDto } from './dto/initiate-transfer.dto';

@Controller('internal/transfers')
@UseGuards(InternalApiGuard)
export class TransfersController {
  constructor(private readonly initiateTransferUseCase: InitiateTransferUseCase) {}

  @Post()
  async initiate(
    @Body() dto: InitiateTransferDto,
    @Headers(IDEMPOTENCY_KEY_HEADER) idempotencyKey: string,
    @Headers(CORRELATION_ID_HEADER) correlationId: string | undefined,
    @Res({ passthrough: true }) res: Response,
  ) {
    const key = requireIdempotencyKey(idempotencyKey);
    const result = await this.initiateTransferUseCase.execute({
      ...dto,
      idempotencyKey: key,
      correlationId,
    });

    res.status(result.statusCode);
    const transfer = result.transfer as Record<string, unknown>;
    return {
      transferId: transfer.id,
      status: transfer.status,
      pollUrl: `/transactions/${transfer.id}`,
    };
  }
}
