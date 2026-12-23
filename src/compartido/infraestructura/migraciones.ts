import { existsSync } from 'node:fs';
import path from 'node:path';
import { drizzle } from 'drizzle-orm/node-postgres';
import { migrate } from 'drizzle-orm/node-postgres/migrator';
import { Pool } from 'pg';

/** Aplica las migraciones pendientes de `carpeta` sobre `url`. Devuelve `false` si aún no hay ninguna. */
export async function aplicarMigraciones(url: string, carpeta: string): Promise<boolean> {
  if (!existsSync(path.join(carpeta, 'meta', '_journal.json'))) return false;
  const pool = new Pool({ connectionString: url, max: 1 });
  try {
    await migrate(drizzle(pool), { migrationsFolder: carpeta });
    return true;
  } finally {
    await pool.end();
  }
}
