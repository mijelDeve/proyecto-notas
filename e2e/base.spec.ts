import { expect, test } from '@playwright/test';

test('la página de inicio abre el inbox', async ({ page }) => {
  await page.goto('/');
  await expect(page).toHaveURL(/\/inbox$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Inbox' })).toBeVisible();
});

test('no hay desplazamiento horizontal', async ({ page }) => {
  await page.goto('/inbox');
  const ancho = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
  expect(ancho).toBeLessThanOrEqual(0);
});
