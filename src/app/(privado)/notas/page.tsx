import { ArchiveIcon, ChevronRightIcon, Settings2Icon, Trash2Icon } from 'lucide-react';
import Link from 'next/link';
import { notas } from '@/composicion/contenedor';
import { BotonNuevaNota, ListaDeNotas, paraLista } from '@/modulos/notas';

export const metadata = { title: 'Notas' };

const enlace =
  'text-texto [@media(hover:hover)]:hover:bg-hundida -mx-2 flex min-h-12 items-center gap-3 px-2 text-base lg:min-h-11 lg:text-[15px]';

/** Primer nivel del árbol. En el celular, desde aquí se recorre nivel por nivel. */
export default async function PaginaDeNotas() {
  const arbol = (await notas.obtenerArbol()).map(paraLista);
  const raiz = arbol.filter((n) => n.padreId === null);
  const favoritas = arbol.filter((n) => n.favorita);

  return (
    <div className="mx-auto max-w-[68ch]">
      <div className="mb-4 flex items-center justify-between gap-3">
        <h1 className="text-[22px] leading-7 font-semibold">Notas</h1>
        <BotonNuevaNota />
      </div>

      {favoritas.length > 0 && (
        <section aria-labelledby="favoritas" className="mb-8">
          <h2 id="favoritas" className="text-secundario mb-1 text-[13px] font-semibold">
            Favoritas
          </h2>
          <ListaDeNotas notas={favoritas} etiqueta="Favoritas" />
        </section>
      )}

      <section aria-labelledby="todas">
        <h2 id="todas" className="text-secundario mb-1 text-[13px] font-semibold">
          Todas
        </h2>
        {raiz.length > 0 ? (
          <ListaDeNotas notas={raiz} etiqueta="Notas" />
        ) : (
          <p className="text-secundario border-borde border-t pt-3 text-[15px]">
            Todavía no hay notas. Crea una o mueve aquí algo del inbox.
          </p>
        )}
      </section>

      <ul className="divide-borde border-borde mt-10 divide-y border-y lg:hidden">
        <li>
          <Link href="/archivo" className={enlace}>
            <ArchiveIcon className="text-secundario size-[18px]" aria-hidden />
            <span className="flex-1">Archivo</span>
            <ChevronRightIcon className="text-tenue size-4" aria-hidden />
          </Link>
        </li>
        <li>
          <Link href="/papelera" className={enlace}>
            <Trash2Icon className="text-secundario size-[18px]" aria-hidden />
            <span className="flex-1">Papelera</span>
            <ChevronRightIcon className="text-tenue size-4" aria-hidden />
          </Link>
        </li>
        <li>
          <Link href="/ajustes" className={enlace}>
            <Settings2Icon className="text-secundario size-[18px]" aria-hidden />
            <span className="flex-1">Ajustes</span>
            <ChevronRightIcon className="text-tenue size-4" aria-hidden />
          </Link>
        </li>
      </ul>
    </div>
  );
}
