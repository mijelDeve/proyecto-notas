'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { notas } from '@/composicion/contenedor';
import type { Documento } from '../dominio/documento';

/** Respuesta de una Server Action. Un fallo inesperado (red, servidor) se lanza. */
export type Respuesta<T = null> = { ok: true; valor: T } | { ok: false; mensaje: string };

const id = z.uuid();
const datosInvalidos = { ok: false, mensaje: 'Los datos no son válidos.' } as const;

/** Lo que guarda el editor. Se limita el tamaño; la forma la valida el propio editor. */
const LIMITE_DEL_CONTENIDO = 2_000_000;
type NodoRecibido = { type: string; content?: NodoRecibido[]; [clave: string]: unknown };
const nodo: z.ZodType<NodoRecibido> = z.lazy(() =>
  z.looseObject({ type: z.string().max(40), content: z.array(nodo).optional() }),
);
const documento = z
  .looseObject({ type: z.literal('doc'), content: z.array(nodo).optional() })
  .refine((d) => JSON.stringify(d).length <= LIMITE_DEL_CONTENIDO, 'La nota es demasiado grande.');
const titulo = z.string().max(2000);

/** El árbol, el inbox y la nota abierta aparecen en toda la interfaz. */
const actualizar = () => revalidatePath('/', 'layout');

type Resultado<T> = { ok: true; valor: T } | { ok: false; error: { mensaje: string } };
function responder<T, U>(r: Resultado<T>, valor: (v: T) => U): Respuesta<U> {
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: valor(r.valor) };
}

const esquemaDeNotaNueva = z.object({
  padreId: id.nullable(),
  enInbox: z.boolean().optional(),
  titulo: titulo.optional(),
  contenido: documento.optional(),
});

export async function crearNotaAccion(datos: {
  padreId: string | null;
  enInbox?: boolean;
  titulo?: string;
  contenido?: Documento;
}): Promise<Respuesta<{ id: string }>> {
  const entrada = esquemaDeNotaNueva.safeParse(datos);
  if (!entrada.success) return datosInvalidos;
  const r = await notas.crearNota({
    ...entrada.data,
    contenido: entrada.data.contenido as Documento | undefined,
  });
  return responder(r, (n) => ({ id: n.id }));
}

const esquemaDeGuardado = z.object({
  id,
  versionBase: z.int().min(1),
  titulo,
  contenido: documento,
});

export type RespuestaDeGuardado =
  | { ok: true; version: number }
  | { ok: false; conflicto: { version: number; titulo: string; contenido: Documento } }
  | { ok: false; conflicto?: undefined; mensaje: string };

export async function guardarContenidoAccion(datos: {
  id: string;
  versionBase: number;
  titulo: string;
  contenido: Documento;
}): Promise<RespuestaDeGuardado> {
  const entrada = esquemaDeGuardado.safeParse(datos);
  if (!entrada.success) {
    return { ok: false, mensaje: entrada.error.issues[0]?.message ?? datosInvalidos.mensaje };
  }
  const r = await notas.guardarContenido({
    ...entrada.data,
    contenido: entrada.data.contenido as Documento,
  });
  if (r.ok) {
    // Escribir no recarga la página; solo si cambia el título que se ve en el árbol y las listas
    if (r.valor.cambioElTitulo) actualizar();
    return { ok: true, version: r.valor.nota.version };
  }
  if (r.error.codigo === 'conflicto_de_version' && 'actual' in r.error) {
    const { version, titulo: t, contenido } = r.error.actual;
    return { ok: false, conflicto: { version, titulo: t, contenido } };
  }
  return { ok: false, mensaje: r.error.mensaje };
}

export async function moverNotaAccion(
  notaId: string,
  destinoId: string | null,
): Promise<Respuesta> {
  if (!id.safeParse(notaId).success || (destinoId && !id.safeParse(destinoId).success)) {
    return datosInvalidos;
  }
  return responder(await notas.moverNota(notaId, destinoId), () => null);
}

