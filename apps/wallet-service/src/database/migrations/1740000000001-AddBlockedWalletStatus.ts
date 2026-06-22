import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddBlockedWalletStatus1740000000001 implements MigrationInterface {
  name = 'AddBlockedWalletStatus1740000000001';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`ALTER TYPE "wallet"."wallets_status_enum" ADD VALUE IF NOT EXISTS 'BLOCKED'`);
  }

  public async down(): Promise<void> {
    // PostgreSQL does not support removing enum values safely.
  }
}
