import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { PGlite } from '@electric-sql/pglite';
import type { PgDatabase, PgQueryResultHKT } from 'drizzle-orm/pg-core';
import { drizzle as drizzlePg } from 'drizzle-orm/node-postgres';
import { migrate as migratePg } from 'drizzle-orm/node-postgres/migrator';
import { drizzle as drizzlePglite } from 'drizzle-orm/pglite';
import { migrate as migratePglite } from 'drizzle-orm/pglite/migrator';
import { Pool } from 'pg';

export type Db = PgDatabase<PgQueryResultHKT>;

const migrationsFolder = fileURLToPath(new URL('../../drizzle', import.meta.url));

/** Real Postgres when a URL is given, otherwise embedded Postgres (in memory or on disk). */
export async function connect(options: { url?: string; dataDir?: string }): Promise<Db> {
  if (options.url) {
    const pool = new Pool({ connectionString: options.url });
    // Managed databases close idle connections. The pool replaces them, but an unhandled error would exit.
    pool.on('error', (error) => console.error('Idle database connection lost:', error.message));
    const db = drizzlePg(pool);
    await migratePg(db, { migrationsFolder });
    return db;
  }
  if (options.dataDir) mkdirSync(options.dataDir, { recursive: true });
  const db = drizzlePglite(new PGlite(options.dataDir));
  await migratePglite(db, { migrationsFolder });
  return db;
}
