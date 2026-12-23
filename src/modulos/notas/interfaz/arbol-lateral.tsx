'use client';

import { ChevronRightIcon, PlusIcon, StarIcon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useMemo, useState, useSyncExternalStore, type KeyboardEvent } from 'react';
import { cn } from '@/compartido/interfaz/utilidades';
import { useCrearNota } from './crear-nota';
import type { NotaEnLista } from './vista';

const CLAVE_ABIERTAS = 'notas:arbol-abiertas';

type Visible = {
  readonly nota: NotaEnLista;
  readonly nivel: number;
  readonly tieneHijas: boolean;
  readonly abierta: boolean;
  readonly posicion: number;
  readonly hermanas: number;
};

/** Niveles abiertos del árbol, recordados en el dispositivo. */
const almacen = (() => {
  const VACIO: ReadonlySet<string> = new Set();
  let abiertas: ReadonlySet<string> | null = null;
  const oyentes = new Set<() => void>();
  const leer = (): ReadonlySet<string> => {
    if (abiertas) return abiertas;
    try {
      const valor: unknown = JSON.parse(localStorage.getItem(CLAVE_ABIERTAS) ?? '[]');
      abiertas = new Set(Array.isArray(valor) ? valor.filter((v) => typeof v === 'string') : []);
    } catch {
      abiertas = new Set();
    }
    return abiertas;
  };
  const escribir = (siguiente: ReadonlySet<string>) => {
    abiertas = siguiente;
    try {
      localStorage.setItem(CLAVE_ABIERTAS, JSON.stringify([...siguiente]));
    } catch {
      // Sin almacenamiento, el árbol no recuerda qué estaba abierto
    }
    oyentes.forEach((o) => o());
  };
  return {
    leer,
    vacio: () => VACIO,
    suscribir: (o: () => void) => {
      oyentes.add(o);
      return () => oyentes.delete(o);
    },
    abrir: (ids: readonly string[]) => {
      const actuales = leer();
      if (ids.every((id) => actuales.has(id))) return;
      escribir(new Set([...actuales, ...ids]));
    },
    alternar: (id: string, abrir?: boolean) => {
      const siguiente = new Set(leer());
      if (abrir ?? !siguiente.has(id)) siguiente.add(id);
      else siguiente.delete(id);
      escribir(siguiente);
    },
  };
})();

const fila =
  'rounded-control text-texto aria-[current=page]:bg-acento-suave [@media(hover:hover)]:hover:bg-hundida flex min-h-8 min-w-0 items-center gap-1.5 pr-2 text-[15px] outline-none focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-acento';

/**
 * Favoritas y árbol de la barra lateral (escritorio). Sigue el patrón `tree`: flechas arriba y
 * abajo para recorrer, derecha e izquierda para abrir y cerrar niveles, Inicio y Fin.
 */
