import type { Reloj } from '@/compartido/dominio/reloj';
import type { RepositorioDeNotas } from './puertos/repositorio-de-notas';

export interface DependenciasDeNotas {
  readonly notas: RepositorioDeNotas;
  readonly reloj: Reloj;
  readonly nuevoId: () => string;
}
