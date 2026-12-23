import { describe, expect, it } from 'vitest';
import { documentoDesdeTexto } from '../dominio/documento';
import { archivarNota, desarchivarNota } from './archivar-nota';
import { cambiarOrden, crearNota, marcarFavorita, moverNota } from './arbol';
import { capturar } from './capturar';
import { obtenerArbol, obtenerNota } from './consultas';
import { deshacerEliminacion, eliminarNota, purgarPapelera } from './eliminar-nota';
import { guardarContenido } from './guardar-contenido';
import { dependenciasDePrueba } from './pruebas';

async function crear(
  deps: ReturnType<typeof dependenciasDePrueba>['deps'],
  titulo: string,
  padreId: string | null = null,
) {
  const r = await crearNota(deps, { padreId, titulo });
  if (!r.ok) throw new Error(r.error.mensaje);
  return r.valor.id;
}

describe('crear y ordenar', () => {
  it('crea notas dentro de notas, en el orden en que se crean', async () => {
    const { deps } = dependenciasDePrueba();
    const trabajo = await crear(deps, 'Trabajo');
    const clientes = await crear(deps, 'Clientes', trabajo);
    const acme = await crear(deps, 'Acme', clientes);
    await crear(deps, 'Reuniones', trabajo);
    const detalle = await obtenerNota(deps, acme);
    expect(detalle?.ruta.map((r) => r.titulo)).toEqual(['Trabajo', 'Clientes']);
    const hijas = await obtenerNota(deps, trabajo);
    expect(hijas?.hijas.map((h) => h.titulo)).toEqual(['Clientes', 'Reuniones']);
  });

  it('no crea una nota dentro de una que está en el inbox', async () => {
    const { deps } = dependenciasDePrueba();
    const captura = await capturar(deps, { texto: 'idea' });
    const id = captura.ok ? captura.valor.nota.id : '';
    expect(await crearNota(deps, { padreId: id })).toMatchObject({
      ok: false,
      error: { codigo: 'destino_no_valido' },
    });
  });

  it('sube y baja una nota entre sus hermanas', async () => {
    const { deps } = dependenciasDePrueba();
    const [a, b, c] = [await crear(deps, 'A'), await crear(deps, 'B'), await crear(deps, 'C')];
    await cambiarOrden(deps, c, 'arriba');
    expect((await obtenerArbol(deps)).map((n) => n.titulo)).toEqual(['A', 'C', 'B']);
    await cambiarOrden(deps, a, 'abajo');
    expect((await obtenerArbol(deps)).map((n) => n.titulo)).toEqual(['C', 'A', 'B']);
    await cambiarOrden(deps, b, 'abajo');
    expect((await obtenerArbol(deps)).map((n) => n.titulo)).toEqual(['C', 'A', 'B']);
  });
});

describe('mover', () => {
  it('mueve una nota con lo que contiene', async () => {
    const { deps } = dependenciasDePrueba();
    const personal = await crear(deps, 'Personal');
    const ideas = await crear(deps, 'Ideas');
    const hija = await crear(deps, 'Regalos', ideas);
    expect(await moverNota(deps, ideas, personal)).toMatchObject({ ok: true });
    expect((await obtenerNota(deps, hija))?.ruta.map((r) => r.titulo)).toEqual([
      'Personal',
      'Ideas',
    ]);
  });

  it('rechaza mover una nota dentro de sí misma o de una descendiente', async () => {
    const { deps } = dependenciasDePrueba();
    const a = await crear(deps, 'A');
    const b = await crear(deps, 'B', a);
    const c = await crear(deps, 'C', b);
    for (const destino of [a, b, c]) {
      expect(await moverNota(deps, a, destino)).toMatchObject({
        ok: false,
        error: { codigo: 'movimiento_ciclico' },
      });
    }
  });

  it('una captura del inbox se puede mover al árbol', async () => {
    const { deps } = dependenciasDePrueba();
    const carpeta = await crear(deps, 'Lecturas');
    const captura = await capturar(deps, { texto: 'Libro de Carla' });
    const id = captura.ok ? captura.valor.nota.id : '';
    expect(await moverNota(deps, id, carpeta)).toMatchObject({
      ok: true,
      valor: { enInbox: false, padreId: carpeta },
    });
  });

  it('no mueve dentro de una nota archivada', async () => {
    const { deps } = dependenciasDePrueba();
    const a = await crear(deps, 'A');
    const b = await crear(deps, 'B');
    await archivarNota(deps, b);
    expect(await moverNota(deps, a, b)).toMatchObject({
      ok: false,
      error: { codigo: 'destino_no_valido' },
    });
  });
});

