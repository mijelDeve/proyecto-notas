import { exito, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeNotas } from '../dominio/errores';
import { eliminar, restaurarEliminacion } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

/** Envía la nota y sus descendientes a la papelera. El `eliminacionId` permite deshacerlo. */
export async function eliminarNota(
  deps: DependenciasDeNotas,
  id: string,
): Promise<Resultado<{ eliminacionId: string; cantidad: number }, ErrorDeNotas>> {
  const grupo = await deps.notas.conDescendientes(id);
  const eliminacionId = deps.nuevoId();
  const eliminadas = eliminar(grupo, deps.reloj.ahora(), eliminacionId);
  if (!eliminadas.ok) return eliminadas;
  await deps.notas.actualizarEstados(eliminadas.valor);
  return exito({ eliminacionId, cantidad: eliminadas.valor.length });
}

/** Recupera todo lo que se eliminó junto. */
export async function deshacerEliminacion(
  deps: DependenciasDeNotas,
  eliminacionId: string,
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  const grupo = await deps.notas.eliminadasJuntas(eliminacionId);
  const restauradas = restaurarEliminacion(grupo, deps.reloj.ahora());
  if (!restauradas.ok) return restauradas;
  await deps.notas.actualizarEstados(restauradas.valor);
  return exito({ cantidad: restauradas.valor.length });
}
