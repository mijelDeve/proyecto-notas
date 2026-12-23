import 'server-only';
import { baseDeDatos } from '@/compartido/infraestructura/base-de-datos';
import { entorno } from '@/compartido/infraestructura/entorno';
import { RelojDelSistema } from '@/compartido/infraestructura/reloj-del-sistema';
import { nuevoUuid } from '@/compartido/infraestructura/uuid';
import * as casosDeAdjuntos from '@/modulos/adjuntos/aplicacion/adjuntos';
import type { DependenciasDeAdjuntos } from '@/modulos/adjuntos/aplicacion/dependencias';
import { adjuntoDeLaDireccion } from '@/modulos/adjuntos/dominio/imagen';
import { AlmacenEnDisco } from '@/modulos/adjuntos/infraestructura/almacen-en-disco';
import { RepositorioDrizzleDeAdjuntos } from '@/modulos/adjuntos/infraestructura/repositorio-drizzle';
import { exportarNotas } from '@/modulos/exportacion/aplicacion/exportar';
import { zipEnFlujo } from '@/modulos/exportacion/infraestructura/zip';
import * as arbol from '@/modulos/notas/aplicacion/arbol';
import * as archivo from '@/modulos/notas/aplicacion/archivar-nota';
import * as busqueda from '@/modulos/notas/aplicacion/buscar';
import * as captura from '@/modulos/notas/aplicacion/capturar';
import * as consultas from '@/modulos/notas/aplicacion/consultas';
import type { DependenciasDeNotas } from '@/modulos/notas/aplicacion/dependencias';
import * as papelera from '@/modulos/notas/aplicacion/eliminar-nota';
import * as guardado from '@/modulos/notas/aplicacion/guardar-contenido';
import { RepositorioDrizzleDeNotas } from '@/modulos/notas/infraestructura/repositorio-drizzle';

/**
 * Conecta los puertos con sus adaptadores. Las páginas, Server Actions y rutas de API
 * obtienen de aquí los casos de uso ya armados.
 */

export const reloj = () => new RelojDelSistema(entorno().APP_TIMEZONE);

const dependenciasDeNotas = (): DependenciasDeNotas => ({
  notas: new RepositorioDrizzleDeNotas(baseDeDatos()),
  reloj: reloj(),
  nuevoId: nuevoUuid,
});

/** Une cada caso de uso con sus dependencias, que se crean en cada llamada. */
type Enlazados<T> = {
  [K in keyof T]: T[K] extends (deps: infer _D, ...args: infer A) => infer R
    ? (...args: A) => R
    : never;
};

function enlazar<D, T extends Record<string, unknown>>(
  dependencias: () => D,
  casos: T,
): Enlazados<T> {
  return Object.fromEntries(
    Object.entries(casos)
      .filter(([, caso]) => typeof caso === 'function')
      .map(([nombre, caso]) => [
        nombre,
        (...args: unknown[]) =>
          (caso as (d: D, ...a: unknown[]) => unknown)(dependencias(), ...args),
      ]),
  ) as Enlazados<T>;
}

export const notas = enlazar(dependenciasDeNotas, {
  ...captura,
  ...busqueda,
  ...arbol,
  ...guardado,
  ...archivo,
  ...papelera,
  ...consultas,
});

const dependenciasDeAdjuntos = (): DependenciasDeAdjuntos => ({
  adjuntos: new RepositorioDrizzleDeAdjuntos(baseDeDatos()),
  archivos: new AlmacenEnDisco(entorno().ADJUNTOS_DIR),
  notaDisponible: async (id) => {
    const nota = await new RepositorioDrizzleDeNotas(baseDeDatos()).buscar(id);
    return nota !== null && nota.eliminadaEn === null;
  },
  enUso: async () =>
    new Set((await notas.imagenesEnUso()).flatMap((src) => adjuntoDeLaDireccion(src) ?? [])),
  reloj: reloj(),
  nuevoId: nuevoUuid,
});

export const adjuntos = enlazar(dependenciasDeAdjuntos, casosDeAdjuntos);

/** El zip con todas las notas en Markdown, armado mientras se descarga (NOTAS.md §10). */
export async function descargarExportacion() {
  const { nombre, archivos } = await exportarNotas({
    reloj: reloj(),
    fuente: {
      notas: async () =>
        (await notas.notasParaExportar()).map((n) => ({
          id: n.id,
          padreId: n.padreId,
          enInbox: n.enInbox,
          titulo: n.titulo,
          primeraLinea: n.primeraLinea,
          contenido: n.contenido,
          archivada: n.archivadaEn !== null,
          capturadaEn: n.capturadaEn,
        })),
      imagen: async (src) => {
        const id = adjuntoDeLaDireccion(src);
        const adjunto = id && (await adjuntos.buscarAdjunto(id));
        if (!id || !adjunto) return null;
        return {
          archivo: adjunto.ruta,
          leer: async () => {
            const r = await adjuntos.leerAdjunto(id);
            return r.ok ? r.valor.bytes : null;
          },
        };
      },
    },
  });
  return { nombre, flujo: zipEnFlujo(nombre, archivos) };
}
