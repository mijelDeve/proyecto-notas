/** API pública del módulo de notas. */
export type { Documento, Nodo } from './dominio/documento';
export { documentoDesdeTexto, textoPlano } from './dominio/documento';
export type { ErrorDeNotas } from './dominio/errores';
export type { Nota, Situacion } from './dominio/nota';
export { LIMITE_DE_CAPTURA, situacion, tituloVisible } from './dominio/nota';
export type { Respuesta } from './interfaz/acciones';
export {
  archivarAccion,
  desarchivarAccion,
  deshacerEliminacionAccion,
  eliminarAccion,
} from './interfaz/acciones';
export { ArbolLateral } from './interfaz/arbol-lateral';
export {
  ListaDeArchivo,
  ListaDePapelera,
  type FilaDeArchivo,
  type FilaDePapelera,
} from './interfaz/archivo-y-papelera';
export { BotonNuevaNota } from './interfaz/boton-nueva-nota';
export { ListaDeNotas } from './interfaz/lista-de-notas';
export { NotaAbierta, type DatosDeNotaAbierta } from './interfaz/nota-abierta';
export { paraLista, type NotaEnLista } from './interfaz/vista';
export { DIAS_EN_PAPELERA } from './aplicacion/eliminar-nota';
export {
  archivarVariasAccion,
  desarchivarVariasAccion,
  deshacerEliminacionesAccion,
  devolverAlInboxAccion,
  eliminarVariasAccion,
} from './interfaz/acciones';
export { MoverNota, type Destino, type LoQueSeMueve } from './interfaz/mover-nota';
export type { ResultadoDeBusqueda } from './aplicacion/buscar';
export type { Fragmento } from './dominio/busqueda';
export { Buscador } from './interfaz/buscador';
export { ResultadosDeBusqueda, type ResultadoEnVista } from './interfaz/resultados-de-busqueda';
export { MINIMO_PARA_BUSCAR } from './dominio/busqueda';
