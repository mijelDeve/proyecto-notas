/**
 * Contenido de una nota: el JSON del editor (NOTAS.md §6), que es la fuente de verdad.
 * El dominio solo conoce su forma general; no depende del editor.
 */
export interface Nodo {
  readonly type: string;
  readonly content?: readonly Nodo[];
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly marks?: readonly { readonly type: string; readonly attrs?: Record<string, unknown> }[];
}

export interface Documento extends Nodo {
  readonly type: 'doc';
}

export const documentoVacio = (): Documento => ({ type: 'doc', content: [{ type: 'paragraph' }] });

/** Un párrafo por línea, conservando las líneas vacías. */
export function documentoDesdeTexto(texto: string): Documento {
  const lineas = texto.replace(/\r\n?/g, '\n').split('\n');
  return {
    type: 'doc',
    content: lineas.map((linea) =>
      linea === ''
        ? { type: 'paragraph' }
        : { type: 'paragraph', content: [{ type: 'text', text: linea }] },
    ),
  };
}

/** Nodos que forman un bloque propio: su texto va en una línea aparte. */
const BLOQUES = new Set([
  'paragraph',
  'heading',
  'codeBlock',
  'blockquote',
  'listItem',
  'taskItem',
  'horizontalRule',
]);

/** Texto plano del documento, una línea por bloque. */
export function textoPlano(documento: Nodo): string {
  const lineas: string[] = [];
  let actual = '';
  const cerrar = () => {
    lineas.push(actual);
    actual = '';
  };
  const recorrer = (nodo: Nodo) => {
    if (nodo.type === 'text') actual += nodo.text ?? '';
    else if (nodo.type === 'hardBreak') cerrar();
    const hijos = nodo.content ?? [];
    const esHoja = BLOQUES.has(nodo.type) && !hijos.some((h) => BLOQUES.has(h.type));
    hijos.forEach(recorrer);
    if (esHoja) cerrar();
  };
  recorrer(documento);
  if (actual !== '') cerrar();
  return lineas.join('\n').replace(/\n+$/, '');
}

/** Direcciones de las imágenes del documento, en orden de aparición y sin repetir. */
export function imagenesDelDocumento(documento: Nodo): string[] {
  const direcciones = new Set<string>();
  const recorrer = (nodo: Nodo) => {
    const src = nodo.attrs?.src;
    if (nodo.type === 'image' && typeof src === 'string') direcciones.add(src);
    nodo.content?.forEach(recorrer);
  };
  recorrer(documento);
  return [...direcciones];
}
