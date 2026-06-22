import { Entity, PrimaryColumn, Column, UpdateDateColumn } from 'typeorm';

@Entity({ name: 'audit_chain_head', schema: 'audit' })
export class AuditChainHeadEntity {
  @PrimaryColumn({ name: 'key_id', type: 'varchar', length: 32 })
  keyId!: string;

  @Column({ name: 'last_hash', type: 'varchar', length: 128 })
  lastHash!: string;

  @Column({ name: 'last_seq', type: 'bigint', default: '0' })
  lastSeq!: string;

  @UpdateDateColumn({ name: 'updated_at', type: 'timestamptz' })
  updatedAt!: Date;
}
