import { exito, type Resultado } from '@/compartido/dominio/resultado';
import type { ErrorDeNotas } from '../dominio/errores';
import { capturar as nuevaCaptura, type Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';

export type PeticionDeCaptura = {
  /** Lo genera el dispositivo; reenviar el mismo id no crea duplicados. Sin valor: uno nuevo. */
  readonly id?: string;
  readonly texto: string;
  readonly capturadaEn?: Date;
};

/**
 * Guarda una captura en el inbox. Repetir el mismo `id` devuelve la captura existente, sin
 * duplicarla ni modificarla (NOTAS.md §8).
 */
export async function capturar(
  deps: DependenciasDeNotas,
  peticion: PeticionDeCaptura,
): Promise<Resultado<{ nota: Nota; creada: boolean }, ErrorDeNotas>> {
  const id = peticion.id ?? deps.nuevoId();
  const existente = await deps.notas.buscar(id);
  if (existente) return exito({ nota: existente, creada: false });
  const nota = nuevaCaptura({ ...peticion, id }, deps.reloj.ahora());
  if (!nota.ok) return nota;
  return exito(await deps.notas.crearSiNoExiste(nota.valor));
}
