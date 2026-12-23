/** Aplica las migraciones pendientes de `drizzle/` sobre DATABASE_URL. */
import 'dotenv/config';
import { aplicarMigraciones } from '../src/compartido/infraestructura/migraciones';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL (copia .env.example a .env).');
  process.exit(1);
}

aplicarMigraciones(url, 'drizzle')
  .then((aplicadas) =>
    console.log(aplicadas ? 'Migraciones aplicadas.' : 'Todavía no hay migraciones.'),
  )
  .catch((error: unknown) => {
    console.error('No se pudieron aplicar las migraciones:', error);
    process.exitCode = 1;
  });
