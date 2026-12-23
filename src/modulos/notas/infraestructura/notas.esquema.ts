import { sql } from 'drizzle-orm';
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core';
import type { Documento } from '../dominio/documento';

const fecha = (nombre: string) => timestamp(nombre, { withTimezone: true });

export const notas = pgTable(
  'notas',
  {
    id: uuid('id').primaryKey(),
    padreId: uuid('padre_id'),
    enInbox: boolean('en_inbox').notNull(),
    titulo: text('titulo').notNull().default(''),
    contenido: jsonb('contenido').$type<Documento>().notNull(),
    textoBusqueda: text('texto_busqueda').notNull(),
    primeraLinea: text('primera_linea'),
    posicion: text('posicion'),
    icono: text('icono'),
    favorita: boolean('favorita').notNull().default(false),
    version: integer('version').notNull().default(1),
    capturadaEn: fecha('capturada_en').notNull(),
    archivadaEn: fecha('archivada_en'),
    eliminadaEn: fecha('eliminada_en'),
    eliminacionId: uuid('eliminacion_id'),
    tareaExternaId: text('tarea_externa_id'),
    creadaEn: fecha('creada_en').notNull(),
    actualizadaEn: fecha('actualizada_en').notNull(),
  },
  (t) => [
    // Al borrar definitivamente una nota se borran las que contiene
    foreignKey({ columns: [t.padreId], foreignColumns: [t.id], name: 'notas_padre_fk' }).onDelete(
      'cascade',
    ),
    check('notas_inbox_sin_padre_check', sql`not ${t.enInbox} or ${t.padreId} is null`),
    check('notas_no_es_su_madre_check', sql`${t.padreId} is null or ${t.padreId} <> ${t.id}`),
    check('notas_version_check', sql`${t.version} >= 1`),
    index('notas_padre_idx').on(t.padreId, t.posicion),
    index('notas_eliminacion_idx').on(t.eliminacionId),
    index('notas_inbox_idx')
      .on(t.capturadaEn.desc())
      .where(sql`${t.enInbox} and ${t.archivadaEn} is null and ${t.eliminadaEn} is null`),
    // Búsqueda por coincidencias parciales (NOTAS.md §10)
    index('notas_texto_busqueda_trgm_idx').using('gin', t.textoBusqueda.op('gin_trgm_ops')),
  ],
);
