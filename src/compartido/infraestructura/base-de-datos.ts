import 'server-only';
import { drizzle, type NodePgDatabase } from 'drizzle-orm/node-postgres';
import { Pool } from 'pg';
import { entorno } from './entorno';

export type BaseDeDatos = NodePgDatabase;

const global = globalThis as unknown as { __notasBd?: { pool: Pool; bd: BaseDeDatos } };

/** Conexión compartida: un solo pool por proceso, también tras las recargas en desarrollo. */
export function baseDeDatos(): BaseDeDatos {
  if (!global.__notasBd) {
    const pool = new Pool({ connectionString: entorno().DATABASE_URL, max: 10 });
    global.__notasBd = { pool, bd: drizzle(pool) };
  }
  return global.__notasBd.bd;
}

export async function cerrarBaseDeDatos(): Promise<void> {
  await global.__notasBd?.pool.end();
  global.__notasBd = undefined;
}
