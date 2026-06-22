import Decimal from 'decimal.js';

Decimal.set({ precision: 20, rounding: Decimal.ROUND_HALF_UP });

export class MoneyCurrencyMismatchError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'MoneyCurrencyMismatchError';
  }
}

export class InvalidMoneyAmountError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'InvalidMoneyAmountError';
  }
}

export class Money {
  private constructor(
    private readonly value: Decimal,
    readonly currency: string,
  ) {}

  static create(amount: string, currency: string): Money {
    const decimal = new Decimal(amount);
    if (!decimal.isFinite() || decimal.isNegative()) {
      throw new InvalidMoneyAmountError(`Invalid money amount: ${amount}`);
    }
    return new Money(decimal.toDecimalPlaces(2), currency.toUpperCase());
  }

  static zero(currency: string): Money {
    return new Money(new Decimal(0), currency.toUpperCase());
  }

  static fromPersistence(amount: string, currency: string): Money {
    return new Money(new Decimal(amount), currency.toUpperCase());
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.plus(other.value).toDecimalPlaces(2), this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return new Money(this.value.minus(other.value).toDecimalPlaces(2), this.currency);
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.value.equals(other.value);
  }

  greaterThan(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.greaterThan(other.value);
  }

  greaterThanOrEqual(other: Money): boolean {
    this.assertSameCurrency(other);
    return this.value.greaterThanOrEqualTo(other.value);
  }

  isZero(): boolean {
    return this.value.isZero();
  }

  isNegative(): boolean {
    return this.value.isNegative();
  }

  toString(): string {
    return this.value.toFixed(2);
  }

  toDecimal(): Decimal {
    return this.value;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new MoneyCurrencyMismatchError(
        `Currency mismatch: ${this.currency} vs ${other.currency}`,
      );
    }
  }
}
