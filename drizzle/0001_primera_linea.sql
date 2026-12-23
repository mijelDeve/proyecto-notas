DROP INDEX "notas_padre_idx";--> statement-breakpoint
ALTER TABLE "notas" ADD COLUMN "primera_linea" text;--> statement-breakpoint
CREATE INDEX "notas_padre_idx" ON "notas" USING btree ("padre_id","posicion");--> statement-breakpoint
-- Notas ya guardadas (capturas): la primera línea es el primer texto del contenido, recortado
UPDATE "notas" SET "primera_linea" = left(btrim(jsonb_path_query_first("contenido", 'strict $.**.text') #>> '{}'), 120) WHERE "primera_linea" IS NULL;
--> statement-breakpoint
-- Las claves de posición (índice fraccionario) se ordenan byte a byte
ALTER TABLE "notas" ALTER COLUMN "posicion" TYPE text COLLATE "C";
