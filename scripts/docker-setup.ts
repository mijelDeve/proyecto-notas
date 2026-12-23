/** Al arrancar el contenedor: aplica las migraciones pendientes. Se empaqueta en `dist/setup.cjs`. */
import { aplicarMigraciones } from '../src/compartido/infraestructura/migraciones';

const url = process.env.DATABASE_URL;
if (!url) {
  console.error('Falta DATABASE_URL.');
  process.exit(1);
}

aplicarMigraciones(url, process.env.MIGRATIONS_DIR ?? 'drizzle')
  .then((aplicadas) =>
    console.log(aplicadas ? 'Migraciones aplicadas.' : 'Todavía no hay migraciones.'),
  )
  .catch((error: unknown) => {
    console.error('No se pudieron aplicar las migraciones:', error);
    process.exit(1);
  });
