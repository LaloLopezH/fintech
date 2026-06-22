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
    await ensureEnum(queryRunner, 'transaction', 'idempotency_records_status_enum', ['IN_PROGRESS', 'COMPLETED', 'FAILED']);
    await ensureEnum(queryRunner, 'transaction', 'ledger_entries_entrytype_enum', ['DEBIT', 'CREDIT']);
    await ensureEnum(queryRunner, 'transaction', 'outbox_events_status_enum', ['PENDING', 'SENT', 'FAILED']);
    await ensureEnum(queryRunner, 'transaction', 'transactions_status_enum', ['PENDING', 'PROCESSING', 'COMPLETED', 'FAILED', 'REVERSED']);
    await ensureEnum(queryRunner, 'transaction', 'transactions_type_enum', ['DEBIT', 'CREDIT']);
    await ensureEnum(queryRunner, 'transaction', 'transfers_saga_state_enum', ['REQUESTED', 'RESERVING', 'DEBIT_COMPLETED', 'CREDITING', 'COMPENSATING', 'COMPLETED', 'FAILED']);
    await ensureEnum(queryRunner, 'transaction', 'transfers_status_enum', ['PENDING', 'PROCESSING', 'DEBIT_COMPLETED', 'CREDITING', 'COMPENSATING', 'COMPLETED', 'FAILED']);

    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."exchange_rates" ("base_currency" character varying(3) NOT NULL, "quote_currency" character varying(3) NOT NULL, "rate" numeric(19,8) NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_390567e574fd2315d57a2d1c122" PRIMARY KEY ("base_currency", "quote_currency"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."idempotency_records" ("id" character varying(64) NOT NULL, "idempotency_key" character varying(128) NOT NULL, "scope" character varying(64) NOT NULL, "request_hash" character varying(64) NOT NULL, "status" "transaction"."idempotency_records_status_enum" NOT NULL DEFAULT 'IN_PROGRESS', "response_status" integer, "response_body" jsonb, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "expires_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_9ae4e93699362b0d4e3da3dd1c2" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."inbox_events" ("id" character varying(64) NOT NULL, "event_id" character varying(64) NOT NULL, "consumer" character varying(64) NOT NULL, "event_type" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "processed_at" TIMESTAMP WITH TIME ZONE, "received_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_774766668269f8c2c12f13649fc" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."ledger_entries" ("id" character varying(64) NOT NULL, "transaction_id" character varying(64) NOT NULL, "wallet_id" character varying(64), "system_account_id" character varying(64), "entryType" "transaction"."ledger_entries_entrytype_enum" NOT NULL, "amount" numeric(19,4) NOT NULL, "currency" character varying(3) NOT NULL, "description" character varying(512) NOT NULL, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_6efcb84411d3f08b08450ae75d5" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."outbox_events" ("id" character varying(64) NOT NULL, "aggregate_type" character varying(64) NOT NULL, "aggregate_id" character varying(64) NOT NULL, "event_type" character varying(128) NOT NULL, "routing_key" character varying(128) NOT NULL, "payload" jsonb NOT NULL, "status" "transaction"."outbox_events_status_enum" NOT NULL DEFAULT 'PENDING', "retry_count" integer NOT NULL DEFAULT '0', "next_retry_at" TIMESTAMP WITH TIME ZONE, "last_error" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "sent_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_6689a16c00d09b8089f6237f1d2" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."system_accounts" ("id" character varying(64) NOT NULL, "name" character varying(128) NOT NULL, "code" character varying(64) NOT NULL, "currency" character varying(3) NOT NULL, "balance" numeric(19,4) NOT NULL DEFAULT '0', "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a7eb3b7f39c5b2aca5e00682390" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."transaction_reversals" ("id" character varying(64) NOT NULL, "original_transaction_id" character varying(64) NOT NULL, "reversal_transaction_id" character varying(64) NOT NULL, "reason" text, "idempotency_key" character varying(128), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_9ea67e45b4336a6a9044c7306b1" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."transactions" ("id" character varying(64) NOT NULL, "wallet_id" character varying(64) NOT NULL, "type" "transaction"."transactions_type_enum" NOT NULL, "amount" numeric(19,4) NOT NULL, "currency" character varying(3) NOT NULL, "status" "transaction"."transactions_status_enum" NOT NULL DEFAULT 'PENDING', "reference" character varying(255), "idempotency_key" character varying(128), "metadata" jsonb, "correlation_id" character varying(64), "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_a219afd8dd77ed80f5a862f1db9" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."transfers" ("id" character varying(64) NOT NULL, "source_wallet_id" character varying(64) NOT NULL, "target_wallet_id" character varying(64) NOT NULL, "amount" numeric(19,4) NOT NULL, "currency" character varying(3) NOT NULL, "status" "transaction"."transfers_status_enum" NOT NULL DEFAULT 'PENDING', "saga_state" "transaction"."transfers_saga_state_enum" NOT NULL DEFAULT 'REQUESTED', "debit_transaction_id" character varying(64), "credit_transaction_id" character varying(64), "idempotency_key" character varying(128), "reference" character varying(255), "correlation_id" character varying(64), "failure_reason" text, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "completed_at" TIMESTAMP WITH TIME ZONE, CONSTRAINT "PK_f712e908b465e0085b4408cabc3" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."wallet_balances" ("wallet_id" character varying(64) NOT NULL, "currency" character varying(3) NOT NULL, "available_balance" numeric(19,4) NOT NULL DEFAULT '0', "version" integer NOT NULL, "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_1b60b0d14369f9d839beb925a53" PRIMARY KEY ("wallet_id", "currency"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "transaction"."wallet_registry" ("wallet_id" character varying(64) NOT NULL, "status" character varying(20) NOT NULL DEFAULT 'ACTIVE', "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_f610a79055bcf78cc60b65185e2" PRIMARY KEY ("wallet_id"))`);

    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_289ca9d12ecdfeb9d45bb7a8dc" ON "transaction"."transaction_reversals" ("original_transaction_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_7d87863081d77a0bd8fe6c914f" ON "transaction"."transfers" ("idempotency_key") WHERE (idempotency_key IS NOT NULL)`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_866666720c9729436a31890aaa" ON "transaction"."transactions" ("idempotency_key") WHERE (idempotency_key IS NOT NULL)`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_b26c5ef5853fd6e0a8680427f6" ON "transaction"."ledger_entries" ("transaction_id")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_bb5cd6d7046b98d8faabe9c18f" ON "transaction"."ledger_entries" ("wallet_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_c16dcc0ca878b58160e527c80c" ON "transaction"."idempotency_records" ("idempotency_key", "scope")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_c618fccce6513524093dbbbf5d" ON "transaction"."inbox_events" ("event_id", "consumer")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_cc0d2a98103923a41a9aebc384" ON "transaction"."outbox_events" ("status", "created_at")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_e577677a072718d00c47210a2b" ON "transaction"."transactions" ("wallet_id", "created_at")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."wallet_registry"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."wallet_balances"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."transfers"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."transactions"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."transaction_reversals"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."system_accounts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."outbox_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."ledger_entries"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."inbox_events"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."idempotency_records"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "transaction"."exchange_rates"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."transfers_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."transfers_saga_state_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."transactions_type_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."transactions_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."outbox_events_status_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."ledger_entries_entrytype_enum"`);
    await queryRunner.query(`DROP TYPE IF EXISTS "transaction"."idempotency_records_status_enum"`);
  }
}
