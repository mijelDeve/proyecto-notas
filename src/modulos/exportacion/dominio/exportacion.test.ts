import { describe, expect, it } from 'vitest';
import { archivosDeExportacion, type NotaExportable } from './estructura';
import { notaEnMarkdown, type NodoExportable } from './markdown';
import { NombresDeUnaCarpeta, nombreSeguro } from './nombres';

const p = (...content: NodoExportable[]): NodoExportable => ({ type: 'paragraph', content });
const t = (text: string, ...marcas: string[]): NodoExportable => ({
  type: 'text',
  text,
  marks: marcas.map((type) => ({ type })),
});
const doc = (...content: NodoExportable[]): NodoExportable => ({ type: 'doc', content });
const sinImagenes = () => null;

describe('markdown', () => {
  it('convierte bloques y marcas', () => {
    const md = notaEnMarkdown(
      'Reunión',
      doc(
        { type: 'heading', attrs: { level: 2 }, content: [t('Acuerdos')] },
        p(
          t('Hablar con '),
          t('Lucía', 'bold'),
          t(' sobre '),
          t('enero', 'italic'),
          t('. '),
          t('viejo', 'strike'),
        ),
        {
          type: 'bulletList',
          content: [
            { type: 'listItem', content: [p(t('uno'))] },
            { type: 'listItem', content: [p(t('dos'))] },
          ],
        },
        {
          type: 'orderedList',
          attrs: { start: 3 },
          content: [{ type: 'listItem', content: [p(t('tres'))] }],
        },
        {
          type: 'taskList',
          content: [
            { type: 'taskItem', attrs: { checked: true }, content: [p(t('hecho'))] },
            { type: 'taskItem', attrs: { checked: false }, content: [p(t('pendiente'))] },
          ],
        },
        { type: 'blockquote', content: [p(t('cita')), p(t('otra'))] },
        {
          type: 'codeBlock',
          attrs: { language: 'ts' },
          content: [{ type: 'text', text: 'const a = `x`;\n```' }],
        },
        { type: 'horizontalRule' },
        p(
          {
            type: 'text',
            text: 'sitio',
            marks: [{ type: 'link', attrs: { href: 'https://ejemplo.pe/a b' } }],
          },
          t(' y '),
          t('a`b', 'code'),
        ),
      ),
      sinImagenes,
    );
    expect(md).toBe(
      [
        '# Reunión',
        '## Acuerdos',
        'Hablar con **Lucía** sobre *enero*. ~~viejo~~',
        '- uno\n- dos',
        '3. tres',
        '- [x] hecho\n- [ ] pendiente',
        '> cita\n>\n> otra',
        '````ts\nconst a = `x`;\n```\n````',
        '---',
        '[sitio](<https://ejemplo.pe/a b>) y ``a`b``',
      ].join('\n\n') + '\n',
    );
  });

  it('escapa lo que Markdown interpretaría', () => {
    const md = notaEnMarkdown(
      '',
      doc(p(t('# no es título')), p(t('- ni lista')), p(t('1. ni número')), p(t('a*b_c [d] <e>'))),
      sinImagenes,
    );
    expect(md).toBe(
      '\\# no es título\n\n\\- ni lista\n\n1\\. ni número\n\na\\*b\\_c \\[d\\] \\<e\\>\n',
    );
  });

  it('sangra los elementos de lista con varios bloques y listas dentro', () => {
    const md = notaEnMarkdown(
      '',
      doc({
        type: 'bulletList',
        content: [
          {
            type: 'listItem',
            content: [
              p(t('padre')),
              { type: 'bulletList', content: [{ type: 'listItem', content: [p(t('hija'))] }] },
            ],
          },
        ],
      }),
      sinImagenes,
    );
    expect(md).toBe('- padre\n\n  - hija\n');
  });

  it('enlaza las imágenes con su ruta o avisa si ya no están', () => {
    const md = notaEnMarkdown(
      '',
      doc(
        { type: 'image', attrs: { src: '/api/adjuntos/a', alt: 'Plano' } },
        { type: 'image', attrs: { src: '/api/adjuntos/b', alt: 'Perdida' } },
      ),
      (src) => (src.endsWith('/a') ? '../imagenes/a.png' : null),
    );
    expect(md).toBe('![Plano](../imagenes/a.png)\n\n*[Imagen no disponible: Perdida]*\n');
  });
});

describe('nombres de archivo', () => {
  it('quita caracteres no válidos, recorta y evita nombres reservados', () => {
    expect(nombreSeguro('Plan: Q1/Q2 <borrador>?')).toBe('Plan Q1 Q2 borrador');
    expect(nombreSeguro('   ')).toBe('Sin título');
    expect(nombreSeguro('...oculto.')).toBe('oculto');
    expect(nombreSeguro('CON')).toBe('_CON');
    expect(nombreSeguro('nul.txt')).toBe('_nul.txt');
    expect(Array.from(nombreSeguro('😀'.repeat(100)))).toHaveLength(80);
  });

  it('resuelve repetidos sin distinguir mayúsculas', () => {
    const nombres = new NombresDeUnaCarpeta();
    expect(['Ideas', 'ideas', 'Ideas', 'Otra'].map((n) => nombres.reservar(n))).toEqual([
      'Ideas',
      'ideas (2)',
      'Ideas (3)',
      'Otra',
    ]);
  });
});

describe('estructura del zip', () => {
  const nota = (datos: Partial<NotaExportable> & { id: string }): NotaExportable => ({
    padreId: null,
    enInbox: false,
    titulo: '',
    primeraLinea: null,
    contenido: doc(),
    archivada: false,
    capturadaEn: new Date('2026-12-01T00:00:00Z'),
    ...datos,
  });

  it('separa árbol, inbox y archivo, con carpetas por jerarquía y rutas relativas a las imágenes', () => {
    const conImagen = doc({ type: 'image', attrs: { src: 'x', alt: 'Foto' } });
    const archivos = archivosDeExportacion(
      [
        nota({ id: 't', titulo: 'Trabajo' }),
        nota({ id: 'c', titulo: 'Clientes', padreId: 't', contenido: conImagen }),
        nota({ id: 't2', titulo: 'trabajo' }),
        nota({
          id: 'i2',
          enInbox: true,
          primeraLinea: 'Comprar pilas',
          capturadaEn: new Date('2026-12-03'),
        }),
        nota({
          id: 'i1',
          enInbox: true,
          primeraLinea: 'Llamar: dentista',
          capturadaEn: new Date('2026-12-02'),
        }),
        nota({ id: 'a', titulo: 'Viejo', archivada: true }),
        nota({ id: 'ah', titulo: 'Hija vieja', padreId: 'a', archivada: true }),
        // Archivada sola dentro de una nota del árbol: va al archivo
        nota({ id: 'sola', titulo: 'Suelta', padreId: 't', archivada: true }),
        nota({ id: 'vacia' }),
      ],
      () => 'imagenes/x.png',
    );
    expect(archivos.map((a) => a.ruta)).toEqual([
      'Notas/Trabajo.md',
      'Notas/Trabajo/Clientes.md',
      'Notas/trabajo (2).md',
      'Notas/Sin título.md',
      'Inbox/Llamar dentista.md',
      'Inbox/Comprar pilas.md',
      'Archivo/Viejo.md',
      'Archivo/Viejo/Hija vieja.md',
      'Archivo/Suelta.md',
    ]);
    expect(archivos[1]!.texto).toBe('# Clientes\n\n![Foto](../../imagenes/x.png)\n');
  });
});
