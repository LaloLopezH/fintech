import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1740000000000 implements MigrationInterface {
  name = 'InitialSchema1740000000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "auth"."login_attempts" ("id" character varying(64) NOT NULL, "username" character varying(128) NOT NULL, "ip_address" character varying(45), "success" boolean NOT NULL, "attempted_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_070e613c8f768b1a70742705c5b" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "auth"."refresh_tokens" ("id" character varying(64) NOT NULL, "user_id" character varying(64) NOT NULL, "token_hash" character varying(255) NOT NULL, "expires_at" TIMESTAMP WITH TIME ZONE NOT NULL, "revoked_at" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_7d8bee0204106019488c4c50ffa" PRIMARY KEY ("id"))`);
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "auth"."users" ("id" character varying(64) NOT NULL, "username" character varying(128) NOT NULL, "password_hash" character varying(255) NOT NULL, "role" character varying(64) NOT NULL DEFAULT 'USER', "is_active" boolean NOT NULL DEFAULT true, "locked_until" TIMESTAMP WITH TIME ZONE, "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_a3ffb1c0c8416b9fc6f907b7433" PRIMARY KEY ("id"))`);

    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_30aac75381d321faf1524bb6df" ON "auth"."login_attempts" ("username", "attempted_at")`);
    await queryRunner.query(`CREATE INDEX IF NOT EXISTS "IDX_3ddc983c5f7bcf132fd8732c3f" ON "auth"."refresh_tokens" ("user_id")`);
    await queryRunner.query(`CREATE UNIQUE INDEX IF NOT EXISTS "IDX_fe0bb3f6520ee0469504521e71" ON "auth"."users" ("username")`);
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "auth"."users"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth"."refresh_tokens"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "auth"."login_attempts"`);
  }
}
