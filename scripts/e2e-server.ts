/**
 * Servidor de los e2e: recrea una base vacía (nunca la de desarrollo), aplica las migraciones y
 * arranca el build de producción. Requiere `next build` antes.
 */
import { spawn } from 'node:child_process';
import { existsSync } from 'node:fs';
import { rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import path from 'node:path';
import { Client } from 'pg';
import { aplicarMigraciones } from '../src/compartido/infraestructura/migraciones';

const url = process.env.DATABASE_URL ?? '';
const puerto = process.env.PORT ?? '3601';

async function recrearBase() {
  const destino = new URL(url);
  const nombre = destino.pathname.slice(1);
  if (!nombre.endsWith('_e2e')) throw new Error('La base de datos de e2e debe terminar en _e2e.');
  destino.pathname = '/postgres';
  const admin = new Client({ connectionString: destino.toString() });
  await admin.connect();
  await admin.query(`drop database if exists "${nombre}" with (force)`);
  await admin.query(`create database "${nombre}"`);
  await admin.end();
}

async function main() {
  if (!existsSync(path.join('.next', 'BUILD_ID')))
    throw new Error('Ejecuta `pnpm build` antes de los e2e.');
  await recrearBase();
  // Las imágenes de una corrida anterior tampoco sirven
  const adjuntos = process.env.ADJUNTOS_DIR ?? '';
  if (!adjuntos.endsWith('-e2e'))
    throw new Error('La carpeta de adjuntos de e2e debe terminar en -e2e.');
  await rm(adjuntos, { recursive: true, force: true });
  await aplicarMigraciones(url, 'drizzle');
  const next = createRequire(import.meta.url).resolve('next/dist/bin/next');
  const servidor = spawn(process.execPath, [next, 'start', '-H', '127.0.0.1', '-p', puerto], {
    stdio: 'inherit',
    env: process.env,
  });
  const detener = () => servidor.kill();
  process.on('SIGINT', detener);
  process.on('SIGTERM', detener);
  servidor.on('exit', (codigo) => process.exit(codigo ?? 0));
}

main().catch((error: unknown) => {
  console.error(error);
  process.exit(1);
});
