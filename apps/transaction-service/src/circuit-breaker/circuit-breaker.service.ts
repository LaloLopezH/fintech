import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';

export enum CircuitState {
  CLOSED = 'CLOSED',
  OPEN = 'OPEN',
  HALF_OPEN = 'HALF_OPEN',
}

export interface CircuitBreakerOptions {
  name: string;
  failureThreshold?: number;
  resetTimeoutMs?: number;
}

@Injectable()
export class CircuitBreakerService {
  private readonly circuits = new Map<string, {
    state: CircuitState;
    failures: number;
    lastFailureAt: number | null;
    successCount: number;
  }>();

  constructor(private readonly configService: ConfigService) {}

  getState(name: string): CircuitState {
    return this.getCircuit(name).state;
  }

  async execute<T>(options: CircuitBreakerOptions, fn: () => Promise<T>): Promise<T> {
    const circuit = this.getCircuit(options.name);
    const failureThreshold = options.failureThreshold
      ?? this.configService.get<number>('circuitBreaker.failureThreshold', 5);
    const resetTimeoutMs = options.resetTimeoutMs
      ?? this.configService.get<number>('circuitBreaker.resetTimeoutMs', 30000);

    if (circuit.state === CircuitState.OPEN) {
      const elapsed = Date.now() - (circuit.lastFailureAt ?? 0);
      if (elapsed >= resetTimeoutMs) {
        circuit.state = CircuitState.HALF_OPEN;
        circuit.successCount = 0;
      } else {
        throw new Error(`Circuit breaker "${options.name}" is OPEN`);
      }
    }

    try {
      const result = await fn();
      this.onSuccess(circuit);
      return result;
    } catch (error) {
      this.onFailure(circuit, failureThreshold);
      throw error;
    }
  }

  private onSuccess(
    circuit: { state: CircuitState; failures: number; successCount: number },
  ): void {
    if (circuit.state === CircuitState.HALF_OPEN) {
      circuit.successCount += 1;
      if (circuit.successCount >= 2) {
        circuit.state = CircuitState.CLOSED;
        circuit.failures = 0;
      }
      return;
    }
    circuit.failures = 0;
    circuit.state = CircuitState.CLOSED;
  }

  private onFailure(
    circuit: { state: CircuitState; failures: number; lastFailureAt: number | null },
    failureThreshold: number,
  ): void {
    circuit.failures += 1;
    circuit.lastFailureAt = Date.now();
    if (circuit.failures >= failureThreshold) {
      circuit.state = CircuitState.OPEN;
    }
  }

  private getCircuit(name: string) {
    if (!this.circuits.has(name)) {
      this.circuits.set(name, {
        state: CircuitState.CLOSED,
        failures: 0,
        lastFailureAt: null,
        successCount: 0,
      });
    }
    return this.circuits.get(name)!;
  }
}
