'use client';

import { Toaster } from 'sonner';

/** Avisos breves, arriba para no tapar la captura ni la navegación inferior. */
export function Notificaciones() {
  return (
    <Toaster
      position="top-center"
      toastOptions={{
        style: {
          background: 'var(--superficie)',
          color: 'var(--texto)',
          border: '1px solid var(--borde)',
          boxShadow: 'var(--sombra-flotante)',
          fontFamily: 'inherit',
          fontSize: '15px',
        },
        actionButtonStyle: {
          background: 'var(--acento)',
          color: 'var(--acento-texto)',
          minHeight: '32px',
          fontWeight: 600,
        },
      }}
    />
  );
}
