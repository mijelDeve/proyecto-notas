import { ArchiveIcon, FileTextIcon, InboxIcon } from 'lucide-react';
import Link from 'next/link';
import type { Fragmento } from '../dominio/busqueda';

export type ResultadoEnVista = {
  readonly id: string;
  readonly titulo: string;
  readonly donde: 'inbox' | 'arbol' | 'archivada';
  readonly ruta: readonly string[];
  readonly fragmento: Fragmento | null;
  readonly cuando: string;
  readonly fechaCompleta: string;
};

const ICONOS = { inbox: InboxIcon, arbol: FileTextIcon, archivada: ArchiveIcon };

function dondeEsta(r: ResultadoEnVista) {
  const ruta = r.ruta.length > 2 ? `${r.ruta[0]} › … › ${r.ruta.at(-1)}` : r.ruta.join(' › ');
  if (r.donde === 'inbox') return 'Inbox';
  if (r.donde === 'archivada') return ruta ? `Archivo · ${ruta}` : 'Archivo';
  return ruta || 'Notas';
}

/** Resultados con su lugar y un fragmento con la coincidencia marcada (NOTAS.md §10). */
export function ResultadosDeBusqueda({
  resultados,
  hayMas,
}: {
  resultados: readonly ResultadoEnVista[];
  hayMas: boolean;
}) {
  return (
    <>
      <ul aria-label="Resultados" className="divide-borde border-borde divide-y border-y">
        {resultados.map((r) => {
          const Icono = ICONOS[r.donde];
          return (
            <li key={r.id}>
              <Link
                href={`/notas/${r.id}`}
                data-resultado
                className="[@media(hover:hover)]:hover:bg-hundida focus-visible:bg-hundida -mx-2 flex gap-3 px-2 py-3 outline-none"
              >
                <Icono className="text-secundario mt-0.5 size-[18px] shrink-0" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-base font-semibold lg:text-[15px]">
                    {r.titulo}
                  </span>
                  <span className="text-secundario cifras block truncate text-[13px] leading-[18px]">
                    {dondeEsta(r)} · <time title={r.fechaCompleta}>{r.cuando}</time>
                  </span>
                  {r.fragmento && (r.fragmento.coincidencia || r.fragmento.antes !== r.titulo) && (
                    <span className="mt-1 line-clamp-2 block text-[15px] leading-[22px]">
                      {r.fragmento.antes}
                      {r.fragmento.coincidencia && (
                        <mark className="bg-acento-suave text-texto rounded-[2px] font-semibold">
                          {r.fragmento.coincidencia}
                        </mark>
                      )}
                      {r.fragmento.despues}
                    </span>
                  )}
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
      {hayMas && (
        <p className="text-secundario mt-3 text-[13px]">
          Se muestran los primeros {resultados.length}. Escribe algo más para afinar.
        </p>
      )}
    </>
  );
}
