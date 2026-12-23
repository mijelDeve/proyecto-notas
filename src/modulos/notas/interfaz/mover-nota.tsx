'use client';

import { CornerDownRightIcon, FileTextIcon, HomeIcon, SearchIcon } from 'lucide-react';
import { useMemo, useState, type KeyboardEvent } from 'react';
import { toast } from 'sonner';
import { Hoja } from '@/compartido/interfaz/hoja';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { cn } from '@/compartido/interfaz/utilidades';
import { normalizarParaBusqueda } from '../dominio/texto';
import { moverVariasAccion } from './acciones';
import { leerDestinosRecientes, recordarDestino } from './destinos-recientes';
import type { NotaEnLista } from './vista';

/** Sin buscar, se muestran como mucho estas notas; buscando, todas las que coincidan. */
const MAXIMO_SIN_BUSCAR = 60;
const MAXIMO_DE_RESULTADOS = 100;

export type Destino = {
  readonly id: string | null;
  readonly titulo: string;
  readonly ruta: string;
};

/** Qué se mueve: una nota o varias capturas seleccionadas. */
export type LoQueSeMueve = {
  readonly ids: readonly string[];
  /** Dónde está ahora (para marcarlo); `undefined` si está en el inbox. */
  readonly padreActual: string | null | undefined;
  readonly descripcion: string;
};

/**
 * «Mover a…»: elegir la nota madre con un buscador, sin arrastrar (NOTAS.md §10). No ofrece
 * la propia nota ni las que contiene: ahí no puede ir.
 */
