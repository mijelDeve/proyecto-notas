'use client';

const CLAVE = 'notas:destinos-recientes';
const MAXIMO = 5;

/** Notas a las que se movió algo hace poco: aparecen primero en «Mover a…». */
export function leerDestinosRecientes(): string[] {
  try {
    const valor: unknown = JSON.parse(localStorage.getItem(CLAVE) ?? '[]');
    return Array.isArray(valor) ? valor.filter((v): v is string => typeof v === 'string') : [];
  } catch {
    return [];
  }
}

export function recordarDestino(id: string) {
  try {
    const lista = [id, ...leerDestinosRecientes().filter((d) => d !== id)].slice(0, MAXIMO);
    localStorage.setItem(CLAVE, JSON.stringify(lista));
  } catch {
    // Sin almacenamiento, simplemente no hay recientes
  }
}
