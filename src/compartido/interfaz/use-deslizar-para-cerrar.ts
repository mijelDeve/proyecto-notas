'use client';

import { useRef, type PointerEvent, type RefObject } from 'react';

/** Distancia (fracción del alto del panel) a partir de la cual soltar lo cierra. */
const DISTANCE_THRESHOLD = 0.25;
/** Velocidad (px/ms) a partir de la cual un gesto rápido lo cierra, aunque sea corto. */
const VELOCITY_THRESHOLD = 0.11;
const MOBILE_QUERY = '(max-width: 1023px)';

type Drag = { pointerId: number; startY: number; startTime: number; delta: number };

/**
 * Móvil: cerrar un panel inferior deslizándolo hacia abajo desde su cabecera.
 * Un movimiento rápido basta (no hace falta pasar un umbral de distancia). Hacia arriba
 * ofrece resistencia en vez de un tope seco. El transform se escribe directamente en el
 * elemento para no rerenderizar React en cada movimiento.
 */
export function useDeslizarParaCerrar(
  targetRef: RefObject<HTMLElement | null>,
  onDismiss: () => void,
) {
  const drag = useRef<Drag | null>(null);

  function onPointerDown(event: PointerEvent<HTMLElement>) {
    if (drag.current) return; // ignora un segundo dedo
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (!window.matchMedia(MOBILE_QUERY).matches) return;
    // El botón de cerrar y otros controles de la cabecera siguen funcionando con un toque
    if ((event.target as HTMLElement).closest('button, a, input, select, textarea')) return;
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = {
      pointerId: event.pointerId,
      startY: event.clientY,
      startTime: performance.now(),
      delta: 0,
    };
  }

  function onPointerMove(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    const el = targetRef.current;
    if (!current || !el || event.pointerId !== current.pointerId) return;
    const raw = event.clientY - current.startY;
    // Hacia arriba: cuanto más se arrastra, menos se mueve
    const delta = raw >= 0 ? raw : -Math.sqrt(-raw) * 2;
    current.delta = delta;
    el.style.transition = 'none';
    el.style.transform = `translateY(${delta}px)`;
  }

  function onPointerEnd(event: PointerEvent<HTMLElement>) {
    const current = drag.current;
    const el = targetRef.current;
    if (!current || event.pointerId !== current.pointerId) return;
    drag.current = null;
    if (!el) return;

    const elapsed = Math.max(1, performance.now() - current.startTime);
    const velocity = current.delta / elapsed;
    const dismiss =
      event.type === 'pointerup' &&
      current.delta > 0 &&
      (current.delta >= el.offsetHeight * DISTANCE_THRESHOLD ||
        (velocity > VELOCITY_THRESHOLD && current.delta > 8));

    if (!dismiss) {
      // Vuelve a su sitio, rápido: es el sistema respondiendo
      el.style.transition = 'transform 200ms var(--ease-salida)';
      el.style.transform = '';
      return;
    }

    // Termina el recorrido desde donde está el dedo y cierra sin repetir la animación de salida
    el.style.transition = 'transform 200ms var(--ease-panel)';
    el.style.transform = 'translateY(100%)';
    let done = false;
    const finish = () => {
      if (done) return;
      done = true;
      el.style.animation = 'none';
      onDismiss();
    };
    el.addEventListener('transitionend', finish, { once: true });
    window.setTimeout(finish, 250);
  }

  return {
    onPointerDown,
    onPointerMove,
    onPointerUp: onPointerEnd,
    onPointerCancel: onPointerEnd,
  };
}