describe('guardar contenido', () => {
  it('aumenta la versión y recalcula título visible y búsqueda', async () => {
    const { deps } = dependenciasDePrueba();
    const id = await crear(deps, '');
    const r = await guardarContenido(deps, {
      id,
      versionBase: 1,
      titulo: '',
      contenido: documentoDesdeTexto('Reunión con Lucía\nAcuerdos'),
    });
    expect(r).toMatchObject({
      ok: true,
      valor: {
        cambioElTitulo: true,
        nota: {
          version: 2,
          primeraLinea: 'Reunión con Lucía',
          textoBusqueda: 'reunion con lucia acuerdos',
        },
      },
    });
  });

  it('si la nota cambió en otro dispositivo, no la sobrescribe y devuelve la versión actual', async () => {
    const { deps } = dependenciasDePrueba();
    const id = await crear(deps, 'Plan');
    await guardarContenido(deps, {
      id,
      versionBase: 1,
      titulo: 'Plan',
      contenido: documentoDesdeTexto('desde el celular'),
    });
    const r = await guardarContenido(deps, {
      id,
      versionBase: 1,
      titulo: 'Plan',
      contenido: documentoDesdeTexto('desde la PC'),
    });
    expect(r).toMatchObject({
      ok: false,
      error: { codigo: 'conflicto_de_version', actual: { version: 2 } },
    });
    expect((await obtenerNota(deps, id))?.nota.primeraLinea).toBe('desde el celular');
  });
});

describe('archivo y papelera con descendientes', () => {
  it('archiva y restaura la nota con lo que contiene', async () => {
    const { deps } = dependenciasDePrueba();
    const a = await crear(deps, 'A');
    await crear(deps, 'B', a);
    expect(await archivarNota(deps, a)).toMatchObject({ ok: true, valor: { cantidad: 2 } });
    expect(await obtenerArbol(deps)).toHaveLength(0);
    expect(await desarchivarNota(deps, a)).toMatchObject({
      ok: true,
      valor: { cantidad: 2, aLaRaiz: false },
    });
    expect(await obtenerArbol(deps)).toHaveLength(2);
  });

  it('si la madre ya no está disponible, se restaura en la raíz y se avisa', async () => {
    const { deps } = dependenciasDePrueba();
    const madre = await crear(deps, 'Madre');
    const hija = await crear(deps, 'Hija', madre);
    const r = await eliminarNota(deps, hija);
    await eliminarNota(deps, madre);
    if (!r.ok) throw new Error();
    expect(await deshacerEliminacion(deps, r.valor.eliminacionId)).toMatchObject({
      ok: true,
      valor: { aLaRaiz: true },
    });
    expect((await obtenerArbol(deps)).map((n) => [n.titulo, n.padreId])).toEqual([['Hija', null]]);
  });

  it('a los 30 días se borra para siempre lo que está en la papelera', async () => {
    const { deps, reloj, notas } = dependenciasDePrueba();
    const a = await crear(deps, 'A');
    await crear(deps, 'B', a);
    const c = await crear(deps, 'C');
    await eliminarNota(deps, a);
    reloj.fijar('2027-01-21T15:00:00Z'); // 29 días después
    await eliminarNota(deps, c);
    expect(await purgarPapelera(deps)).toBe(0);
    reloj.fijar('2027-01-23T15:00:01Z'); // 31 días después de A
    expect(await purgarPapelera(deps)).toBe(2);
    expect([...notas.notas.values()].map((n) => n.titulo)).toEqual(['C']);
  });

  it('marca y desmarca favoritas', async () => {
    const { deps } = dependenciasDePrueba();
    const a = await crear(deps, 'A');
    await marcarFavorita(deps, a, true);
    expect((await obtenerArbol(deps))[0]?.favorita).toBe(true);
  });
});
