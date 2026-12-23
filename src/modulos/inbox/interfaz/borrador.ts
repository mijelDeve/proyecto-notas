'use client';

/** Borrador de la captura: si se cierra la app a mitad de una idea, se conserva (NOTAS.md §8). */
const CLAVE = 'notas:borrador-de-captura';

export function leerBorrador(): string {
  try {
    return localStorage.getItem(CLAVE) ?? '';
  } catch {
    return '';
  }
}

export function guardarBorrador(texto: string) {
  try {
    if (texto === '') localStorage.removeItem(CLAVE);
    else localStorage.setItem(CLAVE, texto);
  } catch {
    // Sin almacenamiento: el borrador dura mientras la pestaña siga abierta
  }
}
