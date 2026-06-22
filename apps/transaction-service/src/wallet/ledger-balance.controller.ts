import { Controller, Get, Param, Query, UseGuards } from '@nestjs/common';
import { InternalApiGuard } from '../common/internal-api.guard';
import { LedgerBalanceService } from './ledger-balance.service';

@Controller('internal/ledger/wallets')
@UseGuards(InternalApiGuard)
export class LedgerBalanceController {
  constructor(private readonly ledgerBalanceService: LedgerBalanceService) {}

  @Get(':walletId/balance')
  getBalance(
    @Param('walletId') walletId: string,
    @Query('currency') currency = 'PEN',
  ) {
    return this.ledgerBalanceService.getBalance(walletId, currency);
  }
}
