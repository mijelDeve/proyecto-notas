'use client';

import { usePathname, useRouter } from 'next/navigation';
import { useEffect } from 'react';

/** `Ctrl/Cmd + K` abre la búsqueda desde cualquier pantalla (NOTAS.md §10). Sin animación. */
export function AtajoDeBusqueda() {
  const router = useRouter();
  const ruta = usePathname();
  useEffect(() => {
    function alPulsar(e: KeyboardEvent) {
      if (e.key.toLowerCase() !== 'k' || !(e.ctrlKey || e.metaKey) || e.shiftKey || e.altKey) {
        return;
      }
      e.preventDefault();
      const campo = document.querySelector<HTMLInputElement>('[data-buscador]');
      if (campo) {
        campo.focus();
        campo.select();
      } else {
        router.push('/buscar');
      }
    }
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  }, [router, ruta]);
  return null;
}
