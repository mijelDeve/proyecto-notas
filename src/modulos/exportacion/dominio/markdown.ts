/**
 * Convierte el JSON del editor en Markdown (CommonMark con casillas y tachado de GFM).
 * Solo conoce la forma del documento: no depende del editor.
 */
export interface NodoExportable {
  readonly type: string;
  readonly content?: readonly NodoExportable[];
  readonly text?: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly marks?: readonly { readonly type: string; readonly attrs?: Record<string, unknown> }[];
}

/** Ruta relativa con la que se enlaza cada imagen, o `null` si ya no existe. */
export type RutaDeImagen = (src: string) => string | null;

const texto = (v: unknown) => (typeof v === 'string' ? v : '');

/** Caracteres que Markdown interpretaría. */
const escapar = (t: string) => t.replace(/[\\`*_[\]<>~|]/g, (c) => `\\${c}`);

/** Lo que al principio de una línea se leería como título, cita o lista. */
const escaparInicio = (linea: string) =>
  linea.replace(/^(\s*)([#>+-]|\d+[.)])/, (_, espacio: string, marca: string) =>
    /^\d/.test(marca) ? `${espacio}${marca.replace(/([.)])$/, '\\$1')}` : `${espacio}\\${marca}`,
  );

/** Comillas invertidas suficientes para envolver un texto que ya tiene algunas. */
function cercoPara(t: string, minimo: number) {
  const mas = Math.max(0, ...[...t.matchAll(/`+/g)].map((m) => m[0].length));
  return '`'.repeat(Math.max(minimo, mas + 1));
}

function codigoEnLinea(t: string) {
  const cerco = cercoPara(t, 1);
  const relleno = t.startsWith('`') || t.endsWith('`') ? ' ' : '';
  return `${cerco}${relleno}${t}${relleno}${cerco}`;
}

const direccionDeEnlace = (href: string) =>
  /[\s()<>]/.test(href) ? `<${href.replace(/[<>]/g, encodeURIComponent)}>` : href;

function enLinea(nodos: readonly NodoExportable[] | undefined, imagen: RutaDeImagen): string {
  return (nodos ?? [])
    .map((n) => {
      if (n.type === 'hardBreak') return '\\\n';
      if (n.type === 'image') return imagenEnMarkdown(n, imagen);
      if (n.type !== 'text') return enLinea(n.content, imagen);
      const marcas = new Set((n.marks ?? []).map((m) => m.type));
      let t = marcas.has('code') ? codigoEnLinea(n.text ?? '') : escapar(n.text ?? '');
      if (marcas.has('bold')) t = `**${t}**`;
      if (marcas.has('italic')) t = `*${t}*`;
      if (marcas.has('strike')) t = `~~${t}~~`;
      const enlace = n.marks?.find((m) => m.type === 'link');
      const href = texto(enlace?.attrs?.href);
      if (href) t = `[${t}](${direccionDeEnlace(href)})`;
      return t;
    })
    .join('');
}

function imagenEnMarkdown(n: NodoExportable, imagen: RutaDeImagen) {
  const alt = escapar(texto(n.attrs?.alt) || 'Imagen');
  const ruta = imagen(texto(n.attrs?.src));
  return ruta ? `![${alt}](${direccionDeEnlace(ruta)})` : `*[Imagen no disponible: ${alt}]*`;
}

/** Sangra las líneas siguientes a la primera (contenido de un elemento de lista). */
const sangrar = (bloque: string, espacios: number) =>
  bloque
    .split('\n')
    .map((l, i) => (i === 0 || l === '' ? l : ' '.repeat(espacios) + l))
    .join('\n');

function lista(n: NodoExportable, imagen: RutaDeImagen): string {
  const inicio = typeof n.attrs?.start === 'number' ? n.attrs.start : 1;
  return (n.content ?? [])
    .map((item, i) => {
      let marca = '- ';
      if (n.type === 'orderedList') marca = `${inicio + i}. `;
      if (item.type === 'taskItem') marca = item.attrs?.checked ? '- [x] ' : '- [ ] ';
      const cuerpo = bloques(item.content, imagen) || '';
      return marca + sangrar(cuerpo, n.type === 'orderedList' ? marca.length : 2);
    })
    .join('\n');
}

function bloque(n: NodoExportable, imagen: RutaDeImagen): string {
  switch (n.type) {
    case 'paragraph':
      return escaparInicio(enLinea(n.content, imagen));
    case 'heading': {
      const nivel = Math.min(6, Math.max(1, Number(n.attrs?.level) || 1));
      return `${'#'.repeat(nivel)} ${enLinea(n.content, imagen)}`;
    }
    case 'bulletList':
    case 'orderedList':
    case 'taskList':
      return lista(n, imagen);
    case 'blockquote':
      return bloques(n.content, imagen)
        .split('\n')
        .map((l) => (l === '' ? '>' : `> ${l}`))
        .join('\n');
    case 'codeBlock': {
      const codigo = (n.content ?? []).map((t) => t.text ?? '').join('');
      const cerco = cercoPara(codigo, 3);
      return `${cerco}${texto(n.attrs?.language)}\n${codigo}\n${cerco}`;
    }
    case 'horizontalRule':
      return '---';
    case 'image':
      return imagenEnMarkdown(n, imagen);
    default:
      return n.content ? bloques(n.content, imagen) : escapar(n.text ?? '');
  }
}

function bloques(nodos: readonly NodoExportable[] | undefined, imagen: RutaDeImagen): string {
  return (nodos ?? [])
    .map((n) => bloque(n, imagen))
    .join('\n\n')
    .replace(/\n{3,}/g, '\n\n');
}

/** Markdown de una nota: el título como `#` si tiene, y luego su texto. */
export function notaEnMarkdown(
  titulo: string,
  contenido: NodoExportable,
  imagen: RutaDeImagen,
): string {
  const cuerpo = bloques(contenido.content, imagen).trim();
  const cabeza = titulo.trim() ? `# ${escapar(titulo.trim())}` : '';
  return `${[cabeza, cuerpo].filter(Boolean).join('\n\n')}\n`;
}

/** Direcciones de las imágenes de un documento, sin repetir. */
export function imagenesDe(nodo: NodoExportable, encontradas = new Set<string>()): Set<string> {
  if (nodo.type === 'image' && typeof nodo.attrs?.src === 'string') encontradas.add(nodo.attrs.src);
  for (const hijo of nodo.content ?? []) imagenesDe(hijo, encontradas);
  return encontradas;
}
