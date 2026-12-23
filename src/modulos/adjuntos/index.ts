/** API pública del módulo de adjuntos (imágenes de las notas). */
export type { CodigoDeErrorDeAdjuntos, ErrorDeAdjuntos } from './dominio/errores';
export {
  LIMITE_DE_IMAGEN,
  TIPOS_DE_IMAGEN,
  adjuntoDeLaDireccion,
  direccionDelAdjunto,
  type TipoDeImagen,
} from './dominio/imagen';
export { CABECERA_DE_SUBIDA, subirImagen, type SubidaDeImagen } from './interfaz/subir';
