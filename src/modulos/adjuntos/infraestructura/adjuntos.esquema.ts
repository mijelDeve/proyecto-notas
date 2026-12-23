import { sql } from 'drizzle-orm';
import { check, index, integer, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core';
import { listaSql } from '@/compartido/infraestructura/esquema';
import { TIPOS_DE_IMAGEN, type TipoDeImagen } from '../dominio/imagen';

/**
 * Imágenes de las notas (NOTAS.md §6). El archivo vive en el volumen; aquí, sus datos.
 *
 * `nota_id` es la nota donde se subió. Tiene una clave foránea hacia `notas(id)` escrita a mano
 * en la migración 0002, porque este esquema no importa la tabla de otro módulo (NOTAS.md §5).
 * Al borrar esa nota queda en `null`: la imagen puede estar copiada en otra nota, así que
 * solo se borra cuando ninguna la usa (ver `limpiarAdjuntos`).
 */
export const adjuntos = pgTable(
  'adjuntos',
  {
    id: uuid('id').primaryKey(),
    notaId: uuid('nota_id'),
    nombreOriginal: text('nombre_original').notNull(),
    tipo: text('tipo').$type<TipoDeImagen>().notNull(),
    tamano: integer('tamano').notNull(),
    ruta: text('ruta').notNull().unique(),
    creadoEn: timestamp('creado_en', { withTimezone: true }).notNull(),
  },
  (t) => [
    index('adjuntos_nota_idx').on(t.notaId),
    check('adjuntos_tipo_check', sql`${t.tipo} in (${listaSql(Object.keys(TIPOS_DE_IMAGEN))})`),
    check('adjuntos_tamano_check', sql`${t.tamano} > 0`),
  ],
);
