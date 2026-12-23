import type { Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

export const listarInbox = (deps: DependenciasDeNotas): Promise<Nota[]> => deps.notas.listarInbox();

export const contarInbox = (deps: DependenciasDeNotas): Promise<number> => deps.notas.contarInbox();
