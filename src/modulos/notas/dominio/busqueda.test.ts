import { describe, expect, it } from 'vitest';
import { consultaNormalizada, fragmento, ordenarResultados } from './busqueda';

describe('consulta', () => {
  it('ignora tildes, mayúsculas y espacios de más; exige 2 caracteres', () => {
    expect(consultaNormalizada('  Reunión   LUNES ')).toBe('reunion lunes');
    expect(consultaNormalizada('a')).toBeNull();
  });
});

describe('fragmento', () => {
  it('marca la coincidencia sobre el texto original, con tildes', () => {
    expect(fragmento('Acuerdos con Lucía sobre la entrega', 'lucia')).toEqual({
      antes: 'Acuerdos con ',
      coincidencia: 'Lucía',
      despues: ' sobre la entrega',
    });
  });

  it('en un texto largo muestra el trozo alrededor y lo indica con «…»', () => {
    const texto = `${'palabra '.repeat(60)}la ÑANDÚ corre ${'otra '.repeat(60)}`;
    const f = fragmento(texto, 'nandu', 80);
    expect(f?.coincidencia).toBe('ÑANDÚ');
    expect(f?.antes.startsWith('…')).toBe(true);
    expect(f?.despues.endsWith('…')).toBe(true);
    expect((f?.antes.length ?? 0) + (f?.despues.length ?? 0)).toBeLessThan(100);
  });

  it('une saltos de línea y espacios repetidos', () => {
    expect(fragmento('uno\n\n  dos   tres', 'dos tres')).toEqual({
      antes: 'uno ',
      coincidencia: 'dos   tres'.replace(/\s+/g, ' '),
      despues: '',
    });
  });

  it('sin coincidencia en el texto devuelve el inicio; sin texto, nada', () => {
    expect(fragmento('Solo el comienzo', 'xyz')).toEqual({
      antes: 'Solo el comienzo',
      coincidencia: '',
      despues: '',
    });
    expect(fragmento('   ', 'xyz')).toBeNull();
  });
});

describe('orden de resultados', () => {
  it('primero las coincidencias de título, luego la más reciente', () => {
    const r = (t: string, dia: number) => ({
      tituloVisible: t,
      actualizadaEn: new Date(`2026-12-${String(dia).padStart(2, '0')}T12:00:00Z`),
    });
    const lista = [r('Otra cosa', 22), r('Plan de viaje', 10), r('Nada', 23), r('PLÁN b', 5)];
    expect(ordenarResultados(lista, 'plan').map((x) => x.tituloVisible)).toEqual([
      'Plan de viaje',
      'PLÁN b',
      'Nada',
      'Otra cosa',
    ]);
  });
});
