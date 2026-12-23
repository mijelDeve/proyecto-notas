import { cabezasDelGrupo, ubicarAlRestaurar } from '../dominio/arbol';
import type { Nota } from '../dominio/nota';
import { posicionAlFinal } from '../dominio/posicion';
import type { RepositorioDeNotas } from './puertos/repositorio-de-notas';

/** Lleva a la raíz las notas restauradas cuya madre ya no está disponible. */
export async function ubicarCabezas(
  notas: RepositorioDeNotas,
  grupo: readonly Nota[],
): Promise<{ notas: Nota[]; aLaRaiz: boolean }> {
  const cabezas = new Set(cabezasDelGrupo(grupo).map((n) => n.id));
  let aLaRaiz = false;
  const resultado: Nota[] = [];
  for (const nota of grupo) {
    if (!cabezas.has(nota.id) || nota.padreId === null) {
      resultado.push(nota);
      continue;
    }
    const madre = await notas.buscar(nota.padreId);
    const ubicada = ubicarAlRestaurar(
      nota,
      madre,
      posicionAlFinal(await notas.posicionesDeHijas(null)),
    );
    aLaRaiz ||= ubicada.aLaRaiz;
    resultado.push(ubicada.nota);
  }
  return { notas: resultado, aLaRaiz };
}
