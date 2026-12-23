'use server';

import { revalidatePath } from 'next/cache';
import { z } from 'zod';
import { notas } from '@/composicion/contenedor';
import { LIMITE_DE_CAPTURA, type Respuesta } from '@/modulos/notas';

const id = z.uuid();

const esquemaDeCaptura = z.object({
  id,
  // El dominio limita el texto; esto solo corta envíos absurdos antes de llegar a él
  texto: z.string().max(LIMITE_DE_CAPTURA * 2),
  capturadaEn: z.iso.datetime({ offset: true }),
});

export type DatosDeCaptura = z.input<typeof esquemaDeCaptura>;

const datosInvalidos = { ok: false, mensaje: 'Los datos no son válidos.' } as const;

/** Toda la interfaz depende del inbox: su número aparece en la navegación. */
const actualizar = () => revalidatePath('/', 'layout');

export async function capturarAccion(datos: DatosDeCaptura): Promise<Respuesta> {
  const entrada = esquemaDeCaptura.safeParse(datos);
  if (!entrada.success) return datosInvalidos;
  const r = await notas.capturar({
    id: entrada.data.id,
    texto: entrada.data.texto,
    capturadaEn: new Date(entrada.data.capturadaEn),
  });
  if (!r.ok) return { ok: false, mensaje: r.error.mensaje };
  actualizar();
  return { ok: true, valor: null };
}
