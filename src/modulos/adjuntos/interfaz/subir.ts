import { LIMITE_DE_IMAGEN, TIPOS_DE_IMAGEN } from '../dominio/imagen';

/**
 * Cabecera obligatoria al subir. Un formulario o un `fetch` de otro sitio no puede enviarla
 * sin el permiso CORS que esta aplicación no da: así nadie sube archivos desde fuera.
 */
export const CABECERA_DE_SUBIDA = 'x-notas-subida';

export type SubidaDeImagen = { ok: true; direccion: string } | { ok: false; mensaje: string };

/** Sube una imagen a una nota. Antes de enviarla revisa lo que puede; el servidor revisa todo. */
export async function subirImagen(notaId: string, archivo: File): Promise<SubidaDeImagen> {
  if (!(archivo.type in TIPOS_DE_IMAGEN)) {
    return { ok: false, mensaje: `«${archivo.name}» no es JPG, PNG, WebP ni GIF.` };
  }
  if (archivo.size > LIMITE_DE_IMAGEN) {
    return { ok: false, mensaje: `«${archivo.name}» pesa más de 10 MB.` };
  }
  let respuesta: Response;
  try {
    respuesta = await fetch(`/api/adjuntos?nota=${encodeURIComponent(notaId)}`, {
      method: 'POST',
      body: archivo,
      headers: {
        [CABECERA_DE_SUBIDA]: '1',
        'content-type': 'application/octet-stream',
        'x-nombre': encodeURIComponent(archivo.name),
      },
    });
  } catch {
    return { ok: false, mensaje: 'Sin conexión: la imagen no se subió.' };
  }
  const cuerpo = (await respuesta.json().catch(() => null)) as {
    direccion?: string;
    mensaje?: string;
  } | null;
  if (respuesta.ok && cuerpo?.direccion) return { ok: true, direccion: cuerpo.direccion };
  return { ok: false, mensaje: cuerpo?.mensaje ?? 'No se pudo subir la imagen.' };
}
