import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';
import { TransactionStatus, TransactionType } from '@fintech/shared-kernel';

@Entity({ name: 'movement_projections', schema: 'wallet' })
@Index(['walletId', 'createdAt'])
export class MovementProjectionEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  @Column({ name: 'wallet_id', type: 'varchar', length: 64 })
  walletId!: string;

  @Column({ name: 'transaction_id', type: 'varchar', length: 64 })
  transactionId!: string;

  @Column({ type: 'enum', enum: TransactionType })
  type!: TransactionType;

  @Column({ type: 'numeric', precision: 19, scale: 4 })
  amount!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ type: 'enum', enum: TransactionStatus })
  status!: TransactionStatus;

  @Column({ name: 'balance_before', type: 'numeric', precision: 19, scale: 4, nullable: true })
  balanceBefore!: string | null;

  @Column({ name: 'balance_after', type: 'numeric', precision: 19, scale: 4, nullable: true })
  balanceAfter!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
