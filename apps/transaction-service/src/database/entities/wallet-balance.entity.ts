import {
  Entity,
  PrimaryColumn,
  Column,
  VersionColumn,
  UpdateDateColumn,
} from 'typeorm';

@Entity({ name: 'wallet_balances', schema: 'transaction' })
export class WalletBalanceEntity {
  @PrimaryColumn({ name: 'wallet_id', type: 'varchar', length: 64 })
  walletId!: string;

  @PrimaryColumn({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ name: 'available_balance', type: 'numeric', precision: 19, scale: 4, default: 0 })
  availableBalance!: string;

  @VersionColumn()
  version!: number;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
