import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "admin"."dlq_messages" ("id" character varying(64) NOT NULL, "queue" character varying(128) NOT NULL, "routing_key" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "status" character varying(32) NOT NULL DEFAULT 'PENDING', "error_message" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "replayed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_dbe6b224d288079ee3cda1b6f46" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "admin"."reconciliation_issues" ("id" character varying(64) NOT NULL, "run_id" character varying(64) NOT NULL, "severity" character varying(64) NOT NULL, "code" character varying(128) NOT NULL, "message" text NOT NULL, "details" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_b1e85c606285d30b8622570c0d6" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "admin"."reconciliation_runs" ("id" character varying(64) NOT NULL, "status" character varying(32) NOT NULL, "issues_found" integer NOT NULL DEFAULT '0', "summary" jsonb, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_4edbdb165c9e754997036a4176a" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "admin"."replay_runs" ("id" character varying(64) NOT NULL, "status" character varying(32) NOT NULL, "events_requested" integer NOT NULL DEFAULT '0', "events_replayed" integer NOT NULL DEFAULT '0', "filter" jsonb, "started_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_5bc70c62a4cf238fd561292fa2e" PRIMARY KEY ("id"))`);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_1d7e67f8783d035c263194f81a" ON "admin"."dlq_messages" ("status")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_cf6a553c135afc6fdc821c6262" ON "admin"."reconciliation_issues" ("run_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "admin"."replay_runs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin"."reconciliation_runs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin"."reconciliation_issues"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "admin"."dlq_messages"`);
  }
}
