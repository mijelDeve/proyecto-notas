import 'dotenv/config';
import Module from 'node:module';
import path from 'node:path';
import { defineConfig } from 'drizzle-kit';

// drizzle-kit carga los esquemas en Node, fuera de Next.js. Un esquema importa el index.ts de
// otro módulo, que también exporta su interfaz; ahí `server-only` lanzaría un error. Igual que
// en las pruebas de integración, se sustituye por un módulo vacío.
const vacio = path.resolve('src/compartido/infraestructura/pruebas/vacio.ts');
const conResolver = Module as unknown as {
  _resolveFilename: (pedido: string, ...resto: unknown[]) => string;
};
const resolver = conResolver._resolveFilename;
conResolver._resolveFilename = (pedido, ...resto) =>
  pedido === 'server-only' ? vacio : resolver(pedido, ...resto);

export default defineConfig({
  dialect: 'postgresql',
  // Cada módulo declara sus tablas en su infraestructura
  schema: './src/modulos/*/infraestructura/**/*.esquema.ts',
  out: './drizzle',
  dbCredentials: { url: process.env.DATABASE_URL ?? '' },
  strict: true,
});
