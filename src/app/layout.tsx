import type { Metadata, Viewport } from 'next';
import { Figtree } from 'next/font/google';
import { Notificaciones } from '@/compartido/interfaz/notificaciones';
import { SCRIPT_DEL_TEMA } from '@/compartido/interfaz/tema';
import './globals.css';

const figtree = Figtree({
  subsets: ['latin', 'latin-ext'],
  variable: '--fuente-figtree',
  display: 'swap',
});

export const metadata: Metadata = {
  title: { default: 'Notas', template: '%s · Notas' },
  description: 'Captura lo que se te ocurre y encuéntralo después.',
  robots: { index: false, follow: false },
  appleWebApp: { capable: true, title: 'Notas', statusBarStyle: 'default' },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#faf9f6' },
    { media: '(prefers-color-scheme: dark)', color: '#141413' },
  ],
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es" className={figtree.variable} suppressHydrationWarning>
      <head>
        {/* Aplica el tema elegido antes de pintar, para que no parpadee */}
        <script dangerouslySetInnerHTML={{ __html: SCRIPT_DEL_TEMA }} />
      </head>
      <body className="min-h-dvh font-sans antialiased">
        {children}
        <Notificaciones />
      </body>
    </html>
  );
}
