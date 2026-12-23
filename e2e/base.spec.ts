import { expect, test } from '@playwright/test';

test('la página de inicio abre el inbox', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
});

for (const ancho of [320, 375, 768, 1440]) {
  test(`sin desplazamiento horizontal a ${ancho} px`, async ({ page }) => {
    await page.setViewportSize({ width: ancho, height: 800 });
    for (const ruta of [
      '/inbox',
      '/inbox/ordenar',
      '/notas',
      '/buscar?q=nota',
      '/archivo',
      '/papelera',
      '/ajustes',
    ]) {
      await page.goto(ruta);
      const extra = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect(extra, ruta).toBeLessThanOrEqual(0);
    }
  });
}
