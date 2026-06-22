import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
  Index,
} from 'typeorm';

@Entity({ name: 'transaction_reversals', schema: 'transaction' })
@Index(['originalTransactionId'], { unique: true })
export class TransactionReversalEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  @Column({ name: 'original_transaction_id', type: 'varchar', length: 64 })
  originalTransactionId!: string;

  @Column({ name: 'reversal_transaction_id', type: 'varchar', length: 64 })
  reversalTransactionId!: string;

  @Column({ type: 'text', nullable: true })
  reason!: string | null;

  @Column({ name: 'idempotency_key', type: 'varchar', length: 128, nullable: true })
  idempotencyKey!: string | null;

  @CreateDateColumn({ name: 'created_at', type: 'timestamptz' })
  createdAt!: Date;
}
