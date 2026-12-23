'use client';

import { Extension, type Editor, type Range } from '@tiptap/core';
import Suggestion from '@tiptap/suggestion';
import { useEffect, useRef, useSyncExternalStore } from 'react';
import { cn } from '@/compartido/interfaz/utilidades';
import { filtrarComandos, type AccionesDelEditor, type Comando } from './comandos';

/** Estado del menú `/`. Lo escribe la extensión de Tiptap y lo lee el componente de React. */
type EstadoDelMenu = {
  readonly abierto: boolean;
  readonly comandos: readonly Comando[];
  readonly indice: number;
  readonly rect: DOMRect | null;
  readonly elegir: ((comando: Comando) => void) | null;
};

const CERRADO: EstadoDelMenu = {
  abierto: false,
  comandos: [],
  indice: 0,
  rect: null,
  elegir: null,
};

/** Un almacén por editor (puede haber varios en la página en el futuro). */
export function crearMenuDeComandos() {
  let estado = CERRADO;
  let acciones: AccionesDelEditor = {
    crearNotaDentro: () => undefined,
    pedirEnlace: () => undefined,
    elegirImagen: () => undefined,
  };
  const fijarAcciones = (nuevas: AccionesDelEditor) => {
    acciones = nuevas;
  };
  const oyentes = new Set<() => void>();
  const publicar = (cambio: Partial<EstadoDelMenu>) => {
    estado = { ...estado, ...cambio };
    oyentes.forEach((o) => o());
  };

  const extension = Extension.create({
    name: 'menuDeComandos',
    addProseMirrorPlugins() {
      return [
        Suggestion<Comando, Comando>({
          editor: this.editor,
          char: '/',
          // Solo al inicio de un bloque o después de un espacio, para no estorbar en «y/o» o URLs
          allowedPrefixes: [' '],
          items: ({ query }) => filtrarComandos(query),
          command: ({ editor, range, props }: { editor: Editor; range: Range; props: Comando }) =>
            props.ejecutar(editor, range, acciones),
          render: () => ({
            onStart: (p) =>
              publicar({
                abierto: true,
                comandos: p.items,
                indice: 0,
                rect: p.clientRect?.() ?? null,
                elegir: (c) => p.command(c),
              }),
            onUpdate: (p) =>
              publicar({
                comandos: p.items,
                indice: 0,
                rect: p.clientRect?.() ?? null,
                elegir: (c) => p.command(c),
              }),
            onExit: () => publicar(CERRADO),
            onKeyDown: ({ event }) => {
              if (!estado.abierto) return false;
              const total = estado.comandos.length;
              if (event.key === 'ArrowDown' && total > 0) {
                publicar({ indice: (estado.indice + 1) % total });
                return true;
              }
              if (event.key === 'ArrowUp' && total > 0) {
                publicar({ indice: (estado.indice - 1 + total) % total });
                return true;
              }
              if (event.key === 'Enter' || event.key === 'Tab') {
                const elegido = estado.comandos[estado.indice];
                if (!elegido) return false;
                estado.elegir?.(elegido);
                return true;
              }
              if (event.key === 'Escape') {
                publicar(CERRADO);
                return true;
              }
              return false;
            },
          }),
        }),
      ];
    },
  });

  const suscribir = (o: () => void) => {
    oyentes.add(o);
    return () => oyentes.delete(o);
  };

  function MenuDeComandos() {
    const e = useSyncExternalStore(
      suscribir,
      () => estado,
      () => CERRADO,
    );
    const lista = useRef<HTMLDivElement>(null);
    useEffect(() => {
      lista.current?.querySelector('[aria-selected="true"]')?.scrollIntoView({ block: 'nearest' });
    }, [e.indice]);
    if (!e.abierto || !e.rect) return null;
    // Debajo del cursor; si no cabe, encima
    const alto = 320;
    const abajo = e.rect.bottom + 6 + alto < window.innerHeight;
    const izquierda = Math.max(8, Math.min(e.rect.left, window.innerWidth - 288));
    return (
      <div
        ref={lista}
        role="listbox"
        id="menu-de-comandos"
        aria-label="Insertar"
        style={{
          left: izquierda,
          ...(abajo ? { top: e.rect.bottom + 6 } : { bottom: window.innerHeight - e.rect.top + 6 }),
        }}
        className="border-borde bg-superficie shadow-flotante rounded-panel animate-in fade-in-0 fixed z-50 max-h-80 w-[280px] overflow-y-auto overscroll-contain border p-1 duration-150"
      >
        {e.comandos.length === 0 ? (
          <p className="text-secundario px-3 py-2 text-[14px]">Nada coincide</p>
        ) : (
          e.comandos.map((c, i) => (
            <div
              key={c.id}
              role="option"
              aria-selected={i === e.indice}
              // No le quita el foco al editor
              onMouseDown={(ev) => {
                ev.preventDefault();
                e.elegir?.(c);
              }}
              className={cn(
                'rounded-control flex min-h-11 cursor-pointer items-center gap-3 px-2.5 text-[15px] lg:min-h-9',
                i === e.indice && 'bg-acento-suave',
              )}
            >
              <c.icono className="text-secundario size-[18px] shrink-0" aria-hidden />
              <span className="flex-1">{c.titulo}</span>
              {c.pista && <span className="text-tenue text-[13px]">{c.pista}</span>}
            </div>
          ))
        )}
      </div>
    );
  }

  return { extension, MenuDeComandos, fijarAcciones };
}
