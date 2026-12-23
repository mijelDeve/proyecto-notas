import { eq, inArray } from 'drizzle-orm';
import { DatabaseError } from 'pg';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { RepositorioDeAdjuntos } from '../aplicacion/puertos/repositorio-de-adjuntos';
import type { Adjunto } from '../dominio/imagen';
import { adjuntos } from './adjuntos.esquema';

/** Violación de clave foránea: la nota ya no existe. */
const FK_VIOLADA = '23503';

const esFkViolada = (error: unknown): boolean =>
  (error instanceof DatabaseError && error.code === FK_VIOLADA) ||
  (error instanceof Error && esFkViolada(error.cause));

export class RepositorioDrizzleDeAdjuntos implements RepositorioDeAdjuntos {
  constructor(private readonly bd: BaseDeDatos) {}

  async guardar(adjunto: Adjunto) {
    try {
      await this.bd.insert(adjuntos).values(adjunto);
      return true;
    } catch (error) {
      if (esFkViolada(error)) return false;
      throw error;
    }
  }

  async buscar(id: string) {
    const [fila] = await this.bd.select().from(adjuntos).where(eq(adjuntos.id, id));
    return fila ?? null;
  }

  async todos() {
    return this.bd
      .select({ id: adjuntos.id, ruta: adjuntos.ruta, creadoEn: adjuntos.creadoEn })
      .from(adjuntos);
  }

  async borrar(ids: readonly string[]) {
    if (ids.length > 0) await this.bd.delete(adjuntos).where(inArray(adjuntos.id, [...ids]));
  }
}
