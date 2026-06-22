import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  Index,
} from 'typeorm';
import { SagaState, TransferStatus } from '@fintech/shared-kernel';

@Entity({ name: 'transfers', schema: 'transaction' })
@Index(['idempotencyKey'], { unique: true, where: '"idempotency_key" IS NOT NULL' })
export class TransferEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  @Column({ name: 'source_wallet_id', type: 'varchar', length: 64 })
  sourceWalletId!: string;

  @Column({ name: 'target_wallet_id', type: 'varchar', length: 64 })
  targetWalletId!: string;

  @Column({ type: 'numeric', precision: 19, scale: 4 })
  amount!: string;

  @Column({ type: 'varchar', length: 3 })
  currency!: string;

  @Column({ type: 'enum', enum: TransferStatus, default: TransferStatus.PENDING })
  status!: TransferStatus;

  @Column({ name: 'saga_state', type: 'enum', enum: SagaState, default: SagaState.REQUESTED })
  sagaState!: SagaState;

  @Column({ name: 'debit_transaction_id', type: 'varchar', length: 64, nullable: true })
  debitTransactionId!: string | null;

  @Column({ name: 'credit_transaction_id', type: 'varchar', length: 64, nullable: true })
  creditTransactionId!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, nullable: true })
  idempotencyKey!: string | null;

  @Column({ type: 'varchar', length: 255, nullable: true })
  reference!: string | null;

  @Column({ name: 'correlation_id', type: 'varchar', length: 64, nullable: true })
  correlationId!: string | null;

  @Column({ name: 'failure_reason', type: 'text', nullable: true })
  failureReason!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;
}
