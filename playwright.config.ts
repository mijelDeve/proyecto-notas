import { defineConfig, devices } from '@playwright/test';

const PUERTO = 3601;

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: process.env.CI ? 1 : 0,
  reporter: [['list']],
  use: {
    baseURL: `http://127.0.0.1:${PUERTO}`,
    trace: 'retain-on-failure',
    locale: 'es-PE',
    timezoneId: 'America/Lima',
  },
  projects: [
    // Tamaño, densidad y agente de un iPhone 14 sobre Chromium
    { name: 'movil', use: { ...devices['iPhone 14'], browserName: 'chromium' } },
    {
      name: 'escritorio',
      use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } },
    },
  ],
  webServer: {
    command: 'pnpm exec tsx scripts/e2e-server.ts',
    url: `http://127.0.0.1:${PUERTO}/`,
    reuseExistingServer: false,
    timeout: 120_000,
    env: {
      PORT: String(PUERTO),
      DATABASE_URL:
        process.env.E2E_DATABASE_URL ?? 'postgresql://notas:notas@localhost:5502/notas_e2e',
      APP_TIMEZONE: 'America/Lima',
      TZ: 'America/Lima',
      // Imágenes de los e2e: nunca la carpeta de desarrollo
      ADJUNTOS_DIR: './.datos/adjuntos-e2e',
    },
  },
});
