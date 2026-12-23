CREATE TABLE "adjuntos" (
	"id" uuid PRIMARY KEY NOT NULL,
	"nota_id" uuid,
	"nombre_original" text NOT NULL,
	"tipo" text NOT NULL,
	"tamano" integer NOT NULL,
	"ruta" text NOT NULL,
	"creado_en" timestamp with time zone NOT NULL,
	CONSTRAINT "adjuntos_ruta_unique" UNIQUE("ruta"),
	CONSTRAINT "adjuntos_tipo_check" CHECK ("adjuntos"."tipo" in ('image/jpeg', 'image/png', 'image/webp', 'image/gif')),
	CONSTRAINT "adjuntos_tamano_check" CHECK ("adjuntos"."tamano" > 0)
);
--> statement-breakpoint
CREATE INDEX "adjuntos_nota_idx" ON "adjuntos" USING btree ("nota_id");--> statement-breakpoint
-- Escrita a mano (ver adjuntos.esquema.ts). Impide subir a una nota que no existe; al borrarla
-- para siempre, la imagen queda sin nota de origen y la limpieza decide si alguien la usa.
ALTER TABLE "adjuntos" ADD CONSTRAINT "adjuntos_nota_fk" FOREIGN KEY ("nota_id") REFERENCES "notas"("id") ON DELETE set null;
