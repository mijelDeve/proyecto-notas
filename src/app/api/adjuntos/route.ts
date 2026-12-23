import { z } from 'zod';
import { adjuntos } from '@/composicion/contenedor';
import {
  CABECERA_DE_SUBIDA,
  LIMITE_DE_IMAGEN,
  type CodigoDeErrorDeAdjuntos,
} from '@/modulos/adjuntos';

const ESTADOS: Record<CodigoDeErrorDeAdjuntos, number> = {
  archivo_vacio: 400,
  archivo_demasiado_grande: 413,
  tipo_no_permitido: 415,
  nota_no_encontrada: 404,
  adjunto_no_encontrado: 404,
};

const error = (status: number, mensaje: string) => Response.json({ mensaje }, { status });

/** Lee el cuerpo sin pasar del límite: corta apenas lo supera, sin cargar el resto. */
async function leerHasta(peticion: Request, limite: number): Promise<Uint8Array | null> {
  if (Number(peticion.headers.get('content-length') ?? 0) > limite) return null;
  const lector = peticion.body?.getReader();
  if (!lector) return new Uint8Array();
  const partes: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await lector.read();
    if (done) break;
    total += value.length;
    if (total > limite) {
      await lector.cancel();
      return null;
    }
    partes.push(value);
  }
  const todo = new Uint8Array(total);
  let desde = 0;
  for (const p of partes) {
    todo.set(p, desde);
    desde += p.length;
  }
  return todo;
}

/** Sube una imagen a una nota (NOTAS.md §9). */
export async function POST(peticion: Request) {
  if (peticion.headers.get(CABECERA_DE_SUBIDA) !== '1') return error(403, 'Subida no permitida.');
  const notaId = z.uuid().safeParse(new URL(peticion.url).searchParams.get('nota'));
  if (!notaId.success) return error(400, 'Falta la nota.');

  // Un byte de más basta para saber que se pasó del límite
  const bytes = await leerHasta(peticion, LIMITE_DE_IMAGEN + 1);
  if (!bytes) return error(413, 'La imagen pesa más de 10 MB.');
  let nombre = 'imagen';
  try {
    nombre = decodeURIComponent(peticion.headers.get('x-nombre') ?? 'imagen');
  } catch {
    // Nombre mal codificado: se usa el genérico
  }

  const r = await adjuntos.subirImagen({ notaId: notaId.data, nombre, bytes });
  if (!r.ok) return error(ESTADOS[r.error.codigo], r.error.mensaje);
  return Response.json(r.valor, { status: 201 });
}
