import { describe, expect, it } from 'vitest';
import {
  LIMITE_DE_IMAGEN,
  adjuntoDeLaDireccion,
  direccionDelAdjunto,
  nombreOriginalSeguro,
  tipoReal,
  validarImagen,
} from './imagen';

const bytes = (...partes: (number[] | string)[]) =>
  new Uint8Array(
    partes.flatMap((p) => (typeof p === 'string' ? [...p].map((c) => c.charCodeAt(0)) : p)),
  );

const PNG = bytes([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], [0, 0, 0, 13]);
const JPG = bytes([0xff, 0xd8, 0xff, 0xe0], 'JFIF');
const GIF = bytes('GIF89a', [1, 0, 1, 0]);
const WEBP = bytes('RIFF', [0, 0, 0, 0], 'WEBPVP8 ');

describe('imágenes', () => {
  it('reconoce el tipo por su contenido', () => {
    expect(tipoReal(PNG)).toBe('image/png');
    expect(tipoReal(JPG)).toBe('image/jpeg');
    expect(tipoReal(GIF)).toBe('image/gif');
    expect(tipoReal(WEBP)).toBe('image/webp');
  });

  it('rechaza SVG, HTML y otros archivos aunque se llamen .png', () => {
    expect(validarImagen(bytes('<svg xmlns="http://www.w3.org/2000/svg"></svg>'))).toMatchObject({
      ok: false,
      error: { codigo: 'tipo_no_permitido' },
    });
    expect(validarImagen(bytes('<html><script>alert(1)</script>'))).toMatchObject({ ok: false });
    expect(validarImagen(bytes('RIFF', [0, 0, 0, 0], 'WAVE'))).toMatchObject({ ok: false });
  });

  it('rechaza archivos vacíos o de más de 10 MB', () => {
    expect(validarImagen(new Uint8Array())).toMatchObject({
      ok: false,
      error: { codigo: 'archivo_vacio' },
    });
    const grande = new Uint8Array(LIMITE_DE_IMAGEN + 1);
    grande.set(PNG);
    expect(validarImagen(grande)).toMatchObject({
      ok: false,
      error: { codigo: 'archivo_demasiado_grande' },
    });
    const justo = new Uint8Array(LIMITE_DE_IMAGEN);
    justo.set(PNG);
    expect(validarImagen(justo)).toEqual({ ok: true, valor: 'image/png' });
  });

  it('limpia el nombre original', () => {
    expect(nombreOriginalSeguro('C:\\fotos\\viaje.png')).toBe('viaje.png');
    expect(nombreOriginalSeguro('../../etc/passwd')).toBe('passwd');
    expect(nombreOriginalSeguro('a\u0000b\nc.jpg')).toBe('abc.jpg');
    expect(nombreOriginalSeguro('   ')).toBe('imagen');
  });

  it('solo reconoce direcciones propias', () => {
    const id = '0f8fad5b-d9cb-469f-a165-70867728950e';
    expect(adjuntoDeLaDireccion(direccionDelAdjunto(id))).toBe(id);
    expect(adjuntoDeLaDireccion(`https://otro.sitio/api/adjuntos/${id}`)).toBeNull();
    expect(adjuntoDeLaDireccion('/api/adjuntos/../secreto')).toBeNull();
  });
});
