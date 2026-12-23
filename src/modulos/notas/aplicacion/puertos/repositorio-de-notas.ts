import type { Documento } from '../../dominio/documento';
import type { Nota } from '../../dominio/nota';

/** Lo necesario para listar una nota sin leer su contenido. */
export type ResumenDeNota = Pick<
  Nota,
  | 'id'
  | 'padreId'
  | 'enInbox'
  | 'titulo'
  | 'primeraLinea'
  | 'posicion'
  | 'favorita'
  | 'archivadaEn'
  | 'actualizadaEn'
>;

/** Lo que se eliminó junto: una fila en la papelera. */
export type GrupoEnPapelera = {
  readonly eliminacionId: string;
  readonly eliminadaEn: Date;
  /** La nota que encabeza el grupo (la que se eliminó; las demás estaban dentro). */
  readonly cabeza: ResumenDeNota;
  readonly cantidad: number;
};

export interface RepositorioDeNotas {
  buscar(id: string): Promise<Nota | null>;
  /** Inserta la nota si su id no existe. Si ya existía, la devuelve sin modificarla. */
  crearSiNoExiste(nota: Nota): Promise<{ nota: Nota; creada: boolean }>;
  /** Guarda título y contenido solo si la versión guardada sigue siendo `versionBase`. */
  guardarSiVersion(nota: Nota, versionBase: number): Promise<boolean>;
  /** Guarda la ubicación y las marcas (madre, inbox, posición, favorita, archivo, papelera). */
  actualizar(nota: Nota): Promise<void>;
  /** Guarda el estado de archivo y papelera de varias notas en una transacción. */
  actualizarEstados(notas: readonly Nota[]): Promise<void>;

  /** Notas del inbox que no están archivadas ni en la papelera, de la más nueva a la más antigua. */
  listarInbox(): Promise<Nota[]>;
  contarInbox(): Promise<number>;
  /** Todas las notas del árbol (sin inbox, archivo ni papelera), ordenadas por posición. */
  arbol(): Promise<ResumenDeNota[]>;
  /** Hijas en el árbol de una nota (o de la raíz), ordenadas por posición. */
  hijas(padreId: string | null): Promise<ResumenDeNota[]>;
  /** Posiciones de todas las hijas, incluidas las archivadas, para no repetir claves al volver. */
  posicionesDeHijas(padreId: string | null): Promise<(string | null)[]>;
  /** Madres de una nota, desde la raíz hasta la madre directa. */
  ancestros(id: string): Promise<ResumenDeNota[]>;
  /** Cuántas notas contiene, en todos los niveles, sin contar las que están en la papelera. */
  contarDescendientes(id: string): Promise<number>;
  /** La nota y todas sus descendientes, la nota primero. Vacío si no existe. */
  conDescendientes(id: string): Promise<Nota[]>;

  /**
   * Notas cuyo `textoBusqueda` contiene la consulta ya normalizada, sin las de la papelera,
   * de la actualizada más recientemente a la más antigua (índice `pg_trgm`, NOTAS.md §10).
   */
  buscarTexto(
    consulta: string,
    opciones: { readonly incluirArchivo: boolean; readonly limite: number },
  ): Promise<ResumenDeNota[]>;
  /** El contenido de varias notas, para armar los fragmentos de los resultados. */
  contenidos(ids: readonly string[]): Promise<Map<string, Documento>>;
  /** Todas las notas que no están en la papelera, con su contenido, para exportarlas. */
  noEliminadas(): Promise<Nota[]>;
  /** Direcciones de todas las imágenes que aparecen en alguna nota, también en la papelera. */
  direccionesDeImagenes(): Promise<string[]>;

  /** Notas archivadas que encabezan lo que se archivó junto, de la más reciente a la más antigua. */
  archivadas(): Promise<ResumenDeNota[]>;
  papelera(): Promise<GrupoEnPapelera[]>;
  eliminadasJuntas(eliminacionId: string): Promise<Nota[]>;
  borrarDefinitivamente(eliminacionId: string): Promise<number>;
  /** Borra para siempre lo que lleva en la papelera desde antes de `fecha`. */
  purgarEliminadasAntesDe(fecha: Date): Promise<number>;

  /**
   * Ejecuta `operacion` en una transacción que bloquea los cambios de lugar simultáneos
   * (NOTAS.md §7: comprobar ciclos sin carreras entre dos movimientos).
   */
  enTransaccion<T>(operacion: (repositorio: RepositorioDeNotas) => Promise<T>): Promise<T>;
}
