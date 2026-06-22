import { Money } from '@fintech/shared-kernel';

describe('Money', () => {
  it('creates valid money with 2 decimal places', () => {
    const m = Money.create('25.50', 'PEN');
    expect(m.toString()).toBe('25.50');
    expect(m.currency).toBe('PEN');
  });

  it('rejects negative amounts', () => {
    expect(() => Money.create('-1', 'PEN')).toThrow();
  });

  it('adds and subtracts correctly with decimal.js', () => {
    const a = Money.create('100.00', 'PEN');
    const b = Money.create('25.50', 'PEN');
    expect(a.subtract(b).toString()).toBe('74.50');
  });

  it('handles 0.1 + 0.2 = 0.3 without float error', () => {
    const a = Money.create('0.1', 'PEN');
    const b = Money.create('0.2', 'PEN');
    expect(a.add(b).toString()).toBe('0.30');
  });

  it('detects insufficient funds comparison', () => {
    const balance = Money.create('10.00', 'PEN');
    const debit = Money.create('25.50', 'PEN');
    expect(balance.greaterThanOrEqual(debit)).toBe(false);
  });

  it('formats persistence values without parseFloat', () => {
    const value = Money.fromPersistence('1500.0000', 'PEN');
    expect(value.toString()).toBe('1500.00');
  });
});
