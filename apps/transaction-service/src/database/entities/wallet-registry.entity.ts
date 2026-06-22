import { WalletStatus } from '@fintech/shared-kernel';
import { Column, Entity, PrimaryColumn, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'wallet_registry', schema: 'transaction' })
export class WalletRegistryEntity {
  @PrimaryColumn({ name: 'wallet_id', type: 'varchar', length: 64 })
  walletId!: string;

  @Column({ type: 'varchar', length: 20, default: WalletStatus.ACTIVE })
  status!: WalletStatus;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
