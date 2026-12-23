import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type CodigoDeErrorDeAdjuntos =
  | 'archivo_vacio'
  | 'archivo_demasiado_grande'
  | 'tipo_no_permitido'
  | 'nota_no_encontrada'
  | 'adjunto_no_encontrado';

export type ErrorDeAdjuntos = ErrorDeNegocio<CodigoDeErrorDeAdjuntos>;
