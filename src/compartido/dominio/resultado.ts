/**
 * Resultado de una operación que puede fallar por una regla de negocio.
 * Los errores esperados se devuelven así; las excepciones quedan para fallos inesperados.
 */
export type Resultado<T, E> =
  { readonly ok: true; readonly valor: T } | { readonly ok: false; readonly error: E };

export const exito = <T>(valor: T): Resultado<T, never> => ({ ok: true, valor });

export const fallo = <E>(error: E): Resultado<never, E> => ({ ok: false, error });

/** Encadena una operación que solo se ejecuta si la anterior tuvo éxito. */
export function luego<T, U, E, F>(
  resultado: Resultado<T, E>,
  siguiente: (valor: T) => Resultado<U, F>,
): Resultado<U, E | F> {
  return resultado.ok ? siguiente(resultado.valor) : resultado;
}
