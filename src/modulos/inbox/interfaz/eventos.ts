'use client';

/** Eventos entre componentes que no comparten árbol: navegación, atajos y campo de captura. */
export const ABRIR_CAPTURA = 'notas:abrir-captura';
export const ENFOCAR_CAPTURA = 'notas:enfocar-captura';
/** Devuelve un texto al campo de captura (por ejemplo, una captura que el servidor rechazó). */
export const RECUPERAR_TEXTO = 'notas:recuperar-texto';

export const abrirCaptura = () => window.dispatchEvent(new Event(ABRIR_CAPTURA));

export const recuperarTexto = (texto: string) =>
  window.dispatchEvent(new CustomEvent<string>(RECUPERAR_TEXTO, { detail: texto }));
