import { and, count, desc, eq, isNull, sql } from 'drizzle-orm';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type { RepositorioDeNotas } from '../aplicacion/puertos/repositorio-de-notas';
import type { Nota } from '../dominio/nota';
import { notas } from './notas.esquema';

type Fila = typeof notas.$inferSelect;

/** Las filas no salen de la infraestructura: se convierten en entidades del dominio. */
const aNota = (f: Fila): Nota => ({ ...f });

const enInbox = and(eq(notas.enInbox, true), isNull(notas.archivadaEn), isNull(notas.eliminadaEn));

export class RepositorioDrizzleDeNotas implements RepositorioDeNotas {
  constructor(private readonly bd: BaseDeDatos) {}

  async buscar(id: string) {
    const [fila] = await this.bd.select().from(notas).where(eq(notas.id, id));
    return fila ? aNota(fila) : null;
  }

  async crearSiNoExiste(nota: Nota) {
    // Dos envíos simultáneos del mismo id: uno inserta y el otro recibe la existente
    const [creada] = await this.bd.insert(notas).values(nota).onConflictDoNothing().returning();
    if (creada) return { nota: aNota(creada), creada: true };
    const existente = await this.buscar(nota.id);
    if (!existente) throw new Error(`No se pudo crear ni leer la nota ${nota.id}`);
    return { nota: existente, creada: false };
  }

  async listarInbox() {
    const filas = await this.bd
      .select()
      .from(notas)
      .where(enInbox)
      .orderBy(desc(notas.capturadaEn), desc(notas.creadaEn));
    return filas.map(aNota);
  }

  async contarInbox() {
    const [fila] = await this.bd.select({ total: count() }).from(notas).where(enInbox);
    return fila?.total ?? 0;
  }

  async conDescendientes(id: string) {
    const { rows } = await this.bd.execute<{ id: string; nivel: number }>(sql`
      with recursive arbol(id, nivel) as (
        select id, 0 from notas where id = ${id}
        union all
        select n.id, a.nivel + 1 from notas n join arbol a on n.padre_id = a.id
      )
      select id, nivel from arbol`);
    if (rows.length === 0) return [];
    const nivel = new Map(rows.map((r) => [r.id, r.nivel]));
    const filas = await this.bd
      .select()
      .from(notas)
      .where(sql`${notas.id} in ${[...nivel.keys()]}`);
    return filas.map(aNota).sort((a, b) => (nivel.get(a.id) ?? 0) - (nivel.get(b.id) ?? 0));
  }

  async eliminadasJuntas(eliminacionId: string) {
    const filas = await this.bd.select().from(notas).where(eq(notas.eliminacionId, eliminacionId));
    return filas.map(aNota);
  }

  async actualizarEstados(lista: readonly Nota[]) {
    await this.bd.transaction(async (tx) => {
      for (const n of lista) {
        await tx
          .update(notas)
          .set({
            archivadaEn: n.archivadaEn,
            eliminadaEn: n.eliminadaEn,
            eliminacionId: n.eliminacionId,
            actualizadaEn: n.actualizadaEn,
          })
          .where(eq(notas.id, n.id));
      }
    });
  }
}
