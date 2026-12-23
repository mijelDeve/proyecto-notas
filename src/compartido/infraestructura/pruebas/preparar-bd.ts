/** Antes de las pruebas de integración: recrea el esquema de la base de pruebas y aplica las migraciones. */
import { Client } from 'pg';
import { aplicarMigraciones } from '../migraciones';
import { URL_DE_PRUEBAS } from './url-de-pruebas';

export default async function prepararBaseDePruebas() {
  const url = URL_DE_PRUEBAS;
  const nombre = new URL(url).pathname.slice(1);
  if (!nombre.endsWith('_test')) {
    throw new Error(
      `Las pruebas de integración solo corren contra una base *_test (recibida: ${nombre}).`,
    );
  }
  const cliente = new Client({ connectionString: url });
  await cliente.connect();
  await cliente.query(
    'drop schema if exists public cascade; drop schema if exists drizzle cascade; create schema public;',
  );
  await cliente.end();
  await aplicarMigraciones(url, 'drizzle');
}
