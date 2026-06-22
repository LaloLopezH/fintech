import { join } from 'path';

export function typeOrmMigrationOptions(migrationsDir: string, schema: string) {
  const isTest = process.env.NODE_ENV === 'test';

  return {
    synchronize: false as const,
    migrations: [join(migrationsDir, 'migrations', '*.{js,ts}')],
    migrationsRun: !isTest,
    migrationsTableName: `${schema}_migrations`,
  };
}
