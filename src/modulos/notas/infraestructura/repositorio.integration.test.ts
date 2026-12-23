import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import { capturar } from '../aplicacion/capturar';
import { deshacerEliminacion, eliminarNota } from '../aplicacion/eliminar-nota';
import type { DependenciasDeNotas } from '../aplicacion/dependencias';
import { RepositorioDrizzleDeNotas } from './repositorio-drizzle';

const deps = (): DependenciasDeNotas => ({
  notas: new RepositorioDrizzleDeNotas(baseDeDatos()),
  reloj: new RelojFijo(),
  nuevoId: nuevoUuid,
});

beforeEach(() => limpiarBaseDeDatos());
afterAll(() => cerrarBaseDeDatos());

async function hija(padreId: string) {
  const id = nuevoUuid();
  await capturar(deps(), { id, texto: 'hija' });
  await baseDeDatos().execute(
    sql`update notas set en_inbox = false, padre_id = ${padreId} where id = ${id}`,
  );
  return id;
}

describe('repositorio de notas', () => {
  it('guarda y lee una captura con su contenido y hora real', async () => {
    const id = nuevoUuid();
    const capturadaEn = new Date('2026-12-23T09:45:00-05:00');
    await capturar(deps(), { id, texto: 'Idea para el proyecto\nSegunda línea', capturadaEn });
    const nota = await deps().notas.buscar(id);
    expect(nota).toMatchObject({
      id,
      enInbox: true,
      capturadaEn,
      textoBusqueda: 'idea para el proyecto segunda linea',
    });
    expect(nota?.contenido.content).toHaveLength(2);
  });

  it('envíos simultáneos del mismo id crean una sola nota', async () => {
    const id = nuevoUuid();
    const resultados = await Promise.all(
      Array.from({ length: 5 }, () => capturar(deps(), { id, texto: 'Una vez' })),
    );
    expect(resultados.every((r) => r.ok)).toBe(true);
    const { rows } = await baseDeDatos().execute<{ total: number }>(
      sql`select count(*)::int as total from notas`,
    );
    expect(rows[0]?.total).toBe(1);
  });

  it('lista el inbox de la más nueva a la más antigua y sin archivadas ni eliminadas', async () => {
    const [a, b] = [nuevoUuid(), nuevoUuid()];
    await capturar(deps(), { id: a, texto: 'A', capturadaEn: new Date('2026-12-22T10:00:00Z') });
    await capturar(deps(), { id: b, texto: 'B', capturadaEn: new Date('2026-12-23T10:00:00Z') });
    expect((await deps().notas.listarInbox()).map((n) => n.id)).toEqual([b, a]);
    await eliminarNota(deps(), b);
    expect((await deps().notas.listarInbox()).map((n) => n.id)).toEqual([a]);
    expect(await deps().notas.contarInbox()).toBe(1);
  });

  it('elimina y restaura una nota con todas sus descendientes', async () => {
    const raiz = nuevoUuid();
    await capturar(deps(), { id: raiz, texto: 'raíz' });
    await baseDeDatos().execute(sql`update notas set en_inbox = false where id = ${raiz}`);
    const h = await hija(raiz);
    const nieta = await hija(h);
    expect((await deps().notas.conDescendientes(raiz)).map((n) => n.id)).toEqual([raiz, h, nieta]);

    const r = await eliminarNota(deps(), raiz);
    expect(r).toMatchObject({ ok: true, valor: { cantidad: 3 } });
    if (!r.ok) return;
    expect(await deshacerEliminacion(deps(), r.valor.eliminacionId)).toMatchObject({
      ok: true,
      valor: { cantidad: 3 },
    });
    const { rows } = await baseDeDatos().execute<{ total: number }>(
      sql`select count(*)::int as total from notas where eliminada_en is null`,
    );
    expect(rows[0]?.total).toBe(3);
  });

  it('la base rechaza una nota del inbox con madre y una nota que es su propia madre', async () => {
    const [a, b] = [nuevoUuid(), nuevoUuid()];
    await capturar(deps(), { id: a, texto: 'A' });
    await capturar(deps(), { id: b, texto: 'B' });
    await expect(
      baseDeDatos().execute(sql`update notas set padre_id = ${a} where id = ${b}`),
    ).rejects.toThrow();
    await expect(
      baseDeDatos().execute(sql`update notas set en_inbox = false, padre_id = id where id = ${a}`),
    ).rejects.toThrow();
  });

  it('la búsqueda usa el índice pg_trgm', async () => {
    const { rows } = await baseDeDatos().execute<{ indexdef: string }>(
      sql`select indexdef from pg_indexes where indexname = 'notas_texto_busqueda_trgm_idx'`,
    );
    expect(rows[0]?.indexdef).toContain('gin_trgm_ops');
  });
});
