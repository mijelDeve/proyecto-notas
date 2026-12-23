import { expect, test, type Page } from '@playwright/test';

const unico = (base: string) => `${base} ${Math.random().toString(36).slice(2, 8)}`;

async function capturar(page: Page, texto: string) {
  await page.goto('/inbox');
  const guardar = page.getByRole('button', { name: 'Guardar en el inbox' });
  await expect(guardar).toBeEnabled();
  await page.getByLabel('Capturar una idea').fill(texto);
  await guardar.click();
  await expect(page.getByRole('region', { name: /por ordenar/ }).getByText(texto)).toBeVisible();
}

async function crearNota(page: Page, titulo: string) {
  await page.goto('/notas');
  await page.getByRole('main').getByRole('button', { name: 'Nueva nota' }).click();
  await page.waitForURL(/\/notas\/[0-9a-f-]{36}$/);
  await page.getByRole('textbox', { name: 'Título' }).fill(titulo);
  await expect(page.getByText('Guardado', { exact: true })).toBeVisible();
}

const captura = (page: Page) => page.getByRole('article', { name: 'Captura por ordenar' });

/** Las pruebas comparten base: se ordena hasta llegar a la captura buscada, omitiendo las otras. */
async function llegarA(page: Page, texto: string) {
  await expect(page.locator('[data-listo="true"]')).toBeVisible();
  for (let i = 0; i < 100; i++) {
    if ((await captura(page).textContent())?.includes(texto)) return;
    await page.getByRole('button', { name: 'Omitir' }).click();
  }
  throw new Error(`No apareció «${texto}»`);
}

test('ordenar: archivar con la tecla A y deshacer con Z', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Las teclas son de escritorio; en el celular se usan los botones');
  const texto = unico('Para archivar');
  await capturar(page, texto);
  await page.getByRole('link', { name: 'Ordenar' }).click();
  await expect(page.getByRole('status').filter({ hasText: /Queda/ })).toBeVisible();
  await llegarA(page, texto);
  await page.keyboard.press('a');
  await expect(page.getByText('Archivada', { exact: true })).toBeVisible();
  await page.keyboard.press('z');
  await expect(page.getByText('Archivada', { exact: true })).toBeHidden();
  await llegarA(page, texto);
  await expect(captura(page)).toContainText(texto);
});

test('ordenar: mover con el selector y la captura sale del inbox', async ({ page }) => {
  const destino = unico('Lecturas');
  await crearNota(page, destino);
  const texto = unico('Libro de Carla');
  await capturar(page, texto);
  await page.goto('/inbox/ordenar');
  await llegarA(page, texto);
  await page.getByRole('button', { name: 'Mover' }).click();
  const hoja = page.getByRole('dialog', { name: 'Mover a…' });
  await hoja.getByRole('searchbox').fill(destino);
  await hoja.locator('[data-destino]').filter({ hasText: destino }).click();
  await expect(page.getByText(`Movida a «${destino}»`)).toBeVisible();
  await page.goto('/inbox');
  await expect(page.getByRole('region', { name: /por ordenar/ }).getByText(texto)).toHaveCount(0);
});

test('ordenar: eliminar con el botón y omitir no cambia nada', async ({ page }) => {
  const borrar = unico('Para borrar');
  await capturar(page, borrar);
  await page.goto('/inbox/ordenar');
  await llegarA(page, borrar);
  await page.getByRole('button', { name: 'Omitir' }).click();
  await page.getByRole('button', { name: 'Deshacer' }).first().click();
  await llegarA(page, borrar);
  await page.getByRole('button', { name: 'Eliminar' }).click();
  await expect(page.getByText('En la papelera', { exact: true })).toBeVisible();
  await page.goto('/papelera');
  await expect(page.getByRole('main')).toContainText(borrar);
});

test('seleccionar varias desde la lista y archivarlas juntas', async ({ page }) => {
  const a = unico('Varias A');
  const b = unico('Varias B');
  await capturar(page, a);
  await capturar(page, b);
  await page.getByRole('button', { name: 'Seleccionar' }).click();
  await page.getByText(a).click();
  await page.getByText(b).click();
  await expect(page.getByRole('status').filter({ hasText: '2 seleccionadas' })).toBeVisible();
  await page
    .getByRole('toolbar', { name: 'Acciones para las seleccionadas' })
    .getByRole('button', { name: 'Archivar' })
    .click();
  const lista = page.getByRole('region', { name: /por ordenar/ });
  await expect(lista.getByText(a)).toHaveCount(0);
  await expect(lista.getByText(b)).toHaveCount(0);
  await page.getByRole('button', { name: 'Deshacer' }).click();
  await expect(lista.getByText(a)).toBeVisible();
  await expect(lista.getByText(b)).toBeVisible();
});

test('buscar sin tildes ni mayúsculas, con fragmento marcado; el archivo con filtro', async ({
  page,
}) => {
  const marca = Math.random().toString(36).slice(2, 8);
  await capturar(page, `Reunión con Lucía ${marca}`);
  await page.goto('/buscar');
  await page.getByRole('searchbox', { name: 'Buscar' }).fill(`REUNION con lucia ${marca}`);
  const resultados = page.getByRole('list', { name: 'Resultados' });
  await expect(resultados.getByRole('link')).toHaveCount(1);
  await expect(resultados).toContainText('Inbox');
  await expect(page).toHaveURL(/\/buscar\?q=/);

  // Archivada: solo aparece con el filtro
  await page.goto('/inbox');
  await page
    .getByRole('listitem')
    .filter({ hasText: marca })
    .getByRole('button', { name: 'Acciones de la captura' })
    .click();
  await page.getByRole('menuitem', { name: 'Archivar' }).click();
  await expect(page.getByText('Archivada', { exact: true })).toBeVisible();
  await page.goto(`/buscar?q=${marca}`);
  await expect(page.getByText(`Nada coincide con «${marca}»`)).toBeVisible();
  await page.getByLabel('Incluir el archivo').check();
  await expect(page.getByRole('list', { name: 'Resultados' })).toContainText('Archivo');
});

test('Ctrl + K abre la búsqueda y la flecha abajo llega a los resultados', async ({
  page,
  isMobile,
}) => {
  test.skip(isMobile, 'Atajo de escritorio');
  const titulo = unico('Presupuesto anual');
  await crearNota(page, titulo);
  await page.keyboard.press('Control+k');
  await expect(page).toHaveURL(/\/buscar$/);
  const campo = page.getByRole('searchbox', { name: 'Buscar' });
  await expect(campo).toBeFocused();
  await campo.fill(titulo);
  const enlace = page.getByRole('list', { name: 'Resultados' }).getByRole('link').first();
  await expect(enlace).toContainText(titulo);
  await campo.press('ArrowDown');
  await expect(enlace).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('textbox', { name: 'Título' })).toHaveValue(titulo);
});
