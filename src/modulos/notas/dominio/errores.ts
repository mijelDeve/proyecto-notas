import type { ErrorDeNegocio } from '@/compartido/dominio/error-de-validacion';

export type CodigoDeErrorDeNotas =
  | 'captura_vacia'
  | 'captura_demasiado_larga'
  | 'titulo_demasiado_largo'
  | 'nota_no_encontrada'
  | 'nota_no_disponible'
  | 'destino_no_valido'
  | 'movimiento_ciclico'
  | 'no_se_puede_mover_ahi'
  | 'nada_que_restaurar';

export type ErrorDeNotas = ErrorDeNegocio<CodigoDeErrorDeNotas>;
