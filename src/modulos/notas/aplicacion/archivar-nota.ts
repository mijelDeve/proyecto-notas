import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeNotas } from '../dominio/errores';
import { archivar, desarchivar } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';
import { ubicarCabezas } from './restaurar';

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

/** Saca del archivo la nota y lo que se archivó junto con ella. Si su madre ya no está, va a la raíz. */
export function desarchivarNota(
  deps: DependenciasDeNotas,
  id: string,
): Promise<Resultado<{ cantidad: number; aLaRaiz: boolean }, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const grupo = await notas.conDescendientes(id);
    if (grupo.length === 0) {
      return fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
    }
    const restauradas = desarchivar(grupo, deps.reloj.ahora());
    if (!restauradas.ok) return restauradas;
    const { notas: ubicadas, aLaRaiz } = await ubicarCabezas(notas, restauradas.valor);
    await notas.actualizarEstados(ubicadas);
    for (const n of ubicadas) await notas.actualizar(n);
    return exito({ cantidad: ubicadas.length, aLaRaiz });
  });
}

/** Archiva varias notas (cada una con lo que contiene). */
export async function archivarVarias(
  deps: DependenciasDeNotas,
  ids: readonly string[],
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  let cantidad = 0;
  for (const id of ids) {
    const r = await archivarNota(deps, id);
    if (!r.ok) return r;
    cantidad += r.valor.cantidad;
  }
  return exito({ cantidad });
}
