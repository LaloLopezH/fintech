import { Controller, Get, Param, Query, UseGuards, ValidationPipe } from '@nestjs/common';
import { WalletService } from './wallet.service';
import { InternalApiKeyGuard } from '../guards/internal-api-key.guard';
import { MovementsQueryDto } from './dto/movements-query.dto';

@Controller('internal/wallets')
@UseGuards(InternalApiKeyGuard)
export class WalletController {
  constructor(private readonly walletService: WalletService) {}

  @Get(':externalId')
  getWallet(@Param('externalId') externalId: string) {
    return this.walletService.getWallet(externalId);
  }

  @Get(':externalId/balance')
  getBalance(
    @Param('externalId') externalId: string,
    @Query('currency') currency = 'PEN',
  ) {
    return this.walletService.getBalance(externalId, currency);
  }

  @Get(':externalId/movements')
  getMovements(
    @Param('externalId') externalId: string,
    @Query(new ValidationPipe({ transform: true, whitelist: true })) query: MovementsQueryDto,
  ) {
    return this.walletService.getMovements(externalId, query);
  }
}
