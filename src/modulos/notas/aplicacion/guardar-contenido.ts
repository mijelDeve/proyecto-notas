import { errorDeNegocio, type ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { editarContenido } from '../dominio/arbol';
import type { Documento } from '../dominio/documento';
import type { ErrorDeNotas } from '../dominio/errores';
import { tituloVisible, type Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

/** La nota cambió en otro dispositivo: no se sobrescribe, la persona elige (NOTAS.md §7). */
export type ConflictoDeVersion = ErrorDeNegocio<'conflicto_de_version'> & { readonly actual: Nota };

export type PeticionDeGuardado = {
  readonly id: string;
  /** La versión que tenía el editor al empezar a escribir. */
  readonly versionBase: number;
  readonly titulo: string;
  readonly contenido: Documento;
};

/** `cambioElTitulo`: el título que se ve en el árbol y las listas es otro. */
export type NotaGuardada = { readonly nota: Nota; readonly cambioElTitulo: boolean };

export async function guardarContenido(
  deps: DependenciasDeNotas,
  peticion: PeticionDeGuardado,
): Promise<Resultado<NotaGuardada, ErrorDeNotas | ConflictoDeVersion>> {
  const conflicto = (actual: Nota) =>
    fallo({
      ...errorDeNegocio('conflicto_de_version', 'Esta nota cambió en otro dispositivo.'),
      actual,
    });
  const nota = await deps.notas.buscar(peticion.id);
  if (!nota) return fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
  if (nota.version !== peticion.versionBase) return conflicto(nota);
  const editada = editarContenido(nota, peticion, deps.reloj.ahora());
  if (!editada.ok) return editada;
  if (await deps.notas.guardarSiVersion(editada.valor, peticion.versionBase)) {
    return exito({
      nota: editada.valor,
      cambioElTitulo: tituloVisible(nota) !== tituloVisible(editada.valor),
    });
  }
  // Otro guardado ganó entre la lectura y la escritura
  const actual = await deps.notas.buscar(peticion.id);
  return actual
    ? conflicto(actual)
    : fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
}
