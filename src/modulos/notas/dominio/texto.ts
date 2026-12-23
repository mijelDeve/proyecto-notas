/** Minúsculas, sin tildes y con los espacios juntos: así se busca sin distinguirlos (NOTAS.md §10). */
export function normalizarParaBusqueda(texto: string): string {
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().replace(/\s+/g, ' ').trim();
}

/** Primera línea con texto, recortada para mostrarla como título. */
export function primeraLinea(texto: string, maximo = 120): string | null {
  const linea = texto
    .split('\n')
    .map((l) => l.trim())
    .find((l) => l !== '');
  if (linea === undefined) return null;
  return linea.length > maximo ? `${linea.slice(0, maximo - 1).trimEnd()}…` : linea;
}
