import type { MetadataRoute } from 'next';

/** Instalable cuando se sirve con HTTPS. El atajo «Capturar» abre el inbox con el campo listo. */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Notas',
    short_name: 'Notas',
    description: 'Captura lo que se te ocurre y encuéntralo después.',
    lang: 'es',
    start_url: '/inbox',
    display: 'standalone',
    background_color: '#faf9f6',
    theme_color: '#faf9f6',
    icons: [
      { src: '/icono-192.png', sizes: '192x192', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png' },
      { src: '/icono-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [{ name: 'Capturar', url: '/inbox?capturar=1' }],
  };
}
