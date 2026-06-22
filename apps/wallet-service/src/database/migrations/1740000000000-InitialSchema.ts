import { MigrationInterface, QueryRunner } from 'typeorm';

async function ensureEnum(
  queryRunner: QueryRunner,
  schema: string,
  name: string,
  values: string[],
): Promise<void> {
  const labels = values.map((value) => `'${value}'`).join(', ');
  await queryRunner.query(`
    DO $$ BEGIN
      CREATE TYPE "${schema}"."${name}" AS ENUM(${labels});
    EXCEPTION
      WHEN duplicate_object THEN NULL;
    END $$;
  `);
}

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await ensureEnum(queryRunner, 'wallet', 'movement_projections_status_enum', ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVERSED']);
    await ensureEnum(queryRunner, 'wallet', 'movement_projections_type_enum', ['DEBIT', 'CREDIT']);
    await ensureEnum(queryRunner, 'wallet', 'wallets_status_enum', ['ACTIVE', 'INACTIVE', 'BLOCKED', 'SUSPENDED', 'CLOSED']);

    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "wallet"."inbox_events" ("id" character varying(64) NOT NULL, "event_id" character varying(64) NOT NULL, "event_type" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "processed_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_774766668269f8c2c12f13649fc" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "wallet"."movement_projections" ("id" character varying(64) NOT NULL, "wallet_id" character varying(64) NOT NULL, "transaction_id" character varying(64) NOT NULL, "type" "wallet"."movement_projections_type_enum" NOT NULL, "amount" numeric(19,4) NOT NULL, "currency" character varying(3) NOT NULL, "status" "wallet"."movement_projections_status_enum" NOT NULL, "balance_before" numeric(19,4), "balance_after" numeric(19,4), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_65ec5e2b2bf80cad1ac2867bc44" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "wallet"."wallet_balances" ("wallet_id" character varying(64) NOT NULL, "currency" character varying(3) NOT NULL, "available_balance" numeric(19,4) NOT NULL DEFAULT '0', "version" integer NOT NULL, CONSTRAINT "PK_1b60b0d14369f9d839beb925a53" PRIMARY KEY ("wallet_id", "currency"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "wallet"."wallets" ("id" character varying(64) NOT NULL, "external_id" character varying(64) NOT NULL, "status" "wallet"."wallets_status_enum" NOT NULL DEFAULT 'ACTIVE', "owner_id" character varying(64), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_8402e5df5a30a229380e83e4f7e" PRIMARY KEY ("id"))`);

    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_2d7e43edc9ef42c0aa7b986636" ON "wallet"."inbox_events" ("event_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_a3972801b8d0ce8470ff86e4cb" ON "wallet"."movement_projections" ("wallet_id", "created_at")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_c35eaa95b464d4600965ef4dee" ON "wallet"."wallets" ("external_id")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "wallet"."wallets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wallet"."wallet_balances"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wallet"."movement_projections"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "wallet"."inbox_events"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "wallet"."wallets_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "wallet"."movement_projections_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "wallet"."movement_projections_status_enum"`);
  }
}
