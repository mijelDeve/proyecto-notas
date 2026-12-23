import type { ResumenDeNota } from '../aplicacion/puertos/repositorio-de-notas';
import { tituloVisible } from '../dominio/nota';

/** Lo que la interfaz necesita para listar una nota: sin contenido ni fechas internas. */
export type NotaEnLista = {
  readonly id: string;
  readonly padreId: string | null;
  readonly titulo: string;
  readonly favorita: boolean;
};

export const paraLista = (n: ResumenDeNota): NotaEnLista => ({
  id: n.id,
  padreId: n.padreId,
  titulo: tituloVisible(n),
  favorita: n.favorita,
});
