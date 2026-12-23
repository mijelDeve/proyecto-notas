/**
 * Índice fraccionario (NOTAS.md §6): claves de texto que se ordenan alfabéticamente y siempre
 * admiten otra entre dos. Mover una nota cambia solo su clave, no la de sus hermanas.
 * Las claves nunca terminan en el primer dígito, así siempre cabe una antes.
 */
const DIGITOS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz';
const BASE = DIGITOS.length;
const valor = (clave: string, i: number) => (i < clave.length ? DIGITOS.indexOf(clave[i]!) : 0);

/** Clave entre `antes` y `despues` (sin valor: sin límite por ese lado). Requiere antes < despues. */
export function posicionEntre(antes: string | null, despues: string | null): string {
  const a = antes ?? '';
  if (despues !== null && a >= despues) {
    throw new Error(`posicionEntre: «${a}» no es menor que «${despues}»`);
  }
  let resultado = '';
  let i = 0;
  // Mientras ambas compartan dígitos, se copian
  if (despues !== null) {
    for (;;) {
      const da = valor(a, i);
      const db = i < despues.length ? DIGITOS.indexOf(despues[i]!) : BASE;
      if (da === db) {
        resultado += DIGITOS[da];
        i++;
        continue;
      }
      const medio = Math.floor((da + db) / 2);
      if (medio > da) return resultado + DIGITOS[medio];
      // Son consecutivos: se sigue con `antes` y ya no hay límite superior
      resultado += DIGITOS[da];
      i++;
      break;
    }
  }
  for (;;) {
    const da = valor(a, i);
    if (da < BASE - 1) return resultado + DIGITOS[Math.floor((da + BASE) / 2)];
    resultado += DIGITOS[da];
    i++;
  }
}

/** Clave para el final de una lista ordenada de hermanas. */
export const posicionAlFinal = (hermanas: readonly (string | null)[]) => {
  const ultimas = hermanas.filter((p): p is string => p !== null).sort();
  return posicionEntre(ultimas.at(-1) ?? null, null);
};
