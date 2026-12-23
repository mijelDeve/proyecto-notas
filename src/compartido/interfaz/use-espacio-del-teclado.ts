'use client';

import { useEffect, useState } from 'react';

/**
 * Alto visible y espacio que ocupa el teclado virtual, a partir de `visualViewport`.
 * En iOS el teclado no reduce el viewport de layout: sin esto, un panel fijo abajo queda tapado.
 * En Android (`interactive-widget=resizes-content`) el inset es 0 y el alto ya viene reducido.
 */
export function useEspacioDelTeclado(activo: boolean) {
  const [state, setState] = useState<{ inset: number; height: number | null }>({
    inset: 0,
    height: null,
  });

  useEffect(() => {
    const viewport = window.visualViewport;
    if (!activo || !viewport) return;
    const update = () =>
      setState({
        inset: Math.max(0, Math.round(window.innerHeight - viewport.height - viewport.offsetTop)),
        height: Math.round(viewport.height),
      });
    update();
    viewport.addEventListener('resize', update);
    viewport.addEventListener('scroll', update);
    return () => {
      viewport.removeEventListener('resize', update);
      viewport.removeEventListener('scroll', update);
    };
  }, [activo]);

  return state;
}
