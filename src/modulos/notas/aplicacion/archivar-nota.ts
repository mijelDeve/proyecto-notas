import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeNotas } from '../dominio/errores';
import { archivar, desarchivar } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

/** Archiva la nota con sus descendientes. Devuelve cuántas notas se archivaron. */
export async function archivarNota(
  deps: DependenciasDeNotas,
  id: string,
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  const grupo = await deps.notas.conDescendientes(id);
  const archivadas = archivar(grupo, deps.reloj.ahora());
  if (!archivadas.ok) return archivadas;
  await deps.notas.actualizarEstados(archivadas.valor);
  return exito({ cantidad: archivadas.valor.length });
}

/** Saca del archivo la nota y lo que se archivó junto con ella. */
export async function desarchivarNota(
  deps: DependenciasDeNotas,
  id: string,
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  const grupo = await deps.notas.conDescendientes(id);
  if (grupo.length === 0) {
    return fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
  }
  const restauradas = desarchivar(grupo, deps.reloj.ahora());
  if (!restauradas.ok) return restauradas;
  await deps.notas.actualizarEstados(restauradas.valor);
  return exito({ cantidad: restauradas.valor.length });
}
