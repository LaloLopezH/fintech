import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export type CircuitState = 'CLOSED' | 'OPEN' | 'HALF_OPEN';

interface CircuitEntry {
  failures: number;
  state: CircuitState;
  openedAt: number | null;
}

@Injectable()
export class CircuitBreakerService {
  private readonly circuits = new Map<string, CircuitEntry>();

  constructor(private readonly config: ConfigService) {}

  canRequest(service: string): boolean {
    const entry = this.getEntry(service);
    const resetTimeout = this.config.get<number>('circuitBreaker.resetTimeoutMs', 30000);

    if (entry.state === 'OPEN') {
      if (entry.openedAt && Date.now() - entry.openedAt >= resetTimeout) {
        entry.state = 'HALF_OPEN';
        return true;
      }
      return false;
    }

    return true;
  }

  recordSuccess(service: string): void {
    const entry = this.getEntry(service);
    entry.failures = 0;
    entry.state = 'CLOSED';
    entry.openedAt = null;
  }

  recordFailure(service: string): void {
    const entry = this.getEntry(service);
    const threshold = this.config.get<number>('circuitBreaker.failureThreshold', 5);

    entry.failures += 1;
    if (entry.failures >= threshold) {
      entry.state = 'OPEN';
      entry.openedAt = Date.now();
    }
  }

  getState(service: string): CircuitState {
    return this.getEntry(service).state;
  }

  private getEntry(service: string): CircuitEntry {
    if (!this.circuits.has(service)) {
      this.circuits.set(service, { failures: 0, state: 'CLOSED', openedAt: null });
    }
    return this.circuits.get(service)!;
  }
}
