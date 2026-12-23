import { describe, expect, it } from 'vitest';
import { documentoDesdeTexto, textoPlano, type Documento } from './documento';
import {
  archivar,
  capturar,
  derivados,
  desarchivar,
  eliminar,
  LIMITE_DE_CAPTURA,
  restaurarEliminacion,
  situacion,
  tituloVisible,
  type Nota,
} from './nota';
import { normalizarParaBusqueda } from './texto';

const ahora = new Date('2026-12-23T15:00:00Z');

function nota(id: string, cambios: Partial<Nota> = {}): Nota {
  const resultado = capturar({ id, texto: `Nota ${id}` }, ahora);
  if (!resultado.ok) throw new Error('captura inválida');
  return { ...resultado.valor, enInbox: false, ...cambios };
}

describe('documento', () => {
  it('convierte texto en párrafos y vuelve al mismo texto', () => {
    const texto = 'Primera línea\n\nTercera, después de una vacía';
    expect(textoPlano(documentoDesdeTexto(texto))).toBe(texto);
  });

  it('extrae el texto de títulos, listas y casillas, una línea por bloque', () => {
    const documento: Documento = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Compras' }] },
        {
          type: 'taskList',
          content: [
            {
              type: 'taskItem',
              content: [
                {
                  type: 'paragraph',
                  content: [
                    { type: 'text', text: 'Pan ' },
                    { type: 'text', text: 'integral', marks: [{ type: 'bold' }] },
                  ],
                },
              ],
            },
            {
              type: 'taskItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Café' }] }],
            },
          ],
        },
      ],
    };
    expect(textoPlano(documento)).toBe('Compras\nPan integral\nCafé');
  });
});

describe('texto de búsqueda', () => {
  it('ignora tildes, mayúsculas y espacios repetidos', () => {
    expect(normalizarParaBusqueda('  Reunión   con ÑANDÚ\nmañana ')).toBe(
      'reunion con nandu manana',
    );
  });
});

describe('título visible', () => {
  it('usa el título si existe', () => {
    expect(tituloVisible({ titulo: 'Ideas', primeraLinea: 'Otra cosa' })).toBe('Ideas');
  });

  it('sin título, muestra la primera línea con texto del contenido, recortada', () => {
    const { primeraLinea } = derivados('', documentoDesdeTexto('\n  Llamar a Ana  \nmás'));
    expect(tituloVisible({ titulo: '  ', primeraLinea })).toBe('Llamar a Ana');
    const larga = derivados('', documentoDesdeTexto('a'.repeat(500))).primeraLinea ?? '';
    expect(larga).toHaveLength(120);
    expect(larga.endsWith('…')).toBe(true);
  });

  it('sin título ni contenido, «Sin título»', () => {
    expect(
      tituloVisible({ titulo: '', primeraLinea: derivados('', { type: 'doc' }).primeraLinea }),
    ).toBe('Sin título');
  });
});

describe('captura', () => {
  it('crea una nota en el inbox, sin lugar en el árbol', () => {
    const r = capturar({ id: 'a', texto: 'Comprar Café\n' }, ahora);
    expect(r.ok && r.valor).toMatchObject({
      enInbox: true,
      padreId: null,
      titulo: '',
      version: 1,
      textoBusqueda: 'comprar cafe',
    });
    expect(r.ok && situacion(r.valor)).toBe('inbox');
  });

  it('rechaza una captura vacía o demasiado larga', () => {
    expect(capturar({ id: 'a', texto: ' \n\t ' }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'captura_vacia' },
    });
    expect(capturar({ id: 'a', texto: 'x'.repeat(LIMITE_DE_CAPTURA + 1) }, ahora)).toMatchObject({
      ok: false,
      error: { codigo: 'captura_demasiado_larga' },
    });
  });

  it('conserva la hora real de la captura, salvo si viene del futuro', () => {
    const antes = new Date('2026-12-23T09:00:00Z');
    const r1 = capturar({ id: 'a', texto: 'x', capturadaEn: antes }, ahora);
    expect(r1.ok && r1.valor.capturadaEn).toEqual(antes);
    const r2 = capturar(
      { id: 'b', texto: 'x', capturadaEn: new Date('2027-01-01T00:00:00Z') },
      ahora,
    );
    expect(r2.ok && r2.valor.capturadaEn).toEqual(ahora);
  });
});

describe('archivar y restaurar con descendientes', () => {
  const despues = new Date('2026-12-24T10:00:00Z');

  it('archiva la nota y sus descendientes, salvo las que ya estaban archivadas', () => {
    const yaArchivada = nota('c', { padreId: 'a', archivadaEn: new Date('2026-12-01T00:00:00Z') });
    const r = archivar([nota('a'), nota('b', { padreId: 'a' }), yaArchivada], despues);
    expect(r.ok && r.valor.map((n) => n.id)).toEqual(['a', 'b']);
  });

  it('desarchivar trae solo lo que se archivó junto', () => {
    const grupo = [
      nota('a', { archivadaEn: despues }),
      nota('b', { padreId: 'a', archivadaEn: despues }),
      nota('c', { padreId: 'a', archivadaEn: new Date('2026-12-01T00:00:00Z') }),
    ];
    const r = desarchivar(grupo, despues);
    expect(r.ok && r.valor.map((n) => [n.id, n.archivadaEn])).toEqual([
      ['a', null],
      ['b', null],
    ]);
  });

  it('no archiva una nota que ya está en la papelera', () => {
    expect(archivar([nota('a', { eliminadaEn: despues })], despues)).toMatchObject({
      ok: false,
      error: { codigo: 'nota_no_disponible' },
    });
  });

  it('elimina el grupo con un mismo id y lo restaura completo', () => {
    const r = eliminar([nota('a'), nota('b', { padreId: 'a' })], despues, 'e1');
    expect(
      r.ok && r.valor.every((n) => n.eliminacionId === 'e1' && n.eliminadaEn === despues),
    ).toBe(true);
    const restauradas = restaurarEliminacion(r.ok ? r.valor : [], despues);
    expect(
      restauradas.ok && restauradas.valor.map((n) => [n.id, n.eliminadaEn, n.padreId]),
    ).toEqual([
      ['a', null, null],
      ['b', null, 'a'],
    ]);
  });
});

describe('imágenes del documento', () => {
  it('encuentra las imágenes a cualquier profundidad, sin repetir', async () => {
    const { imagenesDelDocumento } = await import('./documento');
    expect(
      imagenesDelDocumento({
        type: 'doc',
        content: [
          { type: 'image', attrs: { src: '/api/adjuntos/a' } },
          { type: 'blockquote', content: [{ type: 'image', attrs: { src: '/api/adjuntos/b' } }] },
          { type: 'image', attrs: { src: '/api/adjuntos/a' } },
          { type: 'image', attrs: {} },
        ],
      }),
    ).toEqual(['/api/adjuntos/a', '/api/adjuntos/b']);
  });
});
