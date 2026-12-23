import { mkdtemp, readdir, rm, utimes } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { sql } from 'drizzle-orm';
import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import { baseDeDatos, cerrarBaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { limpiarBaseDeDatos } from '@/compartido/infraestructura/pruebas/limpiar-bd';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import { leerAdjunto, limpiarAdjuntos, subirImagen } from '../aplicacion/adjuntos';
import type { DependenciasDeAdjuntos } from '../aplicacion/dependencias';
import { AlmacenEnDisco } from './almacen-en-disco';
import { RepositorioDrizzleDeAdjuntos } from './repositorio-drizzle';

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 7, 7, 7]);
let carpeta: string;

const deps = (reloj = new RelojFijo(new Date())): DependenciasDeAdjuntos => ({
  adjuntos: new RepositorioDrizzleDeAdjuntos(baseDeDatos()),
  archivos: new AlmacenEnDisco(carpeta),
  notaDisponible: async () => true,
  enUso: async () => new Set(),
  reloj,
  nuevoId: nuevoUuid,
});

/** Una nota mínima, escrita directo: este módulo no usa los casos de uso de notas. */
async function nota() {
  const id = nuevoUuid();
  await baseDeDatos().execute(sql`
    insert into notas (id, en_inbox, contenido, texto_busqueda, capturada_en, creada_en, actualizada_en)
    values (${id}, true, '{"type":"doc"}'::jsonb, '', now(), now(), now())`);
  return id;
}

beforeEach(async () => {
  await limpiarBaseDeDatos();
  carpeta = await mkdtemp(path.join(tmpdir(), 'notas-adjuntos-'));
});
afterAll(async () => {
  await rm(carpeta, { recursive: true, force: true });
  await cerrarBaseDeDatos();
});

describe('adjuntos en PostgreSQL y disco', () => {
  it('guarda y lee; si la nota se borra, la imagen queda hasta que la limpieza vea que nadie la usa', async () => {
    const notaId = await nota();
    const r = await subirImagen(deps(), { notaId, nombre: 'foto.png', bytes: PNG });
    if (!r.ok) throw new Error(r.error.mensaje);
    expect(await readdir(carpeta)).toEqual([`${r.valor.id}.png`]);
    expect(await leerAdjunto(deps(), r.valor.id)).toMatchObject({
      ok: true,
      valor: { tipo: 'image/png', bytes: PNG },
    });

    await baseDeDatos().execute(sql`delete from notas where id = ${notaId}`);
    // Puede estar copiada en otra nota: sigue disponible
    expect(await leerAdjunto(deps(), r.valor.id)).toMatchObject({ ok: true });
    const enOchoDias = new RelojFijo(new Date(Date.now() + 8 * 24 * 60 * 60 * 1000));
    expect(await limpiarAdjuntos(deps(enOchoDias))).toEqual({ adjuntos: 1, archivos: 0 });
    expect(await leerAdjunto(deps(), r.valor.id)).toMatchObject({ ok: false });
    expect(await readdir(carpeta)).toEqual([]);
  });

  it('borra los archivos que quedaron sin fila después de una hora', async () => {
    await new AlmacenEnDisco(carpeta).escribir('aaaaaaaa-0000-4000-8000-000000000000.png', PNG);
    expect(await limpiarAdjuntos(deps())).toEqual({ adjuntos: 0, archivos: 0 });
    const viejo = new Date(Date.now() - 2 * 60 * 60 * 1000);
    await utimes(path.join(carpeta, 'aaaaaaaa-0000-4000-8000-000000000000.png'), viejo, viejo);
    expect(await limpiarAdjuntos(deps())).toEqual({ adjuntos: 0, archivos: 1 });
  });

  it('la clave foránea impide un adjunto de una nota que no existe y no queda archivo', async () => {
    const r = await subirImagen(deps(), { notaId: nuevoUuid(), nombre: 'a.png', bytes: PNG });
    expect(r).toMatchObject({ ok: false, error: { codigo: 'nota_no_encontrada' } });
    expect(await readdir(carpeta)).toEqual([]);
  });

  it('el disco solo acepta nombres generados', async () => {
    const almacen = new AlmacenEnDisco(carpeta);
    await expect(almacen.escribir('../fuera.png', PNG)).rejects.toThrow('no válido');
    await expect(almacen.leer('/etc/passwd')).rejects.toThrow('no válido');
  });
});
