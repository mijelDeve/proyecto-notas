'use client';

import { ChevronRightIcon } from 'lucide-react';
import Link from 'next/link';
import { Fragment } from 'react';
import { ContenidoDeMenu, DisparadorDeMenu, Menu, OpcionDeMenu } from '@/compartido/interfaz/menu';

type Paso = { readonly id: string; readonly titulo: string };

const enlace =
  'text-secundario [@media(hover:hover)]:hover:text-texto rounded-control block max-w-[9rem] truncate py-2 text-[13px] leading-[18px] lg:max-w-[14rem]';

/**
 * Dónde está la nota: «Trabajo › Clientes». Con más de dos niveles abrevia los del medio
 * («Trabajo › … › Acme») y los ofrece en un menú.
 */
export function RutaDeNota({ ruta, enInbox }: { ruta: readonly Paso[]; enInbox: boolean }) {
  const raiz = enInbox ? { href: '/inbox', titulo: 'Inbox' } : { href: '/notas', titulo: 'Notas' };
  const primero = ruta[0];
  const ultimo = ruta.at(-1);
  const medio = ruta.slice(1, -1);

  const separador = <ChevronRightIcon className="text-tenue size-3.5 shrink-0" aria-hidden />;
  const paso = (p: Paso) => (
    <li className="min-w-0">
      <Link href={`/notas/${p.id}`} className={enlace} title={p.titulo}>
        {p.titulo}
      </Link>
    </li>
  );

  return (
    <nav aria-label="Ruta" className="min-w-0">
      <ol className="flex min-w-0 items-center gap-1">
        {!primero ? (
          <li className="min-w-0">
            <Link href={raiz.href} className={enlace}>
              {raiz.titulo}
            </Link>
          </li>
        ) : (
          <>
            {paso(primero)}
            {medio.length > 0 && (
              <>
                {separador}
                <li>
                  <Menu>
                    <DisparadorDeMenu
                      aria-label={`${medio.length} niveles más`}
                      className="text-secundario [@media(hover:hover)]:hover:bg-hundida rounded-control px-1.5 py-2 text-[13px] leading-[18px]"
                    >
                      …
                    </DisparadorDeMenu>
                    <ContenidoDeMenu align="start">
                      {medio.map((p) => (
                        <OpcionDeMenu key={p.id} asChild>
                          <Link href={`/notas/${p.id}`}>
                            <span className="truncate">{p.titulo}</span>
                          </Link>
                        </OpcionDeMenu>
                      ))}
                    </ContenidoDeMenu>
                  </Menu>
                </li>
              </>
            )}
            {ultimo && ultimo !== primero && (
              <Fragment>
                {separador}
                {paso(ultimo)}
              </Fragment>
            )}
          </>
        )}
      </ol>
    </nav>
  );
}