export function ArbolLateral({ notas }: { notas: readonly NotaEnLista[] }) {
  const ruta = usePathname();
  const actual = /^\/notas\/([^/]+)/.exec(ruta)?.[1] ?? null;
  const { crear, creando } = useCrearNota();
  const abiertas = useSyncExternalStore(almacen.suscribir, almacen.leer, almacen.vacio);
  const [enfocada, setEnfocada] = useState<string | null>(null);

  const { hijas, porId } = useMemo(() => {
    const hijas = new Map<string | null, NotaEnLista[]>();
    for (const n of notas) hijas.set(n.padreId, [...(hijas.get(n.padreId) ?? []), n]);
    return { hijas, porId: new Map(notas.map((n) => [n.id, n])) };
  }, [notas]);

  // Al abrir una nota, se abren los niveles que llevan a ella
  useEffect(() => {
    const camino: string[] = [];
    let madre = actual ? porId.get(actual)?.padreId : null;
    while (madre) {
      camino.push(madre);
      madre = porId.get(madre)?.padreId ?? null;
    }
    almacen.abrir(camino);
  }, [actual, porId]);

  const alternar = almacen.alternar;

  const visibles = useMemo(() => {
    const lista: Visible[] = [];
    const recorrer = (padreId: string | null, nivel: number) => {
      const grupo = hijas.get(padreId) ?? [];
      grupo.forEach((nota, i) => {
        const tieneHijas = (hijas.get(nota.id)?.length ?? 0) > 0;
        const abierta = tieneHijas && abiertas.has(nota.id);
        lista.push({ nota, nivel, tieneHijas, abierta, posicion: i + 1, hermanas: grupo.length });
        if (abierta) recorrer(nota.id, nivel + 1);
      });
    };
    recorrer(null, 1);
    return lista;
  }, [hijas, abiertas]);

  const conFoco =
    visibles.find((v) => v.nota.id === enfocada)?.nota.id ??
    visibles.find((v) => v.nota.id === actual)?.nota.id ??
    visibles[0]?.nota.id;

  const enfocar = (id: string | undefined) => {
    if (!id) return;
    setEnfocada(id);
    document.getElementById(`arbol-${id}`)?.focus();
  };

  function alPulsar(e: KeyboardEvent<HTMLElement>, v: Visible) {
    const i = visibles.indexOf(v);
    const manejar = (accion: () => void) => {
      e.preventDefault();
      accion();
    };
    switch (e.key) {
      case 'ArrowDown':
        return manejar(() => enfocar(visibles[i + 1]?.nota.id));
      case 'ArrowUp':
        return manejar(() => enfocar(visibles[i - 1]?.nota.id));
      case 'Home':
        return manejar(() => enfocar(visibles[0]?.nota.id));
      case 'End':
        return manejar(() => enfocar(visibles.at(-1)?.nota.id));
      case 'ArrowRight':
        if (!v.tieneHijas) return;
        return manejar(() =>
          v.abierta ? enfocar(visibles[i + 1]?.nota.id) : alternar(v.nota.id, true),
        );
      case 'ArrowLeft':
        return manejar(() =>
          v.abierta ? alternar(v.nota.id, false) : enfocar(v.nota.padreId ?? undefined),
        );
    }
  }

  const favoritas = notas.filter((n) => n.favorita);

  return (
    <div className="flex min-h-0 flex-1 flex-col">
      {favoritas.length > 0 && (
        <section aria-labelledby="titulo-favoritas" className="mt-4">
          <h2
            id="titulo-favoritas"
            className="text-secundario px-2.5 pb-1 text-[13px] font-semibold"
          >
            Favoritas
          </h2>
          <ul className="flex flex-col gap-0.5">
            {favoritas.map((n) => (
              <li key={n.id}>
                <Link
                  href={`/notas/${n.id}`}
                  aria-current={n.id === actual ? 'page' : undefined}
                  className={cn(fila, 'pl-2.5')}
                >
                  <StarIcon className="text-secundario size-4 shrink-0" aria-hidden />
                  <span className="truncate">{n.titulo}</span>
                </Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="mt-4 flex items-center justify-between pr-1 pl-2.5">
        <Link
          href="/notas"
          className="text-secundario [@media(hover:hover)]:hover:text-texto text-[13px] font-semibold"
        >
          Notas
        </Link>
        <button
          type="button"
          aria-label="Nueva nota"
          title="Nueva nota"
          disabled={creando}
          onClick={() => void crear(null)}
          className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida inline-flex size-8 items-center justify-center"
        >
          <PlusIcon className="size-4" aria-hidden />
        </button>
      </div>

      {visibles.length === 0 ? (
        <p className="text-tenue px-2.5 py-1 text-[14px]">Todavía no hay notas.</p>
      ) : (
        <ul
          role="tree"
          aria-label="Notas"
          className="-mx-1 mt-0.5 min-h-0 flex-1 overflow-y-auto px-1 pb-2"
        >
          {visibles.map((v) => (
            <li key={v.nota.id} role="none">
              <Link
                id={`arbol-${v.nota.id}`}
                href={`/notas/${v.nota.id}`}
                role="treeitem"
                aria-level={v.nivel}
                aria-posinset={v.posicion}
                aria-setsize={v.hermanas}
                aria-expanded={v.tieneHijas ? v.abierta : undefined}
                aria-selected={v.nota.id === actual}
                aria-current={v.nota.id === actual ? 'page' : undefined}
                tabIndex={v.nota.id === conFoco ? 0 : -1}
                onFocus={() => setEnfocada(v.nota.id)}
                onKeyDown={(e) => alPulsar(e, v)}
                style={{ paddingLeft: `${(v.nivel - 1) * 16 + 2}px` }}
                className={fila}
              >
                {v.tieneHijas ? (
                  <span
                    aria-hidden
                    onClick={(e) => {
                      e.preventDefault();
                      e.stopPropagation();
                      alternar(v.nota.id);
                    }}
                    className="text-secundario [@media(hover:hover)]:hover:bg-borde inline-flex size-6 shrink-0 items-center justify-center rounded-[6px]"
                  >
                    <ChevronRightIcon className={cn('size-4', v.abierta && 'rotate-90')} />
                  </span>
                ) : (
                  <span aria-hidden className="size-6 shrink-0" />
                )}
                <span className="truncate">{v.nota.titulo}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
