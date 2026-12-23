import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeNotas } from '../dominio/errores';
import { eliminar, restaurarEliminacion } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';
import { ubicarCabezas } from './restaurar';

/** Días que algo pasa en la papelera antes de borrarse para siempre (NOTAS.md §7). */
export const DIAS_EN_PAPELERA = 30;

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

/** Recupera todo lo que se eliminó junto, con su estructura. Si la madre ya no está, va a la raíz. */
export function deshacerEliminacion(
  deps: DependenciasDeNotas,
  eliminacionId: string,
): Promise<Resultado<{ cantidad: number; aLaRaiz: boolean }, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const grupo = await notas.eliminadasJuntas(eliminacionId);
    const restauradas = restaurarEliminacion(grupo, deps.reloj.ahora());
    if (!restauradas.ok) return restauradas;
    const { notas: ubicadas, aLaRaiz } = await ubicarCabezas(notas, restauradas.valor);
    await notas.actualizarEstados(ubicadas);
    for (const n of ubicadas) await notas.actualizar(n);
    return exito({ cantidad: ubicadas.length, aLaRaiz });
  });
}

/** Borra para siempre un grupo de la papelera. */
export async function eliminarDefinitivamente(
  deps: DependenciasDeNotas,
  eliminacionId: string,
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  const cantidad = await deps.notas.borrarDefinitivamente(eliminacionId);
  if (cantidad === 0)
    return fallo(errorDeNegocio('nota_no_encontrada', 'Ya no está en la papelera.'));
  return exito({ cantidad });
}

/** Borra lo que lleva más de 30 días en la papelera. */
export async function purgarPapelera(deps: DependenciasDeNotas): Promise<number> {
  const limite = new Date(deps.reloj.ahora().getTime() - DIAS_EN_PAPELERA * 86_400_000);
  return deps.notas.purgarEliminadasAntesDe(limite);
}

/** Envía varias notas a la papelera. Devuelve cada `eliminacionId` para poder deshacerlo. */
export async function eliminarVarias(
  deps: DependenciasDeNotas,
  ids: readonly string[],
): Promise<Resultado<{ eliminaciones: string[]; cantidad: number }, ErrorDeNotas>> {
  const eliminaciones: string[] = [];
  let cantidad = 0;
  for (const id of ids) {
    const r = await eliminarNota(deps, id);
    if (!r.ok) return r;
    eliminaciones.push(r.valor.eliminacionId);
    cantidad += r.valor.cantidad;
  }
  return exito({ eliminaciones, cantidad });
}
