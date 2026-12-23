import { strFromU8, unzipSync } from 'fflate';
import { describe, expect, it } from 'vitest';
import { zipEnFlujo } from './zip';

async function leerTodo(flujo: ReadableStream<Uint8Array>) {
  const partes: Uint8Array[] = [];
  for await (const p of flujo) partes.push(p);
  const todo = new Uint8Array(partes.reduce((s, p) => s + p.length, 0));
  let i = 0;
  for (const p of partes) {
    todo.set(p, i);
    i += p.length;
  }
  return todo;
}

describe('zip', () => {
  it('guarda textos e imágenes con nombres en UTF-8 dentro de la carpeta raíz', async () => {
    const zip = await leerTodo(
      zipEnFlujo('notas-2026-12-23', [
        { ruta: 'Notas/Reunión con Lucía.md', datos: '# Reunión\n' },
        { ruta: 'imagenes/a.png', datos: async () => new Uint8Array([1, 2, 3]) },
        { ruta: 'imagenes/borrada.png', datos: async () => null },
      ]),
    );
    const contenido = unzipSync(zip);
    expect(Object.keys(contenido)).toEqual([
      'notas-2026-12-23/Notas/Reunión con Lucía.md',
      'notas-2026-12-23/imagenes/a.png',
    ]);
    expect(strFromU8(contenido['notas-2026-12-23/Notas/Reunión con Lucía.md']!)).toBe(
      '# Reunión\n',
    );
    expect([...contenido['notas-2026-12-23/imagenes/a.png']!]).toEqual([1, 2, 3]);
  });

  it('un zip vacío también es válido', async () => {
    expect(unzipSync(await leerTodo(zipEnFlujo('vacio', [])))).toEqual({});
  });
});
