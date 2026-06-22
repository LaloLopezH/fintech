import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { LedgerEntryType } from '@fintech/shared-kernel';

@Entity({ name: 'ledger_entries', schema: 'transaction' })
@Index(['transactionId'])
@Index(['walletId'])
export class LedgerEntryEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  @Column({ name: 'transaction_id', type: 'varchar', length: 64 })
  transactionId!: string;

  @Column({ name: 'wallet_id', type: 'varchar', length: 64, nullable: true })
  walletId!: string | null;

  @Column({ name: 'system_account_id', type: 'varchar', length: 64, nullable: true })
  systemAccountId!: string | null;

  @Column({ type: 'enum', enum: LedgerEntryType })
  entryType!: LedgerEntryType;

  @Column({ type: 'numeric', precision: 19, scale: 4 })
  amount!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ type: 'varchar', length: 512 })
  description!: string;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
