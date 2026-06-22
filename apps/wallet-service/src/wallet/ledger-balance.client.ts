import { Injectable, Logger } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import axios from 'axios';
import { formatMoneyDisplay } from '@fintech/shared-kernel';

export interface LedgerBalanceResponse {
  walletId: string;
  currency: string;
  availableBalance: string;
  version: number;
  lastSyncedAt: string;
  source: 'ledger';
}

@Injectable()
export class LedgerBalanceClient {
  private readonly logger = new Logger(LedgerBalanceClient.name);

  constructor(private readonly config: ConfigService) {}

  async getBalance(walletId: string, currency: string): Promise<LedgerBalanceResponse | null> {
    const baseUrl = this.config.get<string>('transactionService.url');
    if (!baseUrl) {
      return null;
    }

    try {
      const response = await axios.get<LedgerBalanceResponse>(
        `${baseUrl}/internal/ledger/wallets/${walletId}/balance`,
        {
          params: { currency },
          headers: {
            'X-Internal-Api-Key': this.config.get<string>('internalApiKey'),
          },
          timeout: 5000,
        },
      );
      return response.data;
    } catch (error) {
      this.logger.warn(`Ledger balance fetch failed for ${walletId}: ${String(error)}`);
      return null;
    }
  }
}

export function formatBalance(amount: string, currency: string): string {
  return formatMoneyDisplay(amount, currency);
}
