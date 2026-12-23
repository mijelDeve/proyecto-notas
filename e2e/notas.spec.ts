import { expect, test, type Page } from '@playwright/test';

const unico = (base: string) => `${base} ${Math.random().toString(36).slice(2, 8)}`;
const titulo = (page: Page) => page.getByRole('textbox', { name: 'Título' });
const texto = (page: Page) => page.locator('.ProseMirror');
const estado = (page: Page) => page.getByText('Guardado', { exact: true });
const acciones = (page: Page) => page.getByRole('button', { name: 'Acciones de la nota' });

/** Crea una nota en la raíz con título y texto, y espera a que se guarde. */
async function crearNota(page: Page, nombre: string, cuerpo = 'Primer párrafo') {
  await page.goto('/notas');
  await page.getByRole('main').getByRole('button', { name: 'Nueva nota' }).click();
  await page.waitForURL(/\/notas\/[0-9a-f-]{36}$/);
  await expect(titulo(page)).toBeFocused();
  await titulo(page).fill(nombre);
  await titulo(page).press('Enter');
  await page.keyboard.type(cuerpo);
  await expect(estado(page)).toBeVisible();
  return page.url();
}

test('crear una nota: Enter en el título pasa al texto y todo se guarda solo', async ({ page }) => {
  const nombre = unico('Trabajo');
  await crearNota(page, nombre, 'Ideas para el trimestre');
  await page.reload();
  await expect(titulo(page)).toHaveValue(nombre);
  await expect(texto(page)).toHaveText('Ideas para el trimestre');
});

test('el menú / crea una nota dentro de la actual y muestra la ruta', async ({ page }) => {
  const madre = unico('Clientes');
  const urlMadre = await crearNota(page, madre);
  await texto(page).press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/nota');
  await expect(page.getByRole('listbox', { name: 'Insertar' })).toContainText('Nota');
  await page.keyboard.press('Enter');
  await page.waitForURL((u) => u.toString() !== urlMadre);
  const hija = unico('Acme');
  await titulo(page).fill(hija);
  await expect(estado(page)).toBeVisible();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText(madre);
  await page.goto(urlMadre);
  await expect(page.getByRole('list', { name: 'Notas que contiene' })).toContainText(hija);
});

test('atajos de Markdown y casillas', async ({ page }) => {
  await crearNota(page, unico('Formato'), 'x');
  await texto(page).press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('## Subtítulo');
  await page.keyboard.press('Enter');
  await page.keyboard.type('[] Comprar pan');
  await expect(texto(page).locator('h2')).toHaveText('Subtítulo');
  await expect(texto(page).locator('ul[data-type="taskList"] li > div')).toHaveText('Comprar pan');
});

test('un cambio en otro dispositivo no se sobrescribe: conservar ambas crea una copia', async ({
  page,
  context,
}) => {
  const nombre = unico('Plan');
  const url = await crearNota(page, nombre, 'Base');
  const otra = await context.newPage();
  await otra.goto(url);
  await texto(otra).press('End');
  await otra.keyboard.type(' desde el celular');
  await expect(estado(otra)).toBeVisible();
  await otra.close();

  await texto(page).press('End');
  await page.keyboard.type(' desde la PC');
  const dialogo = page.getByRole('dialog', { name: 'Esta nota cambió en otro dispositivo' });
  await expect(dialogo).toBeVisible();
  await expect(dialogo).toContainText('desde el celular');
  await dialogo.getByRole('button', { name: 'Conservar ambas' }).click();
  await expect(texto(page)).toHaveText('Base desde el celular');
  await page.goto('/notas');
  await expect(page.getByRole('main')).toContainText(`${nombre} (copia)`);
});

test('un texto sin enviar se recupera al volver a abrir la nota', async ({ page, context }) => {
  const url = await crearNota(page, unico('Sin red'), 'Antes');
  await context.setOffline(true);
  await texto(page).press('End');
  await page.keyboard.type(' y después');
  await expect(page.getByText('Sin conexión', { exact: true })).toBeVisible();
  await context.setOffline(false);
  // Al volver la conexión se envía
  await expect(estado(page)).toBeVisible();
  await page.goto(url);
  await expect(texto(page)).toHaveText('Antes y después');
});

test('mover con «Mover a…»: no ofrece la propia nota ni sus hijas', async ({ page }) => {
  const destino = unico('Destino');
  await crearNota(page, destino);
  const nombre = unico('Viajera');
  await crearNota(page, nombre);
  await acciones(page).click();
  await page.getByRole('menuitem', { name: 'Mover a…' }).click();
  const hoja = page.getByRole('dialog', { name: 'Mover a…' });
  await hoja.getByRole('searchbox').fill(nombre);
  await expect(hoja.locator('[data-destino]').filter({ hasText: nombre })).toHaveCount(0);
  await hoja.getByRole('searchbox').fill(destino);
  await hoja.locator('[data-destino]').filter({ hasText: destino }).click();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText(destino);
});

