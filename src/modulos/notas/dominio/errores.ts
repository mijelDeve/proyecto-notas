import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type CodigoDeErrorDeNotas =
  | 'captura_vacia'
  | 'captura_demasiado_larga'
  | 'nota_no_encontrada'
  | 'nota_no_disponible'
  | 'nada_que_restaurar';

export type ErrorDeNotas = ErrorDeNegocio<CodigoDeErrorDeNotas>;
