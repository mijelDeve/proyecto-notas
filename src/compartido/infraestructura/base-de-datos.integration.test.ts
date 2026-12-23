import { sql } from 'drizzle-orm';
import { afterAll, describe, expect, it } from 'vitest';
import { baseDeDatos, cerrarBaseDeDatos } from './base-de-datos';

afterAll(() => cerrarBaseDeDatos());

describe('base de datos', () => {
  it('se conecta a la base de pruebas, nunca a la de desarrollo', async () => {
    const { rows } = await baseDeDatos().execute<{ base: string }>(
      sql`select current_database() as base`,
    );
    expect(rows[0]?.base).toBe('notas_test');
  });
});
