import 'server-only';
import { z } from 'zod';

const esquema = z.object({
  DATABASE_URL: z.url({
    protocol: /^postgres(ql)?$/,
    error: 'DATABASE_URL debe ser una URL de PostgreSQL.',
  }),
  APP_TIMEZONE: z
    .string()
    .default('America/Lima')
    .refine((zona) => {
      try {
        new Intl.DateTimeFormat('es', { timeZone: zona });
        return true;
      } catch {
        return false;
      }
    }, 'APP_TIMEZONE debe ser una zona IANA, como America/Lima.'),
  // Carpeta de las imágenes de las notas. En Docker es el volumen «adjuntos».
  ADJUNTOS_DIR: z.string().min(1).default('./.datos/adjuntos'),
});

export type Entorno = z.infer<typeof esquema>;

let cache: Entorno | undefined;

/** Variables de entorno validadas. Se leen al usarlas, no al compilar. */
export function entorno(): Entorno {
  if (!cache) {
    const resultado = esquema.safeParse(process.env);
    if (!resultado.success) {
      throw new Error(`Configuración inválida:\n${z.prettifyError(resultado.error)}`);
    }
    cache = resultado.data;
  }
  return cache;
}