export function MoverNota({
  abierta,
  alCambiar,
  mover: aMover,
  notas,
  alMovida,
}: {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  mover: LoQueSeMueve;
  notas: readonly NotaEnLista[];
  /** Si se da, avisa quien llama (por ejemplo, con «Deshacer»); si no, un aviso simple. */
  alMovida?: (destino: Destino) => void;
}) {
  const [consulta, setConsulta] = useState('');
  const [moviendo, setMoviendo] = useState(false);

  const { candidatas, rutaDe } = useMemo(() => {
    const porId = new Map(notas.map((n) => [n.id, n]));
    const hijas = new Map<string | null, NotaEnLista[]>();
    for (const n of notas) hijas.set(n.padreId, [...(hijas.get(n.padreId) ?? []), n]);
    // La nota y todo lo que contiene no son destinos posibles
    const fuera = new Set<string>(aMover.ids);
    const pila = [...aMover.ids];
    while (pila.length) {
      for (const h of hijas.get(pila.pop()!) ?? []) {
        fuera.add(h.id);
        pila.push(h.id);
      }
    }
    const rutaDe = (n: NotaEnLista) => {
      const partes: string[] = [];
      let madre = n.padreId ? porId.get(n.padreId) : undefined;
      while (madre) {
        partes.unshift(madre.titulo);
        madre = madre.padreId ? porId.get(madre.padreId) : undefined;
      }
      return partes.length > 2 ? `${partes[0]} › … › ${partes.at(-1)}` : partes.join(' › ');
    };
    // En el orden del árbol
    const orden: NotaEnLista[] = [];
    const recorrer = (padreId: string | null) => {
      for (const h of hijas.get(padreId) ?? []) {
        if (fuera.has(h.id)) continue;
        orden.push(h);
        recorrer(h.id);
      }
    };
    recorrer(null);
    return { candidatas: orden, rutaDe };
  }, [notas, aMover.ids]);

  const recientes = useMemo(() => {
    if (!abierta) return [];
    const ids = new Set(leerDestinosRecientes());
    return candidatas.filter((c) => ids.has(c.id));
  }, [abierta, candidatas]);

  const q = normalizarParaBusqueda(consulta);
  const coinciden = q
    ? candidatas.filter((c) => normalizarParaBusqueda(c.titulo).includes(q))
    : candidatas;
  const visibles = coinciden.slice(0, q ? MAXIMO_DE_RESULTADOS : MAXIMO_SIN_BUSCAR);
  const aDestino = (n: NotaEnLista): Destino => ({ id: n.id, titulo: n.titulo, ruta: rutaDe(n) });
  const raiz: Destino = { id: null, titulo: 'Notas', ruta: 'Sin nota madre' };
  const mostrarRaiz = !q || normalizarParaBusqueda('notas raiz sin nota madre').includes(q);

  async function mover(destino: Destino) {
    if (moviendo) return;
    setMoviendo(true);
    const r = await ejecutar(() => moverVariasAccion([...aMover.ids], destino.id));
    setMoviendo(false);
    if (!r) return;
    if (destino.id) recordarDestino(destino.id);
    alCambiar(false);
    setConsulta('');
    if (alMovida) alMovida(destino);
    else toast.success(destino.id ? `Movida a «${destino.titulo}»` : 'Movida a Notas');
  }

  // Flechas para recorrer las opciones desde el buscador
  function alPulsar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const opciones = [
      ...e.currentTarget.querySelectorAll<HTMLButtonElement>('[data-destino]:not(:disabled)'),
    ];
    if (opciones.length === 0) return;
    e.preventDefault();
    const actual = opciones.indexOf(document.activeElement as HTMLButtonElement);
    const siguiente =
      e.key === 'ArrowDown'
        ? opciones[Math.min(actual + 1, opciones.length - 1)]
        : actual <= 0
          ? null
          : opciones[actual - 1];
    if (siguiente) siguiente.focus();
    else e.currentTarget.querySelector<HTMLInputElement>('input')?.focus();
  }

  const opcion = (d: Destino, clave: string, icono: 'raiz' | 'nota' = 'nota') => {
    const aqui = d.id === aMover.padreActual;
    const Icono = icono === 'raiz' ? HomeIcon : FileTextIcon;
    return (
      <li key={clave}>
        <button
          type="button"
          data-destino
          disabled={aqui || moviendo}
          onClick={() => void mover(d)}
          className={cn(
            'rounded-control [@media(hover:hover)]:hover:bg-hundida focus-visible:bg-hundida flex min-h-12 w-full items-center gap-3 px-2 text-left lg:min-h-11',
            aqui && 'opacity-60',
          )}
        >
          <Icono className="text-secundario size-[18px] shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block truncate text-base lg:text-[15px]">{d.titulo}</span>
            {(d.ruta || aqui) && (
              <span className="text-secundario block truncate text-[13px] leading-[18px]">
                {aqui ? 'Está aquí ahora' : d.ruta}
              </span>
            )}
          </span>
        </button>
      </li>
    );
  };

  return (
    <Hoja
      abierta={abierta}
      alCambiar={(a) => {
        if (!a) setConsulta('');
        alCambiar(a);
      }}
      titulo="Mover a…"
      descripcion={aMover.descripcion}
    >
      <div onKeyDown={alPulsar}>
        <div className="relative">
          <SearchIcon
            className="text-secundario pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2"
            aria-hidden
          />
          <input
            data-enfoque
            type="search"
            value={consulta}
            onChange={(e) => setConsulta(e.target.value)}
            placeholder="Buscar una nota"
            aria-label="Buscar la nota de destino"
            autoComplete="off"
            enterKeyHint="search"
            className="border-borde-fuerte bg-lienzo rounded-control focus-visible:outline-acento min-h-11 w-full border pr-3 pl-10 text-base lg:min-h-9 lg:text-[15px]"
          />
        </div>

        {!q && recientes.length > 0 && (
          <section aria-label="Recientes" className="mt-4">
            <h3 className="text-secundario mb-1 px-2 text-[13px] font-semibold">Recientes</h3>
            <ul>{recientes.map((r) => opcion(aDestino(r), `reciente-${r.id}`))}</ul>
          </section>
        )}

        <section aria-label={q ? 'Resultados' : 'Todas las notas'} className="mt-4">
          {!q && <h3 className="text-secundario mb-1 px-2 text-[13px] font-semibold">Todas</h3>}
          <ul>
            {mostrarRaiz && opcion(raiz, 'raiz', 'raiz')}
            {visibles.map((c) => opcion(aDestino(c), c.id))}
          </ul>
          {coinciden.length > visibles.length && (
            <p className="text-secundario mt-2 flex items-center gap-2 px-2 text-[13px]">
              <CornerDownRightIcon className="size-4" aria-hidden />
              Escribe para buscar entre {coinciden.length} notas.
            </p>
          )}
          {q && coinciden.length === 0 && !mostrarRaiz && (
            <p className="text-secundario mt-2 px-2 text-[15px]">Ninguna nota coincide.</p>
          )}
        </section>
      </div>
    </Hoja>
  );
}
