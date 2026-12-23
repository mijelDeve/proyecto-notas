import { describe, expect, it } from 'vitest';
import { fechaCompleta, tiempoRelativo } from './tiempo-relativo';

const zona = 'America/Lima';
const ahora = new Date('2026-12-23T15:00:00Z'); // 10:00 en Lima
const antes = (minutos: number) => new Date(ahora.getTime() - minutos * 60_000);

describe('tiempo relativo', () => {
  it.each([
    [0, 'hace un momento'],
    [5, 'hace 5 min'],
    [180, 'hace 3 h'],
    [11 * 60, 'ayer'], // 23:00 del día anterior en Lima, aunque en UTC sea el mismo día
    [2 * 24 * 60, 'lun 21 dic'],
  ])('hace %i minutos → %s', (minutos, texto) => {
    expect(tiempoRelativo(antes(minutos), ahora, zona)).toBe(texto);
  });

  it('otro año muestra el año', () => {
    expect(tiempoRelativo(new Date('2025-12-21T15:00:00Z'), ahora, zona)).toBe('21 dic 2025');
  });

  it('la fecha completa usa 24 h', () => {
    expect(fechaCompleta(ahora, zona)).toContain('10:00');
  });
});
