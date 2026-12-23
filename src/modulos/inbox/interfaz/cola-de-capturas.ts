'use client';

import { openDB, type IDBPDatabase } from 'idb';
import { useEffect, useSyncExternalStore } from 'react';
import { capturarAccion } from './acciones';

/**
 * Cola de capturas sin enviar (NOTAS.md §8). Cada captura se guarda primero en IndexedDB y
 * después se envía; sale de la cola solo cuando el servidor la confirma. Se reintenta al abrir
 * la app, al volver a ella y al recuperar la conexión (sin depender de Background Sync).
 */

export type CapturaPendiente = {
  readonly id: string;
  readonly texto: string;
  readonly capturadaEn: string;
  /** Hubo un intento fallido: se muestra «Por enviar». */
  readonly intentada?: boolean;
  /** El servidor la rechazó: no se reintenta. */
  readonly rechazo?: string;
};

const ALMACEN = 'capturas-pendientes';
let bd: Promise<IDBPDatabase | null> | null = null;
let pendientes: readonly CapturaPendiente[] = [];
const oyentes = new Set<() => void>();
const VACIO: readonly CapturaPendiente[] = [];

function abrir() {
  bd ??= openDB('notas', 1, {
    upgrade(base) {
      base.createObjectStore(ALMACEN, { keyPath: 'id' });
    },
  }).catch(() => null); // Sin IndexedDB (modo privado antiguo): la cola vive solo en memoria
  return bd;
}

function publicar(lista: readonly CapturaPendiente[]) {
  pendientes = [...lista].sort((a, b) => b.capturadaEn.localeCompare(a.capturadaEn));
  oyentes.forEach((o) => o());
}

async function guardar(captura: CapturaPendiente) {
  await (await abrir())?.put(ALMACEN, captura);
  publicar([captura, ...pendientes.filter((p) => p.id !== captura.id)]);
}

export async function quitarDeLaCola(id: string) {
  await (await abrir())?.delete(ALMACEN, id);
  publicar(pendientes.filter((p) => p.id !== id));
}

/** Guarda la captura en el dispositivo y trata de enviarla. */
export async function encolar(captura: Omit<CapturaPendiente, 'intentada' | 'rechazo'>) {
  await guardar(captura);
  void enviarPendientes();
}

let envio: Promise<void> | null = null;
let otraVez = false;

/** Envía las pendientes de una en una. Si ya hay un envío en curso, se repite al terminar. */
export function enviarPendientes(): Promise<void> {
  if (envio) {
    otraVez = true;
    return envio;
  }
  envio = (async () => {
    do {
      otraVez = false;
      for (const captura of [...pendientes].reverse()) {
        if (captura.rechazo) continue;
        try {
          const r = await capturarAccion({
            id: captura.id,
            texto: captura.texto,
            capturadaEn: captura.capturadaEn,
          });
          if (r.ok) await quitarDeLaCola(captura.id);
          else await guardar({ ...captura, rechazo: r.mensaje });
        } catch {
          // Sin conexión o servidor caído: queda en la cola para el siguiente intento
          if (pendientes.some((p) => p.id === captura.id))
            await guardar({ ...captura, intentada: true });
          return;
        }
      }
    } while (otraVez);
  })().finally(() => {
    envio = null;
  });
  return envio;
}

async function cargar() {
  const base = await abrir();
  if (base) publicar(await base.getAll(ALMACEN));
}

function suscribir(oyente: () => void) {
  oyentes.add(oyente);
  return () => oyentes.delete(oyente);
}

export const usePendientes = () =>
  useSyncExternalStore(
    suscribir,
    () => pendientes,
    () => VACIO,
  );

/** Carga la cola y la reintenta al abrir, al volver a la app y al recuperar la conexión. */
export function useReintentosDeCapturas() {
  useEffect(() => {
    const reintentar = () => void enviarPendientes();
    const alVolver = () => {
      if (document.visibilityState === 'visible') reintentar();
    };
    void cargar().then(reintentar);
    window.addEventListener('online', reintentar);
    document.addEventListener('visibilitychange', alVolver);
    return () => {
      window.removeEventListener('online', reintentar);
      document.removeEventListener('visibilitychange', alVolver);
    };
  }, []);
}

function suscribirConexion(aviso: () => void) {
  window.addEventListener('online', aviso);
  window.addEventListener('offline', aviso);
  return () => {
    window.removeEventListener('online', aviso);
    window.removeEventListener('offline', aviso);
  };
}

export const useEnLinea = () =>
  useSyncExternalStore(
    suscribirConexion,
    () => navigator.onLine,
    () => true,
  );
