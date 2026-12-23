'use client';

import { usePathname } from 'next/navigation';
import { useEffect, useState } from 'react';
import { toast } from 'sonner';
import { Hoja } from '@/compartido/interfaz/hoja';
import { CampoDeCaptura } from './campo-de-captura';
import { useReintentosDeCapturas } from './cola-de-capturas';
import { ABRIR_CAPTURA, ENFOCAR_CAPTURA } from './eventos';

/** `Ctrl/Cmd + Shift + Espacio`: no lo usan los navegadores ni el editor. */
const esAtajo = (e: KeyboardEvent) =>
  (e.ctrlKey || e.metaKey) && e.shiftKey && (e.code === 'Space' || e.key === ' ');

/**
 * Captura desde cualquier pantalla (NOTAS.md §8). En el inbox enfoca su propio campo; en las
 * demás abre un panel. También mantiene la cola de capturas sin enviar.
 */
export function CapturaGlobal() {
  const ruta = usePathname();
  const [abierta, setAbierta] = useState(false);
  useReintentosDeCapturas();

  useEffect(() => {
    const abrir = () => {
      if (ruta === '/inbox') window.dispatchEvent(new Event(ENFOCAR_CAPTURA));
      else setAbierta(true);
    };
    const alPulsar = (e: KeyboardEvent) => {
      if (!esAtajo(e)) return;
      e.preventDefault();
      abrir();
    };
    window.addEventListener(ABRIR_CAPTURA, abrir);
    window.addEventListener('keydown', alPulsar);
    return () => {
      window.removeEventListener(ABRIR_CAPTURA, abrir);
      window.removeEventListener('keydown', alPulsar);
    };
  }, [ruta]);

  return (
    <Hoja
      abierta={abierta}
      alCambiar={setAbierta}
      titulo="Capturar"
      descripcion="Va al inbox; la ordenas después."
    >
      {abierta && (
        <CampoDeCaptura
          variante="hoja"
          alGuardar={() => {
            setAbierta(false);
            toast('Guardada en el inbox');
          }}
        />
      )}
    </Hoja>
  );
}
