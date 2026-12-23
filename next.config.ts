import type { NextConfig } from 'next';

const isDev = process.env.NODE_ENV !== 'production';

const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''}`,
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "font-src 'self' data:",
  "connect-src 'self'",
  "manifest-src 'self'",
  "frame-ancestors 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "object-src 'none'",
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=()' },
  { key: 'X-Robots-Tag', value: 'noindex, nofollow' },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // La imagen de Docker usa el servidor autónomo (ver Dockerfile); en local se sigue usando `next start`
  output: process.env.NEXT_OUTPUT === 'standalone' ? 'standalone' : undefined,
  // La especificación vive en NOTAS.md: que `next dev` no genere AGENTS.md
  agentRules: false,
  experimental: { agentUpgrade: false },
  serverExternalPackages: ['pg'],
  // `pnpm dev:lan`: permite abrir el servidor de desarrollo desde el móvil por la IP de la red local
  allowedDevOrigins: ['192.168.*.*', '10.*.*.*', '172.*.*.*', '*.local', '**.ts.net'],
  async headers() {
    return [
      { source: '/:path*', headers: securityHeaders },
      // Las imágenes definen su propia caché (ver api/adjuntos/[id]/route.ts)
      {
        source: '/api/:ruta((?!adjuntos/).*)',
        headers: [{ key: 'Cache-Control', value: 'no-store' }],
      },
    ];
  },
};

export default nextConfig;
