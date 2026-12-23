import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import { archivarNota } from '../aplicacion/archivar-nota';
import { cambiarOrden, crearNota, moverNota } from '../aplicacion/arbol';
import type { DependenciasDeNotas } from '../aplicacion/dependencias';
import { eliminarNota, purgarPapelera } from '../aplicacion/eliminar-nota';
import { buscarNotas } from '../aplicacion/buscar';
import { guardarContenido } from '../aplicacion/guardar-contenido';
import { documentoDesdeTexto } from '../dominio/documento';
import { posicionEntre } from '../dominio/posicion';
import { RepositorioDrizzleDeNotas } from './repositorio-drizzle';

const reloj = new RelojFijo();
const deps = (): DependenciasDeNotas => ({
  notas: new RepositorioDrizzleDeNotas(baseDeDatos()),
  reloj,
  nuevoId: nuevoUuid,
});

async function crear(titulo: string, padreId: string | null = null) {
  const r = await crearNota(deps(), { padreId, titulo });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor.id;
}

const titulos = async () => (await deps().notas.arbol()).map((n) => n.titulo);

beforeEach(async () => {
  reloj.fijar('2026-12-23T15:00:00Z');
  await limpiarBaseDeDatos();
});
afterAll(() => cerrarBaseDeDatos());

describe('árbol en PostgreSQL', () => {
  it('ordena por posición byte a byte (mayúsculas antes que minúsculas)', async () => {
    const a = await crear('A');
    const b = await crear('B');
    // Fuerza claves que el orden del idioma pondría al revés
    await baseDeDatos().execute(sql`update notas set posicion = 'Z' where id = ${a}`);
    await baseDeDatos().execute(sql`update notas set posicion = 'a' where id = ${b}`);
    expect(await titulos()).toEqual(['A', 'B']);
    expect(posicionEntre('Z', 'a') > 'Z').toBe(true);
    await cambiarOrden(deps(), b, 'arriba');
    expect(await titulos()).toEqual(['B', 'A']);
  });

  it('dos movimientos simultáneos que formarían un ciclo: solo uno se aplica', async () => {
    const a = await crear('A');
    const b = await crear('B');
    const [r1, r2] = await Promise.all([moverNota(deps(), a, b), moverNota(deps(), b, a)]);
    expect([r1.ok, r2.ok].sort()).toEqual([false, true]);
    const { rows } = await baseDeDatos().execute<{ raices: number }>(
      sql`select count(*)::int as raices from notas where padre_id is null`,
    );
    expect(rows[0]?.raices).toBe(1);
  });

  it('dos guardados simultáneos con la misma versión: uno gana y el otro recibe conflicto', async () => {
    const id = await crear('Plan');
    const guardar = (texto: string) =>
      guardarContenido(deps(), {
        id,
        versionBase: 1,
        titulo: 'Plan',
        contenido: documentoDesdeTexto(texto),
      });
    const resultados = await Promise.all([guardar('uno'), guardar('dos'), guardar('tres')]);
    expect(resultados.filter((r) => r.ok)).toHaveLength(1);
    expect(
      resultados.filter((r) => !r.ok && r.error.codigo === 'conflicto_de_version'),
    ).toHaveLength(2);
  });

  it('archivo y papelera muestran solo la nota que encabeza cada grupo', async () => {
    const a = await crear('A');
    await crear('A1', a);
    const b = await crear('B');
    await crear('B1', b);
    await archivarNota(deps(), a);
    await eliminarNota(deps(), b);
    expect((await deps().notas.archivadas()).map((n) => n.titulo)).toEqual(['A']);
    const papelera = await deps().notas.papelera();
    expect(papelera.map((g) => [g.cabeza.titulo, g.cantidad])).toEqual([['B', 2]]);
  });

  it('la purga borra lo que lleva más de 30 días, con lo que contiene', async () => {
    const a = await crear('A');
    await crear('A1', a);
    await eliminarNota(deps(), a);
    reloj.fijar('2027-01-23T15:00:01Z');
    expect(await purgarPapelera(deps())).toBeGreaterThanOrEqual(1);
    const { rows } = await baseDeDatos().execute<{ total: number }>(
      sql`select count(*)::int as total from notas`,
    );
    expect(rows[0]?.total).toBe(0);
  });

  it('con 5 000 notas, el árbol se lee rápido', async () => {
    // 50 carpetas con 99 notas cada una
    await baseDeDatos().execute(sql`
      insert into notas (id, padre_id, en_inbox, titulo, contenido, texto_busqueda, primera_linea, posicion, capturada_en, creada_en, actualizada_en)
      select gen_random_uuid(), null, false, 'Carpeta ' || i, '{"type":"doc"}', 'carpeta ' || i, null, lpad(i::text, 4, '0') || 'V', now(), now(), now()
      from generate_series(1, 50) i`);
    await baseDeDatos().execute(sql`
      insert into notas (id, padre_id, en_inbox, titulo, contenido, texto_busqueda, primera_linea, posicion, capturada_en, creada_en, actualizada_en)
      select gen_random_uuid(), c.id, false, 'Nota ' || j, '{"type":"doc"}', 'nota ' || j, null, lpad(j::text, 4, '0') || 'V', now(), now(), now()
      from notas c cross join generate_series(1, 99) j where c.padre_id is null`);
    const inicio = performance.now();
    const arbol = await deps().notas.arbol();
    const ms = performance.now() - inicio;
    expect(arbol).toHaveLength(5000);
    expect(ms).toBeLessThan(1000);
  });
});

