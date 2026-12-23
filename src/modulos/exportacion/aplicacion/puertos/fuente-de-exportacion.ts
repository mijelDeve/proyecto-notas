import type { NotaExportable } from '../../dominio/estructura';

export interface ImagenParaExportar {
  /** Nombre del archivo, por ejemplo `<id>.png`. */
  readonly archivo: string;
  /** Lee los bytes recién cuando se escriben en el zip. `null` si el archivo ya no está. */
  leer(): Promise<Uint8Array | null>;
}

/** Lo que la exportación necesita de las notas y de los adjuntos. */
export interface FuenteDeExportacion {
  /** Notas fuera de la papelera, en el orden de sus hermanas. */
  notas(): Promise<readonly NotaExportable[]>;
  /** La imagen de una dirección, o `null` si no es de esta aplicación o ya no existe. */
  imagen(src: string): Promise<ImagenParaExportar | null>;
}
