import { situacion, type Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';
import type { GrupoEnPapelera, ResumenDeNota } from './puertos/repositorio-de-notas';

export const listarInbox = (deps: DependenciasDeNotas): Promise<Nota[]> => deps.notas.listarInbox();

export const contarInbox = (deps: DependenciasDeNotas): Promise<number> => deps.notas.contarInbox();

export const obtenerArbol = (deps: DependenciasDeNotas): Promise<ResumenDeNota[]> =>
  deps.notas.arbol();

export const notasDeLaRaiz = (deps: DependenciasDeNotas): Promise<ResumenDeNota[]> =>
  deps.notas.hijas(null);

export type DetalleDeNota = {
  readonly nota: Nota;
  /** Madres desde la raíz hasta la madre directa. */
  readonly ruta: ResumenDeNota[];
  readonly hijas: ResumenDeNota[];
  /** Notas que contiene en todos los niveles: se avisa antes de archivar o eliminar. */
  readonly descendientes: number;
  /** Lugar entre sus hermanas del árbol, para Subir y Bajar. `null` fuera del árbol. */
  readonly lugar: { readonly indice: number; readonly total: number } | null;
};

export async function obtenerNota(
  deps: DependenciasDeNotas,
  id: string,
): Promise<DetalleDeNota | null> {
  const nota = await deps.notas.buscar(id);
  if (!nota) return null;
  const enArbol = situacion(nota) === 'arbol';
  const [ruta, hijas, descendientes, hermanas] = await Promise.all([
    deps.notas.ancestros(id),
    deps.notas.hijas(id),
    deps.notas.contarDescendientes(id),
    enArbol ? deps.notas.hijas(nota.padreId) : Promise.resolve([]),
  ]);
  const indice = hermanas.findIndex((h) => h.id === id);
  const lugar = indice === -1 ? null : { indice, total: hermanas.length };
  return { nota, ruta, hijas, descendientes, lugar };
}

export const listarArchivo = (deps: DependenciasDeNotas): Promise<ResumenDeNota[]> =>
  deps.notas.archivadas();

export const listarPapelera = (deps: DependenciasDeNotas): Promise<GrupoEnPapelera[]> =>
  deps.notas.papelera();

/** Notas fuera de la papelera, con contenido: lo que se exporta. */
export const notasParaExportar = (deps: DependenciasDeNotas): Promise<Nota[]> =>
  deps.notas.noEliminadas();

/** Imágenes que alguna nota usa, también en la papelera: la limpieza no debe tocarlas. */
export const imagenesEnUso = (deps: DependenciasDeNotas): Promise<string[]> =>
  deps.notas.direccionesDeImagenes();
