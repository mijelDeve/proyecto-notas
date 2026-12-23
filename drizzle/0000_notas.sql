-- pg_trgm: índice de búsqueda por coincidencias parciales (NOTAS.md §10). Es una extensión de confianza:
-- el dueño de la base puede crearla sin superusuario.
CREATE EXTENSION IF NOT EXISTS pg_trgm;--> statement-breakpoint
CREATE TABLE "notas" (
	"id" uuid PRIMARY KEY NOT NULL,
	"padre_id" uuid,
	"en_inbox" boolean NOT NULL,
	"titulo" text DEFAULT '' NOT NULL,
	"contenido" jsonb NOT NULL,
	"texto_busqueda" text NOT NULL,
	"posicion" text,
	"icono" text,
	"favorita" boolean DEFAULT false NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"capturada_en" timestamp with time zone NOT NULL,
	"archivada_en" timestamp with time zone,
	"eliminada_en" timestamp with time zone,
	"eliminacion_id" uuid,
	"tarea_externa_id" text,
	"creada_en" timestamp with time zone NOT NULL,
	"actualizada_en" timestamp with time zone NOT NULL,
	CONSTRAINT "notas_inbox_sin_padre_check" CHECK (not "notas"."en_inbox" or "notas"."padre_id" is null),
	CONSTRAINT "notas_no_es_su_madre_check" CHECK ("notas"."padre_id" is null or "notas"."padre_id" <> "notas"."id"),
	CONSTRAINT "notas_version_check" CHECK ("notas"."version" >= 1)
);
--> statement-breakpoint
ALTER TABLE "notas" ADD CONSTRAINT "notas_padre_fk" FOREIGN KEY ("padre_id") REFERENCES "public"."notas"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "notas_padre_idx" ON "notas" USING btree ("padre_id");--> statement-breakpoint
CREATE INDEX "notas_eliminacion_idx" ON "notas" USING btree ("eliminacion_id");--> statement-breakpoint
CREATE INDEX "notas_inbox_idx" ON "notas" USING btree ("capturada_en" DESC NULLS LAST) WHERE "notas"."en_inbox" and "notas"."archivada_en" is null and "notas"."eliminada_en" is null;--> statement-breakpoint
CREATE INDEX "notas_texto_busqueda_trgm_idx" ON "notas" USING gin ("texto_busqueda" gin_trgm_ops);