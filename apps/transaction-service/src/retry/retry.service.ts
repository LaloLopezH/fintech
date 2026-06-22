import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

const BACKOFF_SECONDS = [1, 2, 5, 10, 30];

@Injectable()
export class RetryService {
  private readonly maxAttempts: number;

  constructor(configService: ConfigService) {
    this.maxAttempts = configService.get<number>('retry.maxAttempts', 5);
  }

  getMaxAttempts(): number {
    return this.maxAttempts;
  }

  getBackoffMs(attempt: number): number {
    const index = Math.min(Math.max(attempt - 1, 0), BACKOFF_SECONDS.length - 1);
    return BACKOFF_SECONDS[index] * 1000;
  }

  async execute<T>(fn: () => Promise<T>, maxAttempts = this.maxAttempts): Promise<T> {
    let lastError: unknown;
    for (let attempt = 1; attempt <= maxAttempts; attempt++) {
      try {
        return await fn();
      } catch (error) {
        lastError = error;
        if (attempt >= maxAttempts) {
          break;
        }
        await this.delay(this.getBackoffMs(attempt));
      }
    }
    throw lastError;
  }

  private delay(ms: number): Promise<void> {
    return new Promise((resolve) => setTimeout(resolve, ms));
  }
}
