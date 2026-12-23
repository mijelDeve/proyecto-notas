'use client';

import type { Documento } from '../../dominio/documento';

/**
 * Copia en el dispositivo de lo que aún no se confirmó en el servidor (NOTAS.md §7: si falla un
 * guardado, el texto permanece en el dispositivo). Se borra solo cuando el servidor confirma.
 */
export type CambioSinGuardar = {
  readonly versionBase: number;
  readonly titulo: string;
  readonly contenido: Documento;
  readonly en: number;
};

const clave = (id: string) => `notas:sin-guardar:${id}`;

export function leerSinGuardar(id: string): CambioSinGuardar | null {
  try {
    const texto = localStorage.getItem(clave(id));
    if (!texto) return null;
    const valor = JSON.parse(texto) as Partial<CambioSinGuardar>;
    if (
      typeof valor.versionBase !== 'number' ||
      typeof valor.titulo !== 'string' ||
      valor.contenido?.type !== 'doc'
    ) {
      return null;
    }
    return valor as CambioSinGuardar;
  } catch {
    return null;
  }
}

/** Devuelve `false` si el dispositivo no lo pudo guardar (almacenamiento lleno o bloqueado). */
export function escribirSinGuardar(id: string, cambio: CambioSinGuardar): boolean {
  try {
    localStorage.setItem(clave(id), JSON.stringify(cambio));
    return true;
  } catch {
    return false;
  }
}

export function borrarSinGuardar(id: string) {
  try {
    localStorage.removeItem(clave(id));
  } catch {
    // Sin almacenamiento no hay nada que borrar
  }
}
