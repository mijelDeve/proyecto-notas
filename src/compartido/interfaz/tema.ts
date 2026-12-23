'use client';

import { useSyncExternalStore } from 'react';

export type Tema = 'sistema' | 'claro' | 'oscuro';

const CLAVE = 'notas:tema';
const EVENTO = 'notas:tema';

/**
 * Se ejecuta antes de pintar (en el <head>) para que no parpadee el tema equivocado.
 * Es un texto porque va dentro de una etiqueta <script>.
 */
export const SCRIPT_DEL_TEMA = `try{var t=localStorage.getItem('${CLAVE}');if(t==='claro'||t==='oscuro')document.documentElement.dataset.tema=t}catch(e){}`;

function leer(): Tema {
  try {
    const t = localStorage.getItem(CLAVE);
    return t === 'claro' || t === 'oscuro' ? t : 'sistema';
  } catch {
    return 'sistema';
  }
}

export function elegirTema(tema: Tema) {
  try {
    if (tema === 'sistema') localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, tema);
  } catch {
    // Sin almacenamiento (modo privado): el tema dura hasta recargar
  }
  if (tema === 'sistema') delete document.documentElement.dataset.tema;
  else document.documentElement.dataset.tema = tema;
  window.dispatchEvent(new Event(EVENTO));
}

function suscribir(aviso: () => void) {
  window.addEventListener(EVENTO, aviso);
  window.addEventListener('storage', aviso);
  return () => {
    window.removeEventListener(EVENTO, aviso);
    window.removeEventListener('storage', aviso);
  };
}

export const useTema = () => useSyncExternalStore(suscribir, leer, () => 'sistema' as Tema);
