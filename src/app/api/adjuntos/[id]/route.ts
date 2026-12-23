import { z } from 'zod';
import { adjuntos } from '@/composicion/contenedor';

/**
 * Sirve una imagen. El id nunca cambia de contenido: se puede guardar en caché para siempre.
 * Sin login (decisión del proyecto): la app solo se publica en 127.0.0.1 o en la VPN.
 */
export async function GET(_peticion: Request, { params }: { params: Promise<{ id: string }> }) {
  const id = z.uuid().safeParse((await params).id);
  if (!id.success) return new Response('No encontrada', { status: 404 });
  const r = await adjuntos.leerAdjunto(id.data);
  if (!r.ok) return new Response('No encontrada', { status: 404 });
  const { bytes, tipo, nombreOriginal } = r.valor;
  return new Response(new Blob([bytes as Uint8Array<ArrayBuffer>]), {
    headers: {
      'Content-Type': tipo,
      'Content-Length': String(bytes.length),
      'Content-Disposition': `inline; filename*=UTF-8''${encodeURIComponent(nombreOriginal)}`,
      'Cache-Control': 'private, max-age=31536000, immutable',
      // Aunque se abra sola, la imagen no puede ejecutar nada
      'Content-Security-Policy': "default-src 'none'; sandbox",
      'X-Content-Type-Options': 'nosniff',
    },
  });
}
