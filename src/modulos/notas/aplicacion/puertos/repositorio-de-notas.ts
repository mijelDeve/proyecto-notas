import type { Nota } from '../../dominio/nota';

export interface RepositorioDeNotas {
  buscar(id: string): Promise<Nota | null>;
  /** Inserta la nota si su id no existe. Si ya existía, la devuelve sin modificarla. */
  crearSiNoExiste(nota: Nota): Promise<{ nota: Nota; creada: boolean }>;
  /** Notas del inbox que no están archivadas ni en la papelera, de la más nueva a la más antigua. */
  listarInbox(): Promise<Nota[]>;
  contarInbox(): Promise<number>;
  /** La nota y todas sus descendientes, la nota primero. Vacío si no existe. */
  conDescendientes(id: string): Promise<Nota[]>;
  eliminadasJuntas(eliminacionId: string): Promise<Nota[]>;
  /** Guarda el estado de archivo y papelera de varias notas en una transacción. */
  actualizarEstados(notas: readonly Nota[]): Promise<void>;
}
