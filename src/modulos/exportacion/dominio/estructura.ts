import { notaEnMarkdown, type NodoExportable } from './markdown';
import { NombresDeUnaCarpeta, nombreSeguro } from './nombres';

export interface NotaExportable {
  readonly id: string;
  readonly padreId: string | null;
  readonly enInbox: boolean;
  readonly titulo: string;
  readonly primeraLinea: string | null;
  readonly contenido: NodoExportable;
  readonly archivada: boolean;
  readonly capturadaEn: Date;
}

export interface ArchivoDeTexto {
  /** Ruta dentro del zip, con `/`. */
  readonly ruta: string;
  readonly texto: string;
}

/** Carpetas del zip. */
export const CARPETAS = {
  notas: 'Notas',
  inbox: 'Inbox',
  archivo: 'Archivo',
  imagenes: 'imagenes',
} as const;

/**
 * Qué archivo Markdown corresponde a cada nota (NOTAS.md §10):
 * - `Notas/` el árbol; `Archivo/` lo archivado, con su estructura; `Inbox/` las capturas.
 * - Una nota es `Nombre.md`; si contiene otras, van en la carpeta `Nombre/` junto a ella.
 * - Las imágenes van en `imagenes/` y cada nota las enlaza con una ruta relativa.
 *
 * Las notas llegan en el orden de sus hermanas (posición).
 */
export function archivosDeExportacion(
  notas: readonly NotaExportable[],
  rutaDeImagen: (src: string) => string | null,
): ArchivoDeTexto[] {
  const porId = new Map(notas.map((n) => [n.id, n]));
  const hijas = new Map<string, NotaExportable[]>();
  const raices = {
    notas: [] as NotaExportable[],
    inbox: [] as NotaExportable[],
    archivo: [] as NotaExportable[],
  };

  for (const n of notas) {
    const madre = n.padreId ? porId.get(n.padreId) : undefined;
    if (n.enInbox && !n.archivada) raices.inbox.push(n);
    else if (madre && !(n.archivada && !madre.archivada)) {
      hijas.set(madre.id, [...(hijas.get(madre.id) ?? []), n]);
    } else if (n.archivada) raices.archivo.push(n);
    else raices.notas.push(n);
  }
  // Las capturas, de la más antigua a la más nueva, como se ordenan
  raices.inbox.sort((a, b) => a.capturadaEn.getTime() - b.capturadaEn.getTime());

  const archivos: ArchivoDeTexto[] = [];
  const escribir = (nota: NotaExportable, carpeta: string[], nombres: NombresDeUnaCarpeta) => {
    const titulo = nota.titulo.trim() || nota.primeraLinea || '';
    const nombre = nombres.reservar(nombreSeguro(titulo, nota.enInbox ? 'Captura' : 'Sin título'));
    const subir = '../'.repeat(carpeta.length);
    const imagen = (src: string) => {
      const ruta = rutaDeImagen(src);
      return ruta ? `${subir}${ruta}` : null;
    };
    archivos.push({
      ruta: [...carpeta, `${nombre}.md`].join('/'),
      texto: notaEnMarkdown(nota.titulo, nota.contenido, imagen),
    });
    const suyas = hijas.get(nota.id) ?? [];
    if (suyas.length > 0) {
      const dentro = new NombresDeUnaCarpeta();
      for (const h of suyas) escribir(h, [...carpeta, nombre], dentro);
    }
  };

  for (const [seccion, lista] of Object.entries(raices) as [
    keyof typeof raices,
    NotaExportable[],
  ][]) {
    const nombres = new NombresDeUnaCarpeta();
    for (const n of lista) escribir(n, [CARPETAS[seccion]], nombres);
  }
  return archivos;
}
