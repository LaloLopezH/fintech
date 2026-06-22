import {
  Entity,
  PrimaryColumn,
  Column,
  CreateDateColumn,
} from 'typeorm';

@Entity({ name: 'replay_runs', schema: 'admin' })
export class ReplayRunEntity {
  @PrimaryColumn({ type: 'varchar', length: 64 })
  id!: string;

  @Column({ type: 'varchar', length: 32 })
  status!: string;

  @Column({ name: 'events_requested', type: 'int', default: 0 })
  eventsRequested!: number;

  @Column({ name: 'events_replayed', type: 'int', default: 0 })
  eventsReplayed!: number;

  @Column({ type: 'jsonb', nullable: true })
  filter!: Record<string, unknown> | null;

  @CreateDateColumn({ name: 'started_at', type: 'timestamptz' })
  startedAt!: Date;

  @Column({ name: 'completed_at', type: 'timestamptz', nullable: true })
  completedAt!: Date | null;
}
