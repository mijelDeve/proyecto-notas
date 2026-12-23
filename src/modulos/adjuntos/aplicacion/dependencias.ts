import type { Reloj } from '@/compartido/dominio/reloj';
import type { AlmacenDeArchivos } from './puertos/almacen-de-archivos';
import type { RepositorioDeAdjuntos } from './puertos/repositorio-de-adjuntos';

export interface DependenciasDeAdjuntos {
  readonly adjuntos: RepositorioDeAdjuntos;
  readonly archivos: AlmacenDeArchivos;
  /** Si la nota existe y no está en la papelera. La responde el módulo de notas. */
  readonly notaDisponible: (notaId: string) => Promise<boolean>;
  /**
   * Ids de los adjuntos que aparecen en alguna nota, en cualquier estado (también en la
   * papelera). La responde el módulo de notas.
   */
  readonly enUso: () => Promise<ReadonlySet<string>>;
  readonly reloj: Reloj;
  readonly nuevoId: () => string;
}
