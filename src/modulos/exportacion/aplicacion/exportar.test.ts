import { describe, expect, it } from 'vitest';
import { RelojFijo } from '@/compartido/dominio/pruebas';
import type { NotaExportable } from '../dominio/estructura';
import { exportarNotas } from './exportar';

const nota = (id: string, titulo: string, src?: string): NotaExportable => ({
  id,
  padreId: null,
  enInbox: false,
  titulo,
  primeraLinea: null,
  contenido: {
    type: 'doc',
    content: src ? [{ type: 'image', attrs: { src, alt: 'foto' } }] : [],
  },
  archivada: false,
  capturadaEn: new Date(),
});

describe('exportar', () => {
  it('incluye cada imagen una vez y omite las que ya no existen', async () => {
    const leidas: string[] = [];
    const r = await exportarNotas({
      reloj: new RelojFijo(new Date('2026-12-24T03:00:00Z')),
      fuente: {
        notas: async () => [
          nota('a', 'A', '/api/adjuntos/1'),
          nota('b', 'B', '/api/adjuntos/1'),
          nota('c', 'C', '/api/adjuntos/2'),
        ],
        imagen: async (src) =>
          src.endsWith('/1')
            ? {
                archivo: '1.png',
                leer: async () => {
                  leidas.push(src);
                  return new Uint8Array([1]);
                },
              }
            : null,
      },
    });
    // 23 de diciembre en Lima, aunque en UTC ya sea 24
    expect(r.nombre).toBe('notas-2026-12-23');
    expect(r.archivos.map((a) => a.ruta)).toEqual([
      'Notas/A.md',
      'Notas/B.md',
      'Notas/C.md',
      'imagenes/1.png',
    ]);
    expect(r.archivos[2]!.datos).toBe('# C\n\n*[Imagen no disponible: foto]*\n');
    // Los bytes no se leen hasta escribir el zip
    expect(leidas).toEqual([]);
  });
});
