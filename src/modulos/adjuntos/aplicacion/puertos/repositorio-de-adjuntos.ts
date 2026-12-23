import type { Adjunto } from '../../dominio/imagen';

export type FilaDeAdjunto = Pick<Adjunto, 'id' | 'ruta' | 'creadoEn'>;

/** Filas de la tabla `adjuntos`. */
export interface RepositorioDeAdjuntos {
  /** Devuelve `false` si la nota ya no existe (la base lo impide con una clave foránea). */
  guardar(adjunto: Adjunto): Promise<boolean>;
  buscar(id: string): Promise<Adjunto | null>;
  todos(): Promise<readonly FilaDeAdjunto[]>;
  borrar(ids: readonly string[]): Promise<void>;
}
