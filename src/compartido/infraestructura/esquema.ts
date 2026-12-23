import { sql } from 'drizzle-orm';
import { timestamp } from 'drizzle-orm/pg-core';

/** `'a', 'b', 'c'` para las restricciones CHECK de valores permitidos. */
export const listaSql = (valores: readonly string[]) =>
  sql.raw(valores.map((v) => `'${v}'`).join(', '));

/** Columnas comunes a todas las entidades. */
export const marcasDeTiempo = () => ({
  creadoEn: timestamp('creado_en', { withTimezone: true }).notNull(),
  actualizadoEn: timestamp('actualizado_en', { withTimezone: true }).notNull(),
  archivadoEn: timestamp('archivado_en', { withTimezone: true }),
});