describe('búsqueda en PostgreSQL', () => {
  it('trata % y _ como texto, no como comodines', async () => {
    await crear('Descuento 50% en enero');
    await crear('Otra nota');
    const r = await deps().notas.buscarTexto('50%', { incluirArchivo: false, limite: 10 });
    expect(r.map((n) => n.titulo)).toEqual(['Descuento 50% en enero']);
    expect(await deps().notas.buscarTexto('%', { incluirArchivo: false, limite: 10 })).toHaveLength(
      1,
    );
    expect(await deps().notas.buscarTexto('_', { incluirArchivo: false, limite: 10 })).toHaveLength(
      0,
    );
  });

  it('con 5 000 notas, buscar responde rápido', async () => {
    await baseDeDatos().execute(sql`
      insert into notas (id, padre_id, en_inbox, titulo, contenido, texto_busqueda, primera_linea, posicion, capturada_en, creada_en, actualizada_en)
      select gen_random_uuid(), null, false, 'Nota ' || i, '{"type":"doc"}',
        'nota ' || i || ' ' || md5(i::text) || ' texto de relleno para que pese', null, 'V' || lpad(i::text, 5, '0'), now(), now(), now()
      from generate_series(1, 5000) i`);
    await crear('Reunión con Lucía');
    await baseDeDatos().execute(sql`analyze notas`);
    const inicio = performance.now();
    const r = await buscarNotas(deps(), 'lucia', { incluirArchivo: false });
    const ms = performance.now() - inicio;
    expect(r.resultados.map((x) => x.titulo)).toEqual(['Reunión con Lucía']);
    expect(ms).toBeLessThan(500);
  });
});

describe('imágenes y exportación en PostgreSQL', () => {
  const conImagen = (...srcs: string[]) => ({
    type: 'doc' as const,
    content: [
      { type: 'paragraph', content: [{ type: 'text', text: 'Foto' }] },
      // Anidada en una lista: se encuentra a cualquier profundidad
      {
        type: 'bulletList',
        content: srcs.map((src) => ({
          type: 'listItem',
          content: [{ type: 'image', attrs: { src, alt: 'x' } }],
        })),
      },
    ],
  });

  it('lista las imágenes de todas las notas, también las de la papelera', async () => {
    const a = await crear('A');
    const b = await crear('B');
    await baseDeDatos().execute(
      sql`update notas set contenido = ${JSON.stringify(conImagen('/api/adjuntos/1', '/api/adjuntos/2'))}::jsonb where id = ${a}`,
    );
    await baseDeDatos().execute(
      sql`update notas set contenido = ${JSON.stringify(conImagen('/api/adjuntos/2', '/api/adjuntos/3'))}::jsonb where id = ${b}`,
    );
    await eliminarNota(deps(), b);
    expect((await deps().notas.direccionesDeImagenes()).sort()).toEqual([
      '/api/adjuntos/1',
      '/api/adjuntos/2',
      '/api/adjuntos/3',
    ]);
    // Para exportar, la papelera no cuenta
    expect((await deps().notas.noEliminadas()).map((n) => n.titulo)).toEqual(['A']);
  });
});
