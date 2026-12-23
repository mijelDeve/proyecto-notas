import type { Reloj } from '@/compartido/dominio/reloj';
import { CARPETAS, archivosDeExportacion } from '../dominio/estructura';
import { imagenesDe } from '../dominio/markdown';
import type { FuenteDeExportacion } from './puertos/fuente-de-exportacion';

export interface DependenciasDeExportacion {
  readonly fuente: FuenteDeExportacion;
  readonly reloj: Reloj;
}

export interface ArchivoDelZip {
  readonly ruta: string;
  /** Texto ya armado, o bytes que se leen al escribirlos (las imágenes). */
  readonly datos: string | (() => Promise<Uint8Array | null>);
}

export interface Exportacion {
  /** Nombre del zip y de su carpeta raíz, por ejemplo `notas-2026-12-23`. */
  readonly nombre: string;
  readonly archivos: readonly ArchivoDelZip[];
}

/** Día en la zona de la aplicación, como `AAAA-MM-DD`. */
const dia = (fecha: Date, zona: string) =>
  new Intl.DateTimeFormat('en-CA', { timeZone: zona, dateStyle: 'short' }).format(fecha);

/**
 * Todas las notas como Markdown, con sus imágenes (NOTAS.md §10). No reemplaza el respaldo:
 * no guarda versiones, la papelera ni el orden exacto.
 */
export async function exportarNotas(deps: DependenciasDeExportacion): Promise<Exportacion> {
  const notas = await deps.fuente.notas();
  const direcciones = new Set<string>();
  for (const n of notas) imagenesDe(n.contenido, direcciones);

  const imagenes = new Map<string, { ruta: string; leer: () => Promise<Uint8Array | null> }>();
  for (const src of direcciones) {
    const imagen = await deps.fuente.imagen(src);
    if (imagen)
      imagenes.set(src, { ruta: `${CARPETAS.imagenes}/${imagen.archivo}`, leer: imagen.leer });
  }

  const textos = archivosDeExportacion(notas, (src) => imagenes.get(src)?.ruta ?? null);
  return {
    nombre: `notas-${dia(deps.reloj.ahora(), deps.reloj.zonaHoraria)}`,
    archivos: [
      ...textos.map((t) => ({ ruta: t.ruta, datos: t.texto })),
      ...[...imagenes.values()].map((i) => ({ ruta: i.ruta, datos: i.leer })),
    ],
  };
}
