import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'exchange_rates', schema: 'transaction' })
export class ExchangeRateEntity {
  @PrimaryColumn({ name: 'base_currency', type: 'varchar', length: 3 })
  baseCurrency!: string;

  @PrimaryColumn({ name: 'quote_currency', type: 'varchar', length: 3 })
  quoteCurrency!: string;

  @Column({ type: 'numeric', precision: 19, scale: 8 })
  rate!: string;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
