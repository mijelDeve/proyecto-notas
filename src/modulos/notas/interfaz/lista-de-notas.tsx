import { FileTextIcon, StarIcon } from 'lucide-react';
import Link from 'next/link';
import type { NotaEnLista } from './vista';

/** Filas de notas que abren cada una. Sin tarjetas: filas separadas por una línea. */
export function ListaDeNotas({
  notas,
  etiqueta,
}: {
  notas: readonly NotaEnLista[];
  etiqueta: string;
}) {
  return (
    <ul aria-label={etiqueta} className="divide-borde border-borde divide-y border-y">
      {notas.map((n) => (
        <li key={n.id}>
          <Link
            href={`/notas/${n.id}`}
            className="[@media(hover:hover)]:hover:bg-hundida -mx-2 flex min-h-12 items-center gap-3 rounded-none px-2 text-base lg:min-h-11 lg:text-[15px]"
          >
            <FileTextIcon className="text-secundario size-[18px] shrink-0" aria-hidden />
            <span className="min-w-0 flex-1 truncate">{n.titulo}</span>
            {n.favorita && (
              <StarIcon className="text-secundario size-4 shrink-0" aria-label="Favorita" />
            )}
          </Link>
        </li>
      ))}
    </ul>
  );
}
