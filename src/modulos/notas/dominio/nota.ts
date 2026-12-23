import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { documentoDesdeTexto, textoPlano, type Documento } from './documento';
import type { ErrorDeNotas } from './errores';
import { normalizarParaBusqueda, primeraLinea } from './texto';

/** La única entidad del sistema (NOTAS.md §3). El inbox son las notas que aún no tienen lugar. */
export interface Nota {
  readonly id: string;
  /** Sin valor: está en la raíz del árbol o en el inbox. */
  readonly padreId: string | null;
  readonly enInbox: boolean;
  /** Puede estar vacío: se muestra la primera línea del contenido (ver `tituloVisible`). */
  readonly titulo: string;
  readonly contenido: Documento;
  /** Título y texto en minúsculas y sin tildes. Se calcula al guardar. */
  readonly textoBusqueda: string;
  /** Primera línea del texto, ya recortada. Se calcula al guardar para listar sin leer todo el contenido. */
  readonly primeraLinea: string | null;
  /** Orden entre hermanas (índice fraccionario). Las notas del inbox no tienen. */
  readonly posicion: string | null;
  readonly icono: string | null;
  readonly favorita: boolean;
  readonly version: number;
  /** Hora real de la captura, aunque se haya enviado después. */
  readonly capturadaEn: Date;
  readonly archivadaEn: Date | null;
  readonly eliminadaEn: Date | null;
  /** Agrupa lo que se eliminó junto, para restaurarlo junto. */
  readonly eliminacionId: string | null;
  readonly tareaExternaId: string | null;
  readonly creadaEn: Date;
  readonly actualizadaEn: Date;
}

export type Situacion = 'inbox' | 'arbol' | 'archivada' | 'papelera';

export function situacion(nota: Nota): Situacion {
  if (nota.eliminadaEn) return 'papelera';
  if (nota.archivadaEn) return 'archivada';
  return nota.enInbox ? 'inbox' : 'arbol';
}

/** Texto que se muestra como título; no se guarda (NOTAS.md §7). */
export function tituloVisible(nota: Pick<Nota, 'titulo' | 'primeraLinea'>): string {
  return primeraLinea(nota.titulo) ?? nota.primeraLinea ?? 'Sin título';
}

/** Lo que se calcula del texto al guardar: la búsqueda y la primera línea. */
export const derivados = (titulo: string, contenido: Documento) => {
  const texto = textoPlano(contenido);
  return {
    textoBusqueda: normalizarParaBusqueda(`${titulo}\n${texto}`),
    primeraLinea: primeraLinea(texto),
  };
};

/** Máximo de caracteres de una captura (también para la API de captura). */
export const LIMITE_DE_CAPTURA = 20_000;

export type DatosDeCaptura = {
  readonly id: string;
  readonly texto: string;
  /** Hora en que se escribió en el dispositivo. Sin valor: ahora. */
  readonly capturadaEn?: Date;
};

/** Una captura es una nota nueva en el inbox. Lo único obligatorio es escribir algo. */
export function capturar(datos: DatosDeCaptura, ahora: Date): Resultado<Nota, ErrorDeNotas> {
  const texto = datos.texto.replace(/\r\n?/g, '\n').replace(/^\n+|\s+$/g, '');
  if (texto.trim() === '') {
    return fallo(errorDeNegocio('captura_vacia', 'Escribe algo para capturarlo.', 'texto'));
  }
  if (texto.length > LIMITE_DE_CAPTURA) {
    return fallo(
      errorDeNegocio(
        'captura_demasiado_larga',
        `La captura no puede pasar de ${LIMITE_DE_CAPTURA.toLocaleString('es-PE')} caracteres.`,
        'texto',
      ),
    );
  }
  const contenido = documentoDesdeTexto(texto);
  // Una hora futura (reloj del dispositivo adelantado) se toma como ahora
  const capturadaEn =
    datos.capturadaEn && datos.capturadaEn.getTime() <= ahora.getTime() ? datos.capturadaEn : ahora;
  return exito({
    id: datos.id,
    padreId: null,
    enInbox: true,
    titulo: '',
    contenido,
    ...derivados('', contenido),
    posicion: null,
    icono: null,
    favorita: false,
    version: 1,
    capturadaEn,
    archivadaEn: null,
    eliminadaEn: null,
    eliminacionId: null,
    tareaExternaId: null,
    creadaEn: ahora,
    actualizadaEn: ahora,
  });
}

/**
 * Archiva una nota con sus descendientes (`grupo`, la nota primero). Las que ya estaban
 * archivadas o en la papelera conservan su estado: así, restaurar no trae lo que se guardó aparte.
 */
export function archivar(grupo: readonly Nota[], ahora: Date): Resultado<Nota[], ErrorDeNotas> {
  const [nota] = grupo;
  if (!nota) return fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
  if (situacion(nota) === 'archivada' || situacion(nota) === 'papelera') {
    return fallo(
      errorDeNegocio('nota_no_disponible', 'La nota ya está archivada o en la papelera.'),
    );
  }
  return exito(
    grupo
      .filter((n) => situacion(n) === 'inbox' || situacion(n) === 'arbol')
      .map((n) => ({ ...n, archivadaEn: ahora, actualizadaEn: ahora })),
  );
}

/** Saca del archivo lo que se archivó junto con la nota (misma hora de archivo). */
export function desarchivar(grupo: readonly Nota[], ahora: Date): Resultado<Nota[], ErrorDeNotas> {
  const [nota] = grupo;
  if (!nota?.archivadaEn || nota.eliminadaEn) {
    return fallo(errorDeNegocio('nada_que_restaurar', 'La nota no está en el archivo.'));
  }
  const hora = nota.archivadaEn.getTime();
  return exito(
    grupo
      .filter((n) => n.archivadaEn?.getTime() === hora && !n.eliminadaEn)
      .map((n) => ({ ...n, archivadaEn: null, actualizadaEn: ahora })),
  );
}

/** Envía la nota y sus descendientes a la papelera con un mismo `eliminacionId`. */
export function eliminar(
  grupo: readonly Nota[],
  ahora: Date,
  eliminacionId: string,
): Resultado<Nota[], ErrorDeNotas> {
  const [nota] = grupo;
  if (!nota) return fallo(errorDeNegocio('nota_no_encontrada', 'La nota ya no existe.'));
  if (nota.eliminadaEn) {
    return fallo(errorDeNegocio('nota_no_disponible', 'La nota ya está en la papelera.'));
  }
  return exito(
    grupo
      .filter((n) => !n.eliminadaEn)
      .map((n) => ({ ...n, eliminadaEn: ahora, eliminacionId, actualizadaEn: ahora })),
  );
}

/** Recupera todo lo que se eliminó junto, con su estructura. */
export function restaurarEliminacion(
  eliminadasJuntas: readonly Nota[],
  ahora: Date,
): Resultado<Nota[], ErrorDeNotas> {
  if (eliminadasJuntas.length === 0) {
    return fallo(errorDeNegocio('nada_que_restaurar', 'No hay nada que restaurar.'));
  }
  return exito(
    eliminadasJuntas.map((n) => ({
      ...n,
      eliminadaEn: null,
      eliminacionId: null,
      actualizadaEn: ahora,
    })),
  );
}
