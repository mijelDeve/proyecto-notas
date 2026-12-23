import { describe, expect, it } from 'vitest';
import { documentoDesdeTexto } from '../dominio/documento';
import { archivarNota, archivarVarias } from './archivar-nota';
import { crearNota, devolverAlInbox, moverNota, moverVarias } from './arbol';
import { buscarNotas } from './buscar';
import { capturar } from './capturar';
import { contarInbox } from './consultas';
import { deshacerEliminacion, eliminarVarias } from './eliminar-nota';
import { guardarContenido } from './guardar-contenido';
import { dependenciasDePrueba } from './pruebas';

type Deps = ReturnType<typeof dependenciasDePrueba>['deps'];

async function captura(deps: Deps, texto: string) {
  const r = await capturar(deps, { texto });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor.nota.id;
}

async function nota(deps: Deps, titulo: string, texto = '') {
  const r = await crearNota(deps, { padreId: null, titulo, contenido: documentoDesdeTexto(texto) });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor.id;
}

describe('ordenar el inbox', () => {
  it('deshacer «Mover» devuelve la captura al inbox', async () => {
    const { deps } = dependenciasDePrueba();
    const destino = await nota(deps, 'Lecturas');
    const id = await captura(deps, 'Libro de Carla');
    await moverNota(deps, id, destino);
    expect(await contarInbox(deps)).toBe(0);
    expect(await devolverAlInbox(deps, id)).toMatchObject({
      ok: true,
      valor: { enInbox: true, padreId: null, posicion: null },
    });
    expect(await contarInbox(deps)).toBe(1);
  });

  it('una nota que ya contiene otras no vuelve al inbox', async () => {
    const { deps } = dependenciasDePrueba();
    const id = await captura(deps, 'Idea');
    await moverNota(deps, id, null);
    await crearNota(deps, { padreId: id });
    expect(await devolverAlInbox(deps, id)).toMatchObject({ ok: false });
  });

  it('varias a la vez: mover, archivar y eliminar (y deshacer)', async () => {
    const { deps } = dependenciasDePrueba();
    const destino = await nota(deps, 'Destino');
    const [a, b, c, d, e] = await Promise.all(
      ['a', 'b', 'c', 'd', 'e'].map((t) => captura(deps, t)),
    );
    await moverVarias(deps, [a!, b!], destino);
    await archivarVarias(deps, [c!]);
    const eliminadas = await eliminarVarias(deps, [d!, e!]);
    expect(await contarInbox(deps)).toBe(0);
    if (!eliminadas.ok) throw new Error();
    expect(eliminadas.valor.eliminaciones).toHaveLength(2);
    for (const el of eliminadas.valor.eliminaciones) await deshacerEliminacion(deps, el);
    expect(await contarInbox(deps)).toBe(2);
  });
});

describe('buscar', () => {
  it('sin tildes ni mayúsculas, con coincidencias parciales; título primero', async () => {
    const { deps, reloj } = dependenciasDePrueba();
    await nota(deps, 'Varios', 'Reunión con el equipo de diseño');
    reloj.fijar('2026-12-24T10:00:00Z');
    await captura(deps, 'Llamar por la reunion del lunes');
    reloj.fijar('2026-12-20T10:00:00Z');
    await nota(deps, 'Reuniones', 'Notas sueltas');
    const { resultados } = await buscarNotas(deps, 'REUNIO', { incluirArchivo: false });
    expect(resultados.map((r) => [r.titulo, r.donde])).toEqual([
      // El título visible de una captura es su primera línea: también coincide, y es más reciente
      ['Llamar por la reunion del lunes', 'inbox'],
      ['Reuniones', 'arbol'],
      ['Varios', 'arbol'],
    ]);
    expect(resultados[2]?.fragmento).toMatchObject({ coincidencia: 'Reunió' });
  });

  it('el archivo solo con el filtro; la papelera nunca', async () => {
    const { deps } = dependenciasDePrueba();
    const archivada = await nota(deps, 'Presupuesto 2025');
    await archivarNota(deps, archivada);
    const borrada = await nota(deps, 'Presupuesto viejo');
    await eliminarVarias(deps, [borrada]);
    expect(
      (await buscarNotas(deps, 'presupuesto', { incluirArchivo: false })).resultados,
    ).toHaveLength(0);
    const conArchivo = await buscarNotas(deps, 'presupuesto', { incluirArchivo: true });
    expect(conArchivo.resultados.map((r) => [r.titulo, r.donde])).toEqual([
      ['Presupuesto 2025', 'archivada'],
    ]);
  });

  it('muestra la ruta y encuentra el texto recién guardado', async () => {
    const { deps } = dependenciasDePrueba();
    const madre = await nota(deps, 'Trabajo');
    const r = await crearNota(deps, { padreId: madre, titulo: 'Acme' });
    if (!r.ok) throw new Error();
    await guardarContenido(deps, {
      id: r.valor.id,
      versionBase: 1,
      titulo: 'Acme',
      contenido: documentoDesdeTexto('Entrega en ENERO'),
    });
    const { resultados } = await buscarNotas(deps, 'enero', { incluirArchivo: false });
    expect(resultados[0]).toMatchObject({ titulo: 'Acme', ruta: ['Trabajo'] });
  });

  it('una consulta de un carácter no busca', async () => {
    const { deps } = dependenciasDePrueba();
    await nota(deps, 'a');
    expect((await buscarNotas(deps, 'a', { incluirArchivo: true })).resultados).toEqual([]);
  });
});
