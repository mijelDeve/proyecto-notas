import { describe, expect, it } from 'vitest';
import { leerAdjunto, limpiarAdjuntos, subirImagen } from './adjuntos';
import { dependenciasDePrueba } from './pruebas';

const NOTA = '11111111-1111-4111-8111-111111111111';
const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 1, 2, 3]);

describe('adjuntos', () => {
  it('guarda la imagen con un nombre generado y la devuelve', async () => {
    const { deps, archivos } = dependenciasDePrueba([NOTA]);
    const r = await subirImagen(deps, { notaId: NOTA, nombre: '../foto.jpg', bytes: PNG });
    expect(r).toEqual({
      ok: true,
      valor: {
        id: '00000000-0000-4000-8000-000000000001',
        direccion: '/api/adjuntos/00000000-0000-4000-8000-000000000001',
      },
    });
    // El tipo real es PNG aunque el nombre diga .jpg
    expect([...archivos.archivos.keys()]).toEqual(['00000000-0000-4000-8000-000000000001.png']);
    const leida = await leerAdjunto(deps, '00000000-0000-4000-8000-000000000001');
    expect(leida).toMatchObject({
      ok: true,
      valor: { tipo: 'image/png', nombreOriginal: 'foto.jpg', bytes: PNG },
    });
  });

  it('no guarda nada si la nota no está disponible o el archivo no es una imagen', async () => {
    const { deps, archivos } = dependenciasDePrueba([NOTA]);
    expect(
      await subirImagen(deps, {
        notaId: '22222222-2222-4222-8222-222222222222',
        nombre: 'a.png',
        bytes: PNG,
      }),
    ).toMatchObject({ ok: false, error: { codigo: 'nota_no_encontrada' } });
    const svg = new TextEncoder().encode('<svg onload="alert(1)"/>');
    expect(await subirImagen(deps, { notaId: NOTA, nombre: 'a.png', bytes: svg })).toMatchObject({
      ok: false,
      error: { codigo: 'tipo_no_permitido' },
    });
    expect(archivos.archivos.size).toBe(0);
  });

  it('si la nota se borra durante la subida, no deja el archivo', async () => {
    const { deps, adjuntos, archivos } = dependenciasDePrueba([NOTA]);
    adjuntos.notas.delete(NOTA); // la base rechaza la fila
    expect(await subirImagen(deps, { notaId: NOTA, nombre: 'a.png', bytes: PNG })).toMatchObject({
      ok: false,
      error: { codigo: 'nota_no_encontrada' },
    });
    expect(archivos.archivos.size).toBe(0);
  });

  it('la limpieza conserva lo que alguna nota usa y lo reciente', async () => {
    const { deps, archivos, reloj, usados } = dependenciasDePrueba([NOTA]);
    const usada = await subirImagen(deps, { notaId: NOTA, nombre: 'a.png', bytes: PNG });
    const quitada = await subirImagen(deps, { notaId: NOTA, nombre: 'b.png', bytes: PNG });
    if (!usada.ok || !quitada.ok) throw new Error('no subió');
    usados.add(usada.valor.id);
    await archivos.escribir('aaaaaaaa-0000-4000-8000-000000000000.png', PNG); // subida a medias

    // A los 30 minutos: nada se borra
    reloj.fijar('2026-12-23T15:30:00Z');
    expect(await limpiarAdjuntos(deps)).toEqual({ adjuntos: 0, archivos: 0 });
    // A las 2 horas: solo el archivo sin fila
    reloj.fijar('2026-12-23T17:00:00Z');
    expect(await limpiarAdjuntos(deps)).toEqual({ adjuntos: 0, archivos: 1 });
    // A los 8 días: la imagen que ninguna nota usa; la usada sigue
    reloj.fijar('2026-12-31T16:00:00Z');
    expect(await limpiarAdjuntos(deps)).toEqual({ adjuntos: 1, archivos: 0 });
    expect(await leerAdjunto(deps, usada.valor.id)).toMatchObject({ ok: true });
    expect(await leerAdjunto(deps, quitada.valor.id)).toMatchObject({ ok: false });
    expect([...archivos.archivos.keys()]).toEqual([`${usada.valor.id}.png`]);
  });
});
