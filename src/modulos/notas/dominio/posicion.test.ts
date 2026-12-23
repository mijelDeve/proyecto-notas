import { describe, expect, it } from 'vitest';
import { posicionAlFinal, posicionEntre } from './posicion';

describe('posición entre hermanas', () => {
  it('genera claves en orden al principio, al final y en medio', () => {
    const a = posicionEntre(null, null);
    const b = posicionEntre(a, null);
    const antes = posicionEntre(null, a);
    const medio = posicionEntre(a, b);
    expect([b, medio, antes, a].sort()).toEqual([antes, a, medio, b]);
  });

  it('siempre cabe una clave entre dos consecutivas', () => {
    expect(posicionEntre('V', 'W') > 'V').toBe(true);
    expect(posicionEntre('V', 'W') < 'W').toBe(true);
    expect(posicionEntre('Vz', 'W') < 'W').toBe(true);
  });

  it('1 000 inserciones aleatorias mantienen el orden', () => {
    const claves: string[] = [];
    let semilla = 7;
    const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
    for (let n = 0; n < 1000; n++) {
      const i = Math.floor(azar() * (claves.length + 1));
      const nueva = posicionEntre(claves[i - 1] ?? null, claves[i] ?? null);
      claves.splice(i, 0, nueva);
    }
    expect([...claves].sort()).toEqual(claves);
    expect(new Set(claves).size).toBe(1000);
    expect(claves.every((c) => !c.endsWith('0'))).toBe(true);
  });

  it('al final de una lista, después de la mayor', () => {
    expect(posicionAlFinal(['V', null, 'k']) > 'k').toBe(true);
    expect(posicionAlFinal([])).toBe(posicionEntre(null, null));
  });
});