test('archivar con lo que contiene avisa cuántas son y se restaura con su estructura', async ({
  page,
}) => {
  const madre = unico('Proyecto');
  const urlMadre = await crearNota(page, madre);
  await page.getByRole('button', { name: 'Nueva nota dentro' }).last().click();
  await page.waitForURL((u) => u.toString() !== urlMadre);
  await titulo(page).fill(unico('Hija'));
  await expect(estado(page)).toBeVisible();
  await page.goto(urlMadre);
  await acciones(page).click();
  await page.getByRole('menuitem', { name: 'Archivar' }).click();
  const dialogo = page.getByRole('dialog');
  await expect(dialogo).toContainText('y la nota que contiene');
  await dialogo.getByRole('button', { name: 'Archivar' }).click();
  await page.waitForURL(/\/notas$/);
  await page.goto('/archivo');
  const fila = page.getByRole('listitem').filter({ hasText: madre });
  await fila.getByRole('button', { name: 'Restaurar' }).click();
  await expect(fila).toHaveCount(0);
  await page.goto(urlMadre);
  await expect(
    page.getByRole('list', { name: 'Notas que contiene' }).getByRole('link'),
  ).toHaveCount(1);
});

test('eliminar ofrece deshacer y la papelera restaura', async ({ page }) => {
  const nombre = unico('Borrable');
  await crearNota(page, nombre);
  await acciones(page).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page.waitForURL(/\/notas$/);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(page.getByRole('main')).toContainText(nombre);

  await page.getByRole('main').getByRole('link', { name: nombre }).click();
  await acciones(page).click();
  await page.getByRole('menuitem', { name: 'Eliminar' }).click();
  await page.waitForURL(/\/notas$/);
  await page.goto('/papelera');
  const fila = page.getByRole('listitem').filter({ hasText: nombre });
  await expect(fila).toContainText('se borra el');
  await fila.getByRole('button', { name: 'Restaurar' }).click();
  await expect(fila).toHaveCount(0);
});

test('una captura del inbox se abre como nota y se mueve al árbol', async ({ page }) => {
  const destino = unico('Lecturas');
  await crearNota(page, destino);
  await page.goto('/inbox');
  const idea = unico('Libro recomendado');
  await page.getByLabel('Capturar una idea').fill(idea);
  await page.getByRole('button', { name: 'Guardar en el inbox' }).click();
  await page.getByRole('link', { name: idea }).click();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText('Inbox');
  await acciones(page).click();
  await page.getByRole('menuitem', { name: 'Mover a…' }).click();
  const hoja = page.getByRole('dialog', { name: 'Mover a…' });
  await hoja.getByRole('searchbox').fill(destino);
  await hoja.locator('[data-destino]').filter({ hasText: destino }).click();
  await expect(page.getByRole('navigation', { name: 'Ruta' })).toContainText(destino);
  await page.goto('/inbox');
  // Sigue en el árbol lateral, pero ya no en la lista del inbox
  await expect(page.getByRole('region', { name: /por ordenar/ }).getByText(idea)).toHaveCount(0);
});

test.describe('escritorio', () => {
  test.skip(({ isMobile }) => isMobile, 'El árbol lateral es de escritorio');

  test('el árbol se recorre con el teclado', async ({ page }) => {
    const madre = unico('Raíz');
    const urlMadre = await crearNota(page, madre);
    await page.getByRole('button', { name: 'Nueva nota dentro' }).last().click();
    await page.waitForURL((u) => u.toString() !== urlMadre);
    const hija = unico('Rama');
    await titulo(page).fill(hija);
    await expect(estado(page)).toBeVisible();
    await page.reload();
    const arbol = page.getByRole('tree', { name: 'Notas' });
    await expect(arbol.getByRole('treeitem', { name: hija })).toHaveAttribute(
      'aria-current',
      'page',
    );
    const itemMadre = arbol.getByRole('treeitem', { name: madre });
    await itemMadre.focus();
    await page.keyboard.press('ArrowLeft');
    await expect(itemMadre).toHaveAttribute('aria-expanded', 'false');
    await page.keyboard.press('ArrowRight');
    await expect(itemMadre).toHaveAttribute('aria-expanded', 'true');
    await page.keyboard.press('ArrowRight');
    await expect(arbol.getByRole('treeitem', { name: hija })).toBeFocused();
    await page.keyboard.press('ArrowLeft');
    await expect(itemMadre).toBeFocused();
  });
});
