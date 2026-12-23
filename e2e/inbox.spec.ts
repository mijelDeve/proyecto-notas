import { expect, test, type Page } from '@playwright/test';

const campo = (page: Page) => page.getByLabel('Capturar una idea');
const guardar = (page: Page) => page.getByRole('button', { name: 'Guardar en el inbox' });
const lista = (page: Page) => page.getByRole('region', { name: /por ordenar/ });

/** Espera a que la página esté lista: antes, el botón de guardar está desactivado. */
async function abrirInbox(page: Page) {
  await page.goto('/inbox');
  await expect(guardar(page)).toBeEnabled();
}

async function capturar(page: Page, texto: string) {
  await campo(page).fill(texto);
  await guardar(page).click();
  await expect(campo(page)).toHaveValue('');
}

const unico = (base: string) => `${base} ${Math.random().toString(36).slice(2, 8)}`;

test('capturar deja el campo listo para la siguiente idea y la muestra en el inbox', async ({
  page,
}) => {
  await abrirInbox(page);
  const texto = unico('Llamar al dentista');
  await capturar(page, texto);
  await expect(campo(page)).toBeFocused();
  await expect(lista(page).getByText(texto)).toBeVisible();
  await expect(lista(page).getByText(texto)).toHaveCount(1);
  await page.reload();
  await expect(lista(page).getByText(texto)).toHaveCount(1);
});

test('Ctrl + Enter guarda', async ({ page }) => {
  await abrirInbox(page);
  const texto = unico('Con atajo');
  await campo(page).fill(texto);
  await campo(page).press('Control+Enter');
  await expect(lista(page).getByText(texto)).toBeVisible();
});

test('en PC, Enter guarda y Shift + Enter hace otra línea; en el celular, Enter es otra línea', async ({
  page,
  isMobile,
}) => {
  await abrirInbox(page);
  const texto = unico('Primera línea');
  await campo(page).fill(texto);
  await campo(page).press('Shift+Enter');
  await campo(page).pressSequentially('segunda');
  await expect(campo(page)).toHaveValue(`${texto}\nsegunda`);
  await campo(page).press('Enter');
  if (isMobile) {
    await expect(campo(page)).toHaveValue(`${texto}\nsegunda\n`);
    await guardar(page).click();
  }
  await expect(campo(page)).toHaveValue('');
  await expect(lista(page).getByText(texto)).toBeVisible();
});

test('el borrador se conserva si se cierra la app a mitad de una idea', async ({ page }) => {
  await abrirInbox(page);
  await campo(page).fill('Una idea a medio');
  await page.reload();
  await expect(campo(page)).toHaveValue('Una idea a medio');
  await campo(page).fill('');
});

test('sin conexión, la captura queda en el dispositivo y se envía al volver, una sola vez', async ({
  page,
  context,
}) => {
  await abrirInbox(page);
  const texto = unico('Comprar pilas');
  await context.setOffline(true);
  await expect(page.getByText('Sin conexión. Lo que captures se enviará al volver.')).toBeVisible();
  await capturar(page, texto);
  const fila = lista(page).getByRole('listitem').filter({ hasText: texto });
  await expect(fila.getByText('Por enviar')).toBeVisible();

  await context.setOffline(false);
  await expect(fila.getByRole('button', { name: 'Acciones de la captura' })).toBeVisible();
  await expect(fila.getByText('Por enviar')).toHaveCount(0);
  await page.reload();
  await expect(lista(page).getByText(texto)).toHaveCount(1);
});

test('una captura pendiente se envía al reabrir la app', async ({ page, context }) => {
  await abrirInbox(page);
  const texto = unico('Pendiente al cerrar');
  await context.setOffline(true);
  await capturar(page, texto);
  await page.close();

  await context.setOffline(false);
  const otra = await context.newPage();
  await abrirInbox(otra);
  const fila = lista(otra).getByRole('listitem').filter({ hasText: texto });
  await expect(fila.getByRole('button', { name: 'Acciones de la captura' })).toBeVisible();
});

test('archivar y eliminar se pueden deshacer', async ({ page }) => {
  await abrirInbox(page);
  const texto = unico('Para archivar');
  await capturar(page, texto);
  const fila = () => lista(page).getByRole('listitem').filter({ hasText: texto });

  await fila().getByRole('button', { name: 'Acciones de la captura' }).click();
  await page.getByRole('menuitem', { name: 'Archivar' }).click();
  await expect(fila()).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(fila()).toHaveCount(1);

  await fila().getByRole('button', { name: 'Acciones de la captura' }).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await expect(fila()).toHaveCount(0);
  await expect(page.getByText('Enviada a la papelera')).toBeVisible();
  await page.getByRole('button', { name: 'Deshacer' }).last().click();
  await expect(fila()).toHaveCount(1);
});

test('la captura funciona solo con teclado', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Teclado físico: escritorio');
  await abrirInbox(page);
  const texto = unico('Solo teclado');
  await campo(page).focus();
  await page.keyboard.type(texto);
  await page.keyboard.press('Tab');
  await expect(guardar(page)).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(lista(page).getByText(texto)).toBeVisible();

  const fila = lista(page).getByRole('listitem').filter({ hasText: texto });
  await fila.getByRole('button', { name: 'Acciones de la captura' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('menuitem', { name: 'Archivar' })).toBeFocused();
  await page.keyboard.press('Escape');
  await expect(fila.getByRole('button', { name: 'Acciones de la captura' })).toBeFocused();
});

test('el atajo abre la captura desde otra pantalla', async ({ page, isMobile }) => {
  await page.goto('/ajustes');
  if (isMobile) await page.getByRole('button', { name: 'Capturar' }).click();
  else {
    await expect(page.getByRole('radio', { name: 'Claro' })).toBeAttached();
    await page.keyboard.press('Control+Shift+Space');
  }
  const dialogo = page.getByRole('dialog', { name: 'Capturar' });
  await expect(dialogo).toBeVisible();
  const texto = unico('Desde ajustes');
  await dialogo.getByLabel('Capturar una idea').fill(texto);
  await dialogo.getByRole('button', { name: 'Guardar en el inbox' }).click();
  await expect(dialogo).toBeHidden();
  await expect(page.getByText('Guardada en el inbox')).toBeVisible();
  await page.goto('/inbox');
  await expect(lista(page).getByText(texto)).toBeVisible();
});

test('el tema elegido en Ajustes se aplica y se recuerda', async ({ page }) => {
  await page.goto('/ajustes');
  await page.getByText('Oscuro', { exact: true }).click();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
  await page.reload();
  await expect(page.locator('html')).toHaveAttribute('data-tema', 'oscuro');
  await page.getByText('Como el sistema').click();
  await expect(page.locator('html')).not.toHaveAttribute('data-tema', /.+/);
});
