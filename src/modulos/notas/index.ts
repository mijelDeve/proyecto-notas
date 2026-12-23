/** API pública del módulo de notas. */
export type { Documento, Nodo } from './dominio/documento';
export { documentoDesdeTexto, textoPlano } from './dominio/documento';
export type { ErrorDeNotas } from './dominio/errores';
export type { Nota, Situacion } from './dominio/nota';
export { LIMITE_DE_CAPTURA, situacion, tituloVisible } from './dominio/nota';
