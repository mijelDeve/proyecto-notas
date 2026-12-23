/** Error esperado de una regla de negocio: se devuelve dentro de un `Resultado`, nunca se lanza. */
export interface ErrorDeNegocio<C extends string = string> {
  readonly codigo: C;
  /** Mensaje para la persona, en español. */
  readonly mensaje: string;
  /** Campo del formulario al que se refiere, si aplica. */
  readonly campo?: string;
}

export const errorDeNegocio = <C extends string>(
  codigo: C,
  mensaje: string,
  campo?: string,
): ErrorDeNegocio<C> => (campo === undefined ? { codigo, mensaje } : { codigo, mensaje, campo });

/** Texto opcional: recorta los espacios y convierte el vacío en `null`. */
export function textoOpcional(valor: string | null | undefined): string | null {
  const limpio = valor?.trim() ?? '';
  return limpio === '' ? null : limpio;
}
