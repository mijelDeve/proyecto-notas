import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeAdjuntos } from '../dominio/errores';
import {
  direccionDelAdjunto,
  nombreOriginalSeguro,
  rutaDelArchivo,
  validarImagen,
  type Adjunto,
  type TipoDeImagen,
} from '../dominio/imagen';
import type { DependenciasDeAdjuntos } from './dependencias';

const notaNoEncontrada = () =>
  fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe o está en la papelera.'));

/**
 * Guarda una imagen de una nota. Primero el archivo y luego la fila: si la fila falla,
 * se borra el archivo; si algo queda suelto, la limpieza lo quita después.
 */
export async function subirImagen(
  deps: DependenciasDeAdjuntos,
  datos: { notaId: string; nombre: string; bytes: Uint8Array },
): Promise<Resultado<{ id: string; direccion: string }, ErrorDeAdjuntos>> {
  const tipo = validarImagen(datos.bytes);
  if (!tipo.ok) return tipo;
  if (!(await deps.notaDisponible(datos.notaId))) return notaNoEncontrada();

  const id = deps.nuevoId();
  const adjunto: Adjunto = {
    id,
    notaId: datos.notaId,
    nombreOriginal: nombreOriginalSeguro(datos.nombre),
    tipo: tipo.valor,
    tamano: datos.bytes.length,
    ruta: rutaDelArchivo(id, tipo.valor),
    creadoEn: deps.reloj.ahora(),
  };
  await deps.archivos.escribir(adjunto.ruta, datos.bytes);
  let guardado = false;
  try {
    guardado = await deps.adjuntos.guardar(adjunto);
  } finally {
    if (!guardado) await deps.archivos.borrar(adjunto.ruta);
  }
  return guardado ? exito({ id, direccion: direccionDelAdjunto(id) }) : notaNoEncontrada();
}

export interface ImagenGuardada {
  readonly tipo: TipoDeImagen;
  readonly nombreOriginal: string;
  readonly ruta: string;
  readonly bytes: Uint8Array;
}

export async function leerAdjunto(
  deps: DependenciasDeAdjuntos,
  id: string,
): Promise<Resultado<ImagenGuardada, ErrorDeAdjuntos>> {
  const adjunto = await deps.adjuntos.buscar(id);
  const bytes = adjunto && (await deps.archivos.leer(adjunto.ruta));
  if (!adjunto || !bytes) {
    return fallo(errorDeNegocio('adjunto_no_encontrado', 'La imagen ya no existe.'));
  }
  return exito({
    tipo: adjunto.tipo,
    nombreOriginal: adjunto.nombreOriginal,
    ruta: adjunto.ruta,
    bytes,
  });
}

/** Una imagen que ninguna nota usa se guarda una semana: puede volver con Deshacer o al pegarla. */
export const ESPERA_SIN_USO = 7 * 24 * 60 * 60 * 1000;
/** Un archivo sin fila puede estar subiéndose: solo se borra si lleva una hora así. */
export const ESPERA_ARCHIVO_SUELTO = 60 * 60 * 1000;

/**
 * Borra las imágenes que ninguna nota usa desde hace una semana (en ninguna nota, ni en la
 * papelera) y los archivos que quedaron sin fila por una subida que falló a medias.
 */
export async function limpiarAdjuntos(
  deps: DependenciasDeAdjuntos,
): Promise<{ adjuntos: number; archivos: number }> {
  const [enUso, filas, archivos] = await Promise.all([
    deps.enUso(),
    deps.adjuntos.todos(),
    deps.archivos.listar(),
  ]);
  const ahora = deps.reloj.ahora().getTime();
  const sobran = filas.filter(
    (f) => !enUso.has(f.id) && ahora - f.creadoEn.getTime() > ESPERA_SIN_USO,
  );
  if (sobran.length > 0) {
    await deps.adjuntos.borrar(sobran.map((f) => f.id));
    for (const f of sobran) await deps.archivos.borrar(f.ruta);
  }
  const conFila = new Set(filas.map((f) => f.ruta));
  const sueltos = archivos.filter(
    (a) => !conFila.has(a.ruta) && ahora - a.modificadoEn.getTime() > ESPERA_ARCHIVO_SUELTO,
  );
  for (const a of sueltos) await deps.archivos.borrar(a.ruta);
  return { adjuntos: sobran.length, archivos: sueltos.length };
}

/** Los datos de un adjunto, sin leer el archivo. */
export const buscarAdjunto = (deps: DependenciasDeAdjuntos, id: string) => deps.adjuntos.buscar(id);
