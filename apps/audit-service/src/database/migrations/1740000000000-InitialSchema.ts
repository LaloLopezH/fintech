import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "audit"."audit_chain_head" ("key_id" character varying(32) NOT NULL, "last_hash" character varying(128) NOT NULL, "last_seq" bigint NOT NULL DEFAULT '0', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_0024b4179547ca53518190a1515" PRIMARY KEY ("key_id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "audit"."audit_logs" ("id" character varying(64) NOT NULL, "event_id" character varying(64) NOT NULL, "event_type" character varying(128) NOT NULL, "aggregate_type" character varying(64) NOT NULL, "aggregate_id" character varying(64) NOT NULL, "payload" jsonb NOT NULL, "prev_hash" character varying(128) NOT NULL, "row_hash" character varying(128) NOT NULL, "chain_seq" bigint NOT NULL, "key_id" character varying(32) NOT NULL, "correlation_id" character varying(64), "occurred_at" TIMESTAMP WITH TIME ZONE NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1bb179d048bbc581caa3b013439" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "audit"."inbox_events" ("id" character varying(64) NOT NULL, "event_id" character varying(64) NOT NULL, "event_type" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "processed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_774766668269f8c2c12f13649fc" PRIMARY KEY ("id"))`);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_1f899abb32e0e9a15df0a9f8f3" ON "audit"."audit_logs" ("chain_seq")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_2d7e43edc9ef42c0aa7b986636" ON "audit"."inbox_events" ("event_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit"."inbox_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit"."audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "audit"."audit_chain_head"`);
  }
}
