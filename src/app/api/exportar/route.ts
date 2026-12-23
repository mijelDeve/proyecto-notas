import { descargarExportacion } from '@/composicion/contenedor';

/** Descarga todas las notas en un zip de Markdown con sus imágenes. */
export async function GET() {
  const { nombre, flujo } = await descargarExportacion();
  return new Response(flujo, {
    headers: {
      'Content-Type': 'application/zip',
      'Content-Disposition': `attachment; filename="${nombre}.zip"`,
    },
  });
}