export async function cambiarOrdenAccion(
  notaId: string,
  direccion: 'arriba' | 'abajo',
): Promise<Respuesta> {
  if (!id.safeParse(notaId).success || !['arriba', 'abajo'].includes(direccion))
    return datosInvalidos;
  return responder(await notas.cambiarOrden(notaId, direccion), () => null);
}

export async function marcarFavoritaAccion(notaId: string, favorita: boolean): Promise<Respuesta> {
  if (!id.safeParse(notaId).success) return datosInvalidos;
  return responder(await notas.marcarFavorita(notaId, favorita === true), () => null);
}

export async function archivarAccion(notaId: string): Promise<Respuesta<{ cantidad: number }>> {
  if (!id.safeParse(notaId).success) return datosInvalidos;
  return responder(await notas.archivarNota(notaId), (v) => v);
}

export async function desarchivarAccion(
  notaId: string,
): Promise<Respuesta<{ cantidad: number; aLaRaiz: boolean }>> {
  if (!id.safeParse(notaId).success) return datosInvalidos;
  return responder(await notas.desarchivarNota(notaId), (v) => v);
}

export async function eliminarAccion(
  notaId: string,
): Promise<Respuesta<{ eliminacionId: string; cantidad: number }>> {
  if (!id.safeParse(notaId).success) return datosInvalidos;
  return responder(await notas.eliminarNota(notaId), (v) => v);
}

export async function deshacerEliminacionAccion(
  eliminacionId: string,
): Promise<Respuesta<{ cantidad: number; aLaRaiz: boolean }>> {
  if (!id.safeParse(eliminacionId).success) return datosInvalidos;
  return responder(await notas.deshacerEliminacion(eliminacionId), (v) => v);
}

export async function eliminarDefinitivamenteAccion(
  eliminacionId: string,
): Promise<Respuesta<{ cantidad: number }>> {
  if (!id.safeParse(eliminacionId).success) return datosInvalidos;
  return responder(await notas.eliminarDefinitivamente(eliminacionId), (v) => v);
}

/** Hasta cuántas notas se pueden seleccionar a la vez desde el inbox. */
const varias = z.array(id).min(1).max(500);

export async function moverVariasAccion(
  ids: string[],
  destinoId: string | null,
): Promise<Respuesta<{ cantidad: number }>> {
  if (!varias.safeParse(ids).success || (destinoId && !id.safeParse(destinoId).success)) {
    return datosInvalidos;
  }
  return responder(await notas.moverVarias(ids, destinoId), (v) => v);
}

export async function archivarVariasAccion(
  ids: string[],
): Promise<Respuesta<{ cantidad: number }>> {
  if (!varias.safeParse(ids).success) return datosInvalidos;
  return responder(await notas.archivarVarias(ids), (v) => v);
}

export async function desarchivarVariasAccion(ids: string[]): Promise<Respuesta> {
  if (!varias.safeParse(ids).success) return datosInvalidos;
  for (const n of ids) {
    const r = await notas.desarchivarNota(n);
    if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  }
  actualizar();
  return { ok: true, valor: null };
}

export async function eliminarVariasAccion(
  ids: string[],
): Promise<Respuesta<{ eliminaciones: string[]; cantidad: number }>> {
  if (!varias.safeParse(ids).success) return datosInvalidos;
  return responder(await notas.eliminarVarias(ids), (v) => v);
}

export async function deshacerEliminacionesAccion(eliminaciones: string[]): Promise<Respuesta> {
  if (!varias.safeParse(eliminaciones).success) return datosInvalidos;
  for (const e of eliminaciones) {
    const r = await notas.deshacerEliminacion(e);
    if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  }
  actualizar();
  return { ok: true, valor: null };
}

/** Deshace «Mover» de capturas: vuelven al inbox. */
export async function devolverAlInboxAccion(ids: string[]): Promise<Respuesta> {
  if (!varias.safeParse(ids).success) return datosInvalidos;
  for (const n of ids) {
    const r = await notas.devolverAlInbox(n);
    if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  }
  actualizar();
  return { ok: true, valor: null };
}
