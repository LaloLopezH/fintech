import { Money } from './money';

/** Format a persisted numeric string for API display without float arithmetic. */
export function formatMoneyDisplay(amount: string, currency: string): string {
  return Money.fromPersistence(amount, currency).toString();
}
