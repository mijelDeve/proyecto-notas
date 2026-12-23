import { normalizarParaBusqueda } from './texto';

/** Mínimo de caracteres para buscar: con menos, casi todo coincide. */
export const MINIMO_PARA_BUSCAR = 2;

/** La consulta tal como se compara con `textoBusqueda`, o `null` si es demasiado corta. */
export function consultaNormalizada(consulta: string): string | null {
  const q = normalizarParaBusqueda(consulta);
  return q.length >= MINIMO_PARA_BUSCAR ? q : null;
}

export type Fragmento = {
  readonly antes: string;
  readonly coincidencia: string;
  readonly despues: string;
};

/**
 * El texto normalizado y, para cada carácter, de qué posición del original viene. Así una
 * coincidencia sin tildes ni mayúsculas se puede marcar sobre el texto original.
 */
function normalizarConMapa(texto: string): { normal: string; origen: number[] } {
  let normal = '';
  const origen: number[] = [];
  let espacioAntes = true;
  for (let i = 0; i < texto.length;) {
    const punto = texto.codePointAt(i) ?? 0;
    const caracter = String.fromCodePoint(punto);
    if (/\s/.test(caracter)) {
      if (!espacioAntes) {
        normal += ' ';
        origen.push(i);
      }
      espacioAntes = true;
    } else {
      for (const c of caracter.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase()) {
        normal += c;
        origen.push(i);
      }
      espacioAntes = false;
    }
    i += caracter.length;
  }
  return { normal, origen };
}

/**
 * Un trozo del texto alrededor de la primera coincidencia, para mostrar en los resultados.
 * Sin coincidencia (por ejemplo, solo en el título), el inicio del texto.
 */
export function fragmento(texto: string, consulta: string, largo = 160): Fragmento | null {
  const limpio = texto.replace(/\s+/g, ' ').trim();
  if (limpio === '') return null;
  const q = normalizarParaBusqueda(consulta);
  const { normal, origen } = normalizarConMapa(limpio);
  const pos = q ? normal.indexOf(q) : -1;
  if (pos === -1) {
    const corto = limpio.length > largo;
    return {
      antes: corto ? `${limpio.slice(0, largo).trimEnd()}…` : limpio,
      coincidencia: '',
      despues: '',
    };
  }
  const inicio = origen[pos]!;
  const ultimo = origen[pos + q.length - 1]!;
  const fin = ultimo + (limpio.codePointAt(ultimo)! > 0xffff ? 2 : 1);
  const margen = Math.max(0, Math.floor((largo - (fin - inicio)) / 2));
  let desde = Math.max(0, inicio - margen);
  let hasta = Math.min(limpio.length, fin + margen);
  // Cortar en espacios para no partir palabras
  if (desde > 0) desde = limpio.indexOf(' ', desde) + 1 || desde;
  if (desde > inicio) desde = inicio;
  if (hasta < limpio.length)
    hasta = limpio.lastIndexOf(' ', hasta) > fin ? limpio.lastIndexOf(' ', hasta) : hasta;
  return {
    antes: `${desde > 0 ? '…' : ''}${limpio.slice(desde, inicio)}`,
    coincidencia: limpio.slice(inicio, fin),
    despues: `${limpio.slice(fin, hasta)}${hasta < limpio.length ? '…' : ''}`,
  };
}

/**
 * Orden de los resultados (NOTAS.md §10): primero las que coinciden en el título que se ve,
 * luego por fecha de actualización, la más reciente primero.
 */
export function ordenarResultados<T extends { tituloVisible: string; actualizadaEn: Date }>(
  resultados: readonly T[],
  consulta: string,
): T[] {
  const q = normalizarParaBusqueda(consulta);
  const enTitulo = (r: T) => (normalizarParaBusqueda(r.tituloVisible).includes(q) ? 0 : 1);
  return [...resultados].sort(
    (a, b) => enTitulo(a) - enTitulo(b) || b.actualizadaEn.getTime() - a.actualizadaEn.getTime(),
  );
}
