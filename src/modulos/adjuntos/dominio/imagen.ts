import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeAdjuntos } from './errores';

/** Tamaño máximo de una imagen (NOTAS.md §9). */
export const LIMITE_DE_IMAGEN = 10 * 1024 * 1024;

/** Tipos aceptados y su extensión. SVG no: puede llevar código. */
export const TIPOS_DE_IMAGEN = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
} as const;

export type TipoDeImagen = keyof typeof TIPOS_DE_IMAGEN;

const empiezaCon = (bytes: Uint8Array, firma: readonly number[], desde = 0) =>
  bytes.length >= desde + firma.length && firma.every((b, i) => bytes[desde + i] === b);

const ascii = (texto: string) => [...texto].map((c) => c.charCodeAt(0));

/**
 * El tipo real según los primeros bytes del archivo, sin mirar su nombre ni lo que declara
 * el navegador. Un archivo con extensión falsa no pasa.
 */
export function tipoReal(bytes: Uint8Array): TipoDeImagen | null {
  if (empiezaCon(bytes, [0xff, 0xd8, 0xff])) return 'image/jpeg';
  if (empiezaCon(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return 'image/png';
  if (empiezaCon(bytes, ascii('GIF87a')) || empiezaCon(bytes, ascii('GIF89a'))) return 'image/gif';
  if (empiezaCon(bytes, ascii('RIFF')) && empiezaCon(bytes, ascii('WEBP'), 8)) return 'image/webp';
  return null;
}

/** Comprueba tamaño y tipo real. Devuelve el tipo que se guardará. */
export function validarImagen(bytes: Uint8Array): Resultado<TipoDeImagen, ErrorDeAdjuntos> {
  if (bytes.length === 0) return fallo(errorDeNegocio('archivo_vacio', 'El archivo está vacío.'));
  if (bytes.length > LIMITE_DE_IMAGEN) {
    return fallo(errorDeNegocio('archivo_demasiado_grande', 'La imagen pesa más de 10 MB.'));
  }
  const tipo = tipoReal(bytes);
  if (!tipo) {
    return fallo(
      errorDeNegocio('tipo_no_permitido', 'Solo se aceptan imágenes JPG, PNG, WebP o GIF.'),
    );
  }
  return exito(tipo);
}

/** Nombre original para mostrar: sin rutas, sin caracteres de control y de largo razonable. */
export function nombreOriginalSeguro(nombre: string): string {
  const base = nombre.split(/[\\/]/).pop() ?? '';
  const limpio = base
    .replace(/[\u0000-\u001f\u007f]/g, '')
    .trim()
    .slice(0, 200);
  return limpio || 'imagen';
}

export interface Adjunto {
  readonly id: string;
  /** Nota donde se subió; `null` si esa nota ya se borró para siempre. */
  readonly notaId: string | null;
  readonly nombreOriginal: string;
  readonly tipo: TipoDeImagen;
  readonly tamano: number;
  /** Nombre generado del archivo dentro del volumen: nunca el que mandó el navegador. */
  readonly ruta: string;
  readonly creadoEn: Date;
}

export const rutaDelArchivo = (id: string, tipo: TipoDeImagen) => `${id}.${TIPOS_DE_IMAGEN[tipo]}`;

/** Dirección con la que el editor muestra la imagen. */
export const direccionDelAdjunto = (id: string) => `/api/adjuntos/${id}`;

const UUID = '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}';
const DIRECCION = new RegExp(`^/api/adjuntos/(${UUID})$`, 'i');

/** El id del adjunto si la dirección es una de las nuestras. */
export function adjuntoDeLaDireccion(direccion: string): string | null {
  return DIRECCION.exec(direccion)?.[1]?.toLowerCase() ?? null;
}
