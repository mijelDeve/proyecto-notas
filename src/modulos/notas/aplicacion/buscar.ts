import {
  consultaNormalizada,
  fragmento,
  ordenarResultados,
  type Fragmento,
} from '../dominio/busqueda';
import { textoPlano } from '../dominio/documento';
import { tituloVisible } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

/** Se buscan estas candidatas y se muestran las primeras, ya ordenadas. */
const CANDIDATAS = 200;
export const RESULTADOS_A_MOSTRAR = 50;

export type ResultadoDeBusqueda = {
  readonly id: string;
  readonly titulo: string;
  readonly donde: 'inbox' | 'arbol' | 'archivada';
  /** Títulos de las madres, desde la raíz. */
  readonly ruta: readonly string[];
  readonly fragmento: Fragmento | null;
  readonly actualizadaEn: Date;
};

/** Busca en títulos y contenido, incluido el inbox; el archivo solo si se pide (NOTAS.md §10). */
export async function buscarNotas(
  deps: DependenciasDeNotas,
  consulta: string,
  opciones: { readonly incluirArchivo: boolean },
): Promise<{ resultados: ResultadoDeBusqueda[]; hayMas: boolean }> {
  const q = consultaNormalizada(consulta);
  if (!q) return { resultados: [], hayMas: false };
  const candidatas = await deps.notas.buscarTexto(q, {
    incluirArchivo: opciones.incluirArchivo,
    limite: CANDIDATAS,
  });
  const ordenadas = ordenarResultados(
    candidatas.map((c) => ({ ...c, tituloVisible: tituloVisible(c) })),
    q,
  );
  const elegidas = ordenadas.slice(0, RESULTADOS_A_MOSTRAR);
  const [contenidos, rutas] = await Promise.all([
    deps.notas.contenidos(elegidas.map((e) => e.id)),
    Promise.all(elegidas.map((e) => (e.padreId ? deps.notas.ancestros(e.id) : []))),
  ]);
  const resultados = elegidas.map((e, i) => {
    const contenido = contenidos.get(e.id);
    return {
      id: e.id,
      titulo: e.tituloVisible,
      donde: e.archivadaEn ? 'archivada' : e.enInbox ? 'inbox' : 'arbol',
      ruta: (rutas[i] ?? []).map(tituloVisible),
      fragmento: contenido ? fragmento(textoPlano(contenido), q) : null,
      actualizadaEn: e.actualizadaEn,
    } satisfies ResultadoDeBusqueda;
  });
  return { resultados, hayMas: ordenadas.length > RESULTADOS_A_MOSTRAR };
}
