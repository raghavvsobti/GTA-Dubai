import type { Config } from '#config';
import type { Storage } from '#storage';

/** The database of a normal server or of the command line: PostgreSQL when DATABASE_URL is set, else the SQLite file. */
export async function openStorage(cfg: Config): Promise<Storage> {
  if (cfg.postgres) { const { pgSource, PostgresStorage } = await import('#storage-postgres'); return PostgresStorage.open(await pgSource(cfg.postgres)); }
  const { mkdirSync } = await import('node:fs'), { dirname } = await import('node:path'), { SqliteStorage } = await import('#storage-sqlite');
  mkdirSync(dirname(cfg.db), { recursive: true, mode: 0o700 }); return new SqliteStorage(cfg.db);
}
