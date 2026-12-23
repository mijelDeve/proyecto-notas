import { and, asc, count, desc, eq, inArray, isNotNull, isNull, lt, or, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import type { BaseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import type {
  GrupoEnPapelera,
  RepositorioDeNotas,
  ResumenDeNota,
} from '../aplicacion/puertos/repositorio-de-notas';
import type { Documento } from '../dominio/documento';
import type { Nota } from '../dominio/nota';
import { notas } from './notas.esquema';

/** La conexión o una transacción abierta: ambas consultan igual. */
type Ejecutor = BaseDeDatos | Parameters<Parameters<BaseDeDatos['transaction']>[0]>[0];
type Fila = typeof notas.$inferSelect;

/** Las filas no salen de la infraestructura: se convierten en entidades del dominio. */
const aNota = (f: Fila): Nota => ({ ...f });

const columnasDeResumen = {
  id: notas.id,
  padreId: notas.padreId,
  enInbox: notas.enInbox,
  titulo: notas.titulo,
  primeraLinea: notas.primeraLinea,
  posicion: notas.posicion,
  favorita: notas.favorita,
  archivadaEn: notas.archivadaEn,
  actualizadaEn: notas.actualizadaEn,
};

const enInbox = and(eq(notas.enInbox, true), isNull(notas.archivadaEn), isNull(notas.eliminadaEn));
const enArbol = and(eq(notas.enInbox, false), isNull(notas.archivadaEn), isNull(notas.eliminadaEn));
const madre = alias(notas, 'madre');
/** Las claves de posición se comparan byte a byte, no con las reglas del idioma de la base. */
const porPosicion = sql`${notas.posicion} collate "C"`;

/** Bloqueo que serializa los cambios de lugar en el árbol (dura hasta el fin de la transacción). */
const BLOQUEO_DEL_ARBOL = sql`select pg_advisory_xact_lock(hashtext('notas:arbol'))`;

export class RepositorioDrizzleDeNotas implements RepositorioDeNotas {
  constructor(private readonly bd: Ejecutor) {}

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

  async guardarSiVersion(nota: Nota, versionBase: number) {
    const filas = await this.bd
      .update(notas)
      .set({
        titulo: nota.titulo,
        contenido: nota.contenido,
        textoBusqueda: nota.textoBusqueda,
        primeraLinea: nota.primeraLinea,
        version: nota.version,
        actualizadaEn: nota.actualizadaEn,
      })
      .where(and(eq(notas.id, nota.id), eq(notas.version, versionBase)))
      .returning({ id: notas.id });
    return filas.length === 1;
  }

  async actualizar(nota: Nota) {
    await this.bd
      .update(notas)
      .set({
        padreId: nota.padreId,
        enInbox: nota.enInbox,
        posicion: nota.posicion,
        favorita: nota.favorita,
        archivadaEn: nota.archivadaEn,
        eliminadaEn: nota.eliminadaEn,
        eliminacionId: nota.eliminacionId,
        actualizadaEn: nota.actualizadaEn,
      })
      .where(eq(notas.id, nota.id));
  }

  async actualizarEstados(lista: readonly Nota[]) {
    await this.bd.transaction(async (tx) => {
      const repositorio = new RepositorioDrizzleDeNotas(tx);
      for (const n of lista) await repositorio.actualizar(n);
    });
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

  async arbol(): Promise<ResumenDeNota[]> {
    return this.bd
      .select(columnasDeResumen)
      .from(notas)
      .where(enArbol)
      .orderBy(porPosicion, asc(notas.id));
  }

  async hijas(padreId: string | null): Promise<ResumenDeNota[]> {
    return this.bd
      .select(columnasDeResumen)
      .from(notas)
      .where(and(enArbol, padreId ? eq(notas.padreId, padreId) : isNull(notas.padreId)))
      .orderBy(porPosicion, asc(notas.id));
  }

  async posicionesDeHijas(padreId: string | null) {
    const filas = await this.bd
      .select({ posicion: notas.posicion })
      .from(notas)
      .where(
        and(eq(notas.enInbox, false), padreId ? eq(notas.padreId, padreId) : isNull(notas.padreId)),
      );
    return filas.map((f) => f.posicion);
  }

  async ancestros(id: string): Promise<ResumenDeNota[]> {
    const { rows } = await this.bd.execute<{ id: string; nivel: number }>(sql`
      with recursive cadena(id, padre_id, nivel) as (
        select id, padre_id, 0 from notas where id = ${id}
        union all
        select n.id, n.padre_id, c.nivel + 1 from notas n join cadena c on n.id = c.padre_id
        where c.nivel < 10000
      )
      select id, nivel from cadena where nivel > 0`);
    if (rows.length === 0) return [];
    const nivel = new Map(rows.map((r) => [r.id, Number(r.nivel)]));
    const filas = await this.bd
      .select(columnasDeResumen)
      .from(notas)
      .where(inArray(notas.id, [...nivel.keys()]));
    return filas.sort((a, b) => (nivel.get(b.id) ?? 0) - (nivel.get(a.id) ?? 0));
  }

  async contarDescendientes(id: string) {
    const { rows } = await this.bd.execute<{ total: number }>(sql`
      with recursive arbol(id, eliminada, nivel) as (
        select id, false, 0 from notas where id = ${id}
        union all
        select n.id, n.eliminada_en is not null, a.nivel + 1 from notas n join arbol a on n.padre_id = a.id
        where a.nivel < 10000
      )
      select count(*)::int as total from arbol where nivel > 0 and not eliminada`);
    return Number(rows[0]?.total ?? 0);
  }

  async conDescendientes(id: string) {
    const { rows } = await this.bd.execute<{ id: string; nivel: number }>(sql`
      with recursive arbol(id, nivel) as (
        select id, 0 from notas where id = ${id}
        union all
        select n.id, a.nivel + 1 from notas n join arbol a on n.padre_id = a.id
        where a.nivel < 10000
      )
      select id, nivel from arbol`);
    if (rows.length === 0) return [];
    const nivel = new Map(rows.map((r) => [r.id, Number(r.nivel)]));
    const filas = await this.bd
      .select()
      .from(notas)
      .where(inArray(notas.id, [...nivel.keys()]));
    return filas.map(aNota).sort((a, b) => (nivel.get(a.id) ?? 0) - (nivel.get(b.id) ?? 0));
  }

  async buscarTexto(
    consulta: string,
    opciones: { incluirArchivo: boolean; limite: number },
  ): Promise<ResumenDeNota[]> {
    // `textoBusqueda` ya está en minúsculas y sin tildes: LIKE basta y usa el índice trigram
    const patron = `%${consulta.replace(/[\\%_]/g, (c) => `\\${c}`)}%`;
    return this.bd
      .select(columnasDeResumen)
      .from(notas)
      .where(
        and(
          isNull(notas.eliminadaEn),
          opciones.incluirArchivo ? undefined : isNull(notas.archivadaEn),
          sql`${notas.textoBusqueda} like ${patron}`,
        ),
      )
      .orderBy(desc(notas.actualizadaEn))
      .limit(opciones.limite);
  }

  async contenidos(ids: readonly string[]) {
    if (ids.length === 0) return new Map<string, Documento>();
    const filas = await this.bd
      .select({ id: notas.id, contenido: notas.contenido })
      .from(notas)
      .where(inArray(notas.id, [...ids]));
    return new Map(filas.map((f) => [f.id, f.contenido]));
  }

  async noEliminadas() {
    const filas = await this.bd
      .select()
      .from(notas)
      .where(isNull(notas.eliminadaEn))
      .orderBy(porPosicion, asc(notas.capturadaEn));
    return filas.map(aNota);
  }

  async direccionesDeImagenes() {
    // Cada `src` de un nodo imagen, a cualquier profundidad del contenido
    const { rows } = await this.bd.execute<{ src: string }>(sql`
      select distinct imagen #>> '{}' as src
      from ${notas}, jsonb_path_query(${notas.contenido}, 'strict $.**?(@.type == "image").attrs.src') as imagen`);
    return rows.map((f) => f.src).filter((src) => typeof src === 'string');
  }

  async archivadas(): Promise<ResumenDeNota[]> {
    return this.bd
      .select(columnasDeResumen)
      .from(notas)
      .leftJoin(madre, eq(madre.id, notas.padreId))
      .where(
        and(
          isNotNull(notas.archivadaEn),
          isNull(notas.eliminadaEn),
          // Solo la nota que encabeza lo que se archivó junto
          or(
            isNull(madre.id),
            sql`${madre.archivadaEn} is distinct from ${notas.archivadaEn}`,
            isNotNull(madre.eliminadaEn),
          ),
        ),
      )
      .orderBy(desc(notas.archivadaEn));
  }

  async papelera(): Promise<GrupoEnPapelera[]> {
    const cantidad = sql<number>`(select count(*)::int from notas x where x.eliminacion_id = ${notas.eliminacionId})`;
    const filas = await this.bd
      .select({
        ...columnasDeResumen,
        eliminacionId: notas.eliminacionId,
        eliminadaEn: notas.eliminadaEn,
        cantidad,
      })
      .from(notas)
      .leftJoin(madre, eq(madre.id, notas.padreId))
      .where(
        and(
          isNotNull(notas.eliminacionId),
          or(isNull(madre.id), sql`${madre.eliminacionId} is distinct from ${notas.eliminacionId}`),
        ),
      )
      .orderBy(desc(notas.eliminadaEn));
    return filas.map(({ eliminacionId, eliminadaEn, cantidad: total, ...cabeza }) => ({
      eliminacionId: eliminacionId!,
      eliminadaEn: eliminadaEn!,
      cabeza,
      cantidad: Number(total),
    }));
  }

  async eliminadasJuntas(eliminacionId: string) {
    const filas = await this.bd.select().from(notas).where(eq(notas.eliminacionId, eliminacionId));
    return filas.map(aNota);
  }

  async borrarDefinitivamente(eliminacionId: string) {
    // Las notas que contiene se borran en cascada
    const filas = await this.bd
      .delete(notas)
      .where(eq(notas.eliminacionId, eliminacionId))
      .returning({ id: notas.id });
    return filas.length;
  }

  async purgarEliminadasAntesDe(fecha: Date) {
    const filas = await this.bd
      .delete(notas)
      .where(and(isNotNull(notas.eliminadaEn), lt(notas.eliminadaEn, fecha)))
      .returning({ id: notas.id });
    return filas.length;
  }

  async enTransaccion<T>(operacion: (repositorio: RepositorioDeNotas) => Promise<T>): Promise<T> {
    return this.bd.transaction(async (tx) => {
      await tx.execute(BLOQUEO_DEL_ARBOL);
      return operacion(new RepositorioDrizzleDeNotas(tx));
    });
  }
}
