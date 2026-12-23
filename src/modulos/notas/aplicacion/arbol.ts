import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import {
  crearNota as nuevaNota,
  devolverAlInbox as devolver,
  marcarFavorita as marcar,
  mover,
  reordenar,
} from '../dominio/arbol';
import type { Documento } from '../dominio/documento';
import type { ErrorDeNotas } from '../dominio/errores';
import type { Nota } from '../dominio/nota';
import { posicionAlFinal, posicionEntre } from '../dominio/posicion';
import type { DependenciasDeNotas } from './dependencias';

const noEncontrada = () => fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));

export type PeticionDeNotaNueva = {
  readonly id?: string;
  readonly padreId: string | null;
  readonly enInbox?: boolean;
  readonly titulo?: string;
  readonly contenido?: Documento;
};

/** Crea una nota al final de sus hermanas. */
export function crearNota(
  deps: DependenciasDeNotas,
  peticion: PeticionDeNotaNueva,
): Promise<Resultado<Nota, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const madre = peticion.padreId ? await notas.buscar(peticion.padreId) : null;
    if (peticion.padreId && !madre) return noEncontrada();
    const posicion = posicionAlFinal(await notas.posicionesDeHijas(peticion.padreId));
    const nota = nuevaNota(
      { ...peticion, id: peticion.id ?? deps.nuevoId(), madre, posicion },
      deps.reloj.ahora(),
    );
    if (!nota.ok) return nota;
    await notas.crearSiNoExiste(nota.valor);
    return nota;
  });
}

/** Mueve la nota (con lo que contiene) al final de la raíz o de otra nota. */
export function moverNota(
  deps: DependenciasDeNotas,
  id: string,
  destinoId: string | null,
): Promise<Resultado<Nota, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const nota = await notas.buscar(id);
    if (!nota) return noEncontrada();
    const destino = destinoId ? await notas.buscar(destinoId) : null;
    if (destinoId && !destino) return noEncontrada();
    if (nota.padreId === destinoId && !nota.enInbox) return exito(nota);
    const ancestros = destinoId ? (await notas.ancestros(destinoId)).map((a) => a.id) : [];
    const posicion = posicionAlFinal(await notas.posicionesDeHijas(destinoId));
    const movida = mover(nota, destino, ancestros, posicion, deps.reloj.ahora());
    if (movida.ok) await notas.actualizar(movida.valor);
    return movida;
  });
}

/** Sube o baja la nota un lugar entre sus hermanas (alternativa a arrastrar). */
export function cambiarOrden(
  deps: DependenciasDeNotas,
  id: string,
  direccion: 'arriba' | 'abajo',
): Promise<Resultado<Nota, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const nota = await notas.buscar(id);
    if (!nota) return noEncontrada();
    const hermanas = await notas.hijas(nota.padreId);
    const i = hermanas.findIndex((h) => h.id === id);
    if (i === -1) return reordenar(nota, nota.posicion ?? '', deps.reloj.ahora());
    const pos = (j: number) => hermanas[j]?.posicion ?? null;
    if (
      (direccion === 'arriba' && i === 0) ||
      (direccion === 'abajo' && i === hermanas.length - 1)
    ) {
      return exito(nota);
    }
    const posicion =
      direccion === 'arriba'
        ? posicionEntre(pos(i - 2), pos(i - 1))
        : posicionEntre(pos(i + 1), pos(i + 2));
    const reordenada = reordenar(nota, posicion, deps.reloj.ahora());
    if (reordenada.ok) await notas.actualizar(reordenada.valor);
    return reordenada;
  });
}

export async function marcarFavorita(
  deps: DependenciasDeNotas,
  id: string,
  favorita: boolean,
): Promise<Resultado<Nota, ErrorDeNotas>> {
  const nota = await deps.notas.buscar(id);
  if (!nota) return noEncontrada();
  const marcada = marcar(nota, favorita, deps.reloj.ahora());
  await deps.notas.actualizar(marcada);
  return exito(marcada);
}

/** Mueve varias notas al mismo destino. Se detiene en la primera que no se pueda mover. */
export async function moverVarias(
  deps: DependenciasDeNotas,
  ids: readonly string[],
  destinoId: string | null,
): Promise<Resultado<{ cantidad: number }, ErrorDeNotas>> {
  for (const id of ids) {
    const r = await moverNota(deps, id, destinoId);
    if (!r.ok) return r;
  }
  return exito({ cantidad: ids.length });
}

/** Deshace «Mover» de una captura: vuelve al inbox si sigue sin hijas. */
export function devolverAlInbox(
  deps: DependenciasDeNotas,
  id: string,
): Promise<Resultado<Nota, ErrorDeNotas>> {
  return deps.notas.enTransaccion(async (notas) => {
    const nota = await notas.buscar(id);
    if (!nota) return noEncontrada();
    const tieneHijas = (await notas.contarDescendientes(id)) > 0;
    const devuelta = devolver(nota, tieneHijas, deps.reloj.ahora());
    if (devuelta.ok) await notas.actualizar(devuelta.valor);
    return devuelta;
  });
}
