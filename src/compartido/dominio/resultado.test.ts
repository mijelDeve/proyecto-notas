import { describe, expect, it } from 'vitest';
import { exito, fallo, luego } from './resultado';

describe('Resultado', () => {
  it('encadena solo si la operación anterior tuvo éxito', () => {
    expect(luego(exito(2), (n) => exito(n * 2))).toEqual(exito(4));
    expect(luego(fallo('x'), () => exito(1))).toEqual(fallo('x'));
  });
});
