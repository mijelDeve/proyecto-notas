import { readFile } from 'node:fs/promises';
import { expect, test, type Page } from '@playwright/test';
import { strFromU8, unzipSync } from 'fflate';

const unico = (base: string) => `${base} ${Math.random().toString(36).slice(2, 8)}`;
const texto = (page: Page) => page.locator('.ProseMirror');
const estado = (page: Page) => page.getByText('Guardado', { exact: true });

/** PNG de 1×1 válido. */
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==',
  'base64',
);
const SUBIDA = { 'x-notas-subida': '1', 'content-type': 'application/octet-stream' };

async function crearNota(page: Page, nombre: string) {
  await page.goto('/notas');
  await page.getByRole('main').getByRole('button', { name: 'Nueva nota' }).click();
  await page.waitForURL(/\/notas\/[0-9a-f-]{36}$/);
  await page.getByRole('textbox', { name: 'Título' }).fill(nombre);
  await page.getByRole('textbox', { name: 'Título' }).press('Enter');
  await page.keyboard.type('Antes de la foto');
  await expect(estado(page)).toBeVisible();
  return page.url().split('/').pop()!;
}

/** Inserta una imagen con el menú `/` y el selector de archivos. */
async function insertarImagen(page: Page, nombre = 'plano-de-la-casa.png') {
  await texto(page).press('End');
  await page.keyboard.press('Enter');
  await page.keyboard.type('/imagen');
  await expect(page.getByRole('listbox', { name: 'Insertar' })).toContainText('Imagen');
  const selector = page.waitForEvent('filechooser');
  await page.keyboard.press('Enter');
  await (await selector).setFiles({ name: nombre, mimeType: 'image/png', buffer: PNG });
}

test('subir una imagen desde el menú / la guarda en la nota y se sirve', async ({ page }) => {
  await crearNota(page, unico('Casa'));
  await insertarImagen(page);
  const imagen = texto(page).getByRole('img', { name: 'plano-de-la-casa' });
  await expect(imagen).toBeVisible();
  await expect(estado(page)).toBeVisible();

  const src = await imagen.getAttribute('src');
  expect(src).toMatch(/^\/api\/adjuntos\/[0-9a-f-]{36}$/);
  const respuesta = await page.request.get(src!);
  expect(respuesta.status()).toBe(200);
  expect(respuesta.headers()['content-type']).toBe('image/png');
  expect(respuesta.headers()['x-content-type-options']).toBe('nosniff');
  expect(Buffer.from(await respuesta.body()).equals(PNG)).toBe(true);

  await page.reload();
  await expect(texto(page).getByRole('img', { name: 'plano-de-la-casa' })).toBeVisible();
});

test('soltar un archivo que no es imagen avisa y no inserta nada', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Arrastrar es de escritorio; en el celular se elige el archivo');
  await crearNota(page, unico('Soltar'));
  const datos = await page.evaluateHandle(() => {
    const dt = new DataTransfer();
    dt.items.add(
      new File(['<svg onload="alert(1)"></svg>'], 'dibujo.svg', { type: 'image/svg+xml' }),
    );
    return dt;
  });
  // ProseMirror ignora un drop sin coordenadas dentro del editor
  const caja = (await texto(page).boundingBox())!;
  await texto(page).dispatchEvent('drop', {
    dataTransfer: datos,
    clientX: caja.x + 20,
    clientY: caja.y + 10,
  });
  await expect(page.getByText('«dibujo.svg» no es JPG, PNG, WebP ni GIF.')).toBeVisible();
  await expect(texto(page).getByRole('img')).toHaveCount(0);
});

test('soltar una imagen en el texto la sube y la inserta', async ({ page, isMobile }) => {
  test.skip(isMobile, 'Arrastrar es de escritorio; en el celular se elige el archivo');
  await crearNota(page, unico('Soltar foto'));
  const datos = await page.evaluateHandle((base64) => {
    const bytes = Uint8Array.from(atob(base64), (ch) => ch.charCodeAt(0));
    const dt = new DataTransfer();
    dt.items.add(new File([bytes], 'recibo.png', { type: 'image/png' }));
    return dt;
  }, PNG.toString('base64'));
  const caja = (await texto(page).boundingBox())!;
  await texto(page).dispatchEvent('drop', {
    dataTransfer: datos,
    clientX: caja.x + 20,
    clientY: caja.y + 10,
  });
  await expect(texto(page).getByRole('img', { name: 'recibo' })).toBeVisible();
  await expect(estado(page)).toBeVisible();
  await page.reload();
  await expect(texto(page).getByRole('img', { name: 'recibo' })).toBeVisible();
});

test('seguridad: sin la cabecera, con extensión falsa o sin nota no se sube', async ({ page }) => {
  const notaId = await crearNota(page, unico('Seguridad'));
  const subir = (cabeceras: Record<string, string>, cuerpo: Buffer, nota = notaId) =>
    page.request.post(`/api/adjuntos?nota=${nota}`, { headers: cabeceras, data: cuerpo });

  // Un formulario de otro sitio no puede poner la cabecera
  expect((await subir({ 'content-type': 'application/octet-stream' }, PNG)).status()).toBe(403);
  // SVG o HTML con nombre .png: se mira el contenido, no la extensión
  const falso = await subir(
    { ...SUBIDA, 'x-nombre': 'foto.png' },
    Buffer.from('<html><script>alert(1)</script></html>'),
  );
  expect(falso.status()).toBe(415);
  expect((await subir(SUBIDA, PNG, '00000000-0000-4000-8000-000000000000')).status()).toBe(404);
  expect((await subir(SUBIDA, Buffer.alloc(10 * 1024 * 1024 + 1))).status()).toBe(413);
  expect(
    (await page.request.get('/api/adjuntos/00000000-0000-4000-8000-000000000000')).status(),
  ).toBe(404);
  expect((await page.request.get('/api/adjuntos/..%2F..%2Fetc%2Fpasswd')).status()).toBe(404);
});

test('exportar descarga un zip con Markdown por carpetas y las imágenes', async ({ page }) => {
  const nombre = unico('Exportable');
  await crearNota(page, nombre);
  await insertarImagen(page, 'foto.png');
  await expect(texto(page).getByRole('img', { name: 'foto' })).toBeVisible();
  await expect(estado(page)).toBeVisible();

  await page.goto('/ajustes');
  const descarga = page.waitForEvent('download');
  await page.getByRole('link', { name: 'Descargar zip' }).click();
  const archivo = await descarga;
  expect(archivo.suggestedFilename()).toMatch(/^notas-\d{4}-\d{2}-\d{2}\.zip$/);

  const zip = unzipSync(new Uint8Array(await readFile((await archivo.path())!)));
  const raiz = archivo.suggestedFilename().replace('.zip', '');
  const md = strFromU8(zip[`${raiz}/Notas/${nombre}.md`]!);
  expect(md).toMatch(
    new RegExp(
      `^# ${nombre}\\n\\nAntes de la foto\\n\\n!\\[foto\\]\\(\\.\\./imagenes/[0-9a-f-]{36}\\.png\\)\\n$`,
    ),
  );
  const imagen = md.match(/\(\.\.\/(imagenes\/[^)]+)\)/)![1]!;
  expect(Buffer.from(zip[`${raiz}/${imagen}`]!).equals(PNG)).toBe(true);
});
