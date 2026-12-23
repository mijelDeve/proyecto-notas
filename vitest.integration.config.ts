import path from 'node:path';
import { defineConfig } from 'vitest/config';

import { URL_DE_PRUEBAS } from './src/compartido/infraestructura/pruebas/url-de-pruebas';

export default defineConfig({
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, 'src'),
      'server-only': path.resolve(
        import.meta.dirname,
        'src/compartido/infraestructura/pruebas/vacio.ts',
      ),
    },
  },
  test: {
    include: ['src/**/*.integration.test.ts'],
    env: { DATABASE_URL: URL_DE_PRUEBAS, APP_TIMEZONE: 'America/Lima' },
    globalSetup: ['src/compartido/infraestructura/pruebas/preparar-bd.ts'],
    fileParallelism: false,
  },
});
