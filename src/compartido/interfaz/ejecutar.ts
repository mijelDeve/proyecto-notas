'use client';

import { toast } from 'sonner';

/** La forma de las respuestas de las Server Actions. */
export type RespuestaDeAccion<T> = { ok: true; valor: T } | { ok: false; mensaje: string };

export const SIN_CONEXION = 'No se pudo completar. Revisa la conexión e inténtalo de nuevo.';

/** Ejecuta una acción y avisa del error; devuelve el valor solo si salió bien. */
export async function ejecutar<T>(
  accion: () => Promise<RespuestaDeAccion<T>>,
): Promise<{ valor: T } | null> {
  try {
    const r = await accion();
    if (r.ok) return { valor: r.valor };
    toast.error(r.mensaje);
  } catch {
    toast.error(SIN_CONEXION);
  }
  return null;
}
