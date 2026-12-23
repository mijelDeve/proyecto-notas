'use client';

import { SearchIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useRef, useState, useTransition, type KeyboardEvent } from 'react';

/** Espera tras la última tecla antes de buscar. */
const ESPERA = 250;

/**
 * Campo de búsqueda. La consulta vive en la dirección (`/buscar?q=…`), así que se puede
 * recargar, volver atrás o guardar como favorito.
 */
export function Buscador({
  consulta,
  incluirArchivo,
}: {
  consulta: string;
  incluirArchivo: boolean;
}) {
  const router = useRouter();
  const [valor, setValor] = useState(consulta);
  // Se marca enseguida; la dirección cambia cuando termina la navegación
  const [archivo, setArchivo] = useState(incluirArchivo);
  const [buscando, iniciar] = useTransition();
  const temporizador = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const campo = useRef<HTMLInputElement>(null);

  useEffect(() => () => clearTimeout(temporizador.current), []);

  function ir(q: string, archivo: boolean) {
    clearTimeout(temporizador.current);
    const params = new URLSearchParams();
    if (q.trim()) params.set('q', q.trim());
    if (archivo) params.set('archivo', '1');
    const destino = params.size ? `/buscar?${params}` : '/buscar';
    iniciar(() => router.replace(destino, { scroll: false }));
  }

  // Flecha abajo: del campo a los resultados, y entre ellos
  function alPulsar(e: KeyboardEvent<HTMLDivElement>) {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const enlaces = [...document.querySelectorAll<HTMLAnchorElement>('[data-resultado]')];
    if (enlaces.length === 0) return;
    const actual = enlaces.indexOf(document.activeElement as HTMLAnchorElement);
    e.preventDefault();
    if (e.key === 'ArrowDown') enlaces[Math.min(actual + 1, enlaces.length - 1)]?.focus();
    else if (actual <= 0) campo.current?.focus();
    else enlaces[actual - 1]?.focus();
  }

  return (
    <div onKeyDown={alPulsar} className="contents">
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          ir(valor, archivo);
        }}
      >
        <div className="relative">
          <SearchIcon
            className="text-secundario pointer-events-none absolute top-1/2 left-3 size-[18px] -translate-y-1/2"
            aria-hidden
          />
          <input
            ref={campo}
            data-buscador
            type="search"
            // La búsqueda se abre para escribir
            autoFocus
            value={valor}
            onChange={(e) => {
              const q = e.target.value;
              setValor(q);
              clearTimeout(temporizador.current);
              temporizador.current = setTimeout(() => ir(q, archivo), ESPERA);
            }}
            placeholder="Buscar en títulos y texto"
            aria-label="Buscar"
            aria-describedby="estado-de-busqueda"
            autoComplete="off"
            enterKeyHint="search"
            className="border-borde-fuerte bg-superficie rounded-control focus-visible:outline-acento min-h-12 w-full border pr-3 pl-10 text-base lg:min-h-11"
          />
        </div>
        <div className="mt-2 flex min-h-11 items-center justify-between gap-3">
          <label className="flex min-h-11 cursor-pointer items-center gap-2 text-[15px]">
            <input
              type="checkbox"
              checked={archivo}
              onChange={(e) => {
                setArchivo(e.target.checked);
                ir(valor, e.target.checked);
              }}
              className="accent-acento size-[18px]"
            />
            Incluir el archivo
          </label>
          <span id="estado-de-busqueda" aria-live="polite" className="text-secundario text-[13px]">
            {buscando ? 'Buscando…' : ''}
          </span>
        </div>
      </form>
    </div>
  );
}
