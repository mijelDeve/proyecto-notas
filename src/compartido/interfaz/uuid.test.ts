import { describe, expect, it } from 'vitest';
import { uuidV7 } from './uuid';

describe('uuidV7', () => {
  it('genera un UUID v7 válido que ordena por tiempo', () => {
    const a = uuidV7(1_700_000_000_000);
    const b = uuidV7(1_700_000_000_001);
    expect(a).toMatch(/^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
    expect(a < b).toBe(true);
  });
});
