'use client';

import { ArchiveRestoreIcon, EllipsisIcon, Trash2Icon } from 'lucide-react';
import Link from 'next/link';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { ContenidoDeMenu, DisparadorDeMenu, Menu, OpcionDeMenu } from '@/compartido/interfaz/menu';
import {
  desarchivarAccion,
  deshacerEliminacionAccion,
  eliminarAccion,
  eliminarDefinitivamenteAccion,
} from './acciones';

export type FilaDeArchivo = {
  readonly id: string;
  readonly titulo: string;
  readonly cuando: string;
  readonly fechaCompleta: string;
};

export type FilaDePapelera = FilaDeArchivo & {
  readonly eliminacionId: string;
  readonly cantidad: number;
  /** Fecha en que se borra para siempre. */
  readonly seBorra: string;
};

const avisoDeRestauracion = (aLaRaiz: boolean) =>
  aLaRaiz ? 'Restaurada en Notas: su nota madre ya no está disponible' : 'Restaurada';

function Fila({
  titulo,
  id,
  meta,
  children,
}: {
  titulo: string;
  id: string;
  meta: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <li className="flex min-h-16 items-center gap-3 py-2">
      <div className="min-w-0 flex-1">
        <Link
          href={`/notas/${id}`}
          className="block truncate text-base lg:text-[15px] [@media(hover:hover)]:hover:underline"
        >
          {titulo}
        </Link>
        <p className="text-secundario cifras mt-0.5 text-[13px] leading-[18px]">{meta}</p>
      </div>
      {children}
    </li>
  );
}

export function ListaDeArchivo({ notas }: { notas: readonly FilaDeArchivo[] }) {
  if (notas.length === 0) {
    return <p className="text-secundario mt-6 text-[15px]">No hay notas archivadas.</p>;
  }
  return (
    <ul aria-label="Notas archivadas" className="divide-borde border-borde mt-4 divide-y border-y">
      {notas.map((n) => (
        <Fila
          key={n.id}
          id={n.id}
          titulo={n.titulo}
          meta={<time title={n.fechaCompleta}>Archivada {n.cuando}</time>}
        >
          <Boton
            onClick={async () => {
              const r = await ejecutar(() => desarchivarAccion(n.id));
              if (r) toast.success(avisoDeRestauracion(r.valor.aLaRaiz));
            }}
          >
            <ArchiveRestoreIcon aria-hidden />
            <span className="max-sm:sr-only">Restaurar</span>
          </Boton>
          <Menu>
            <DisparadorDeMenu
              aria-label={`Más acciones para «${n.titulo}»`}
              className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida -mr-2 inline-flex size-11 shrink-0 items-center justify-center lg:size-9"
            >
              <EllipsisIcon className="size-5" aria-hidden />
            </DisparadorDeMenu>
            <ContenidoDeMenu>
              <OpcionDeMenu
                peligro
                onSelect={async () => {
                  const r = await ejecutar(() => eliminarAccion(n.id));
                  if (!r) return;
                  toast.success('En la papelera', {
                    action: {
                      label: 'Deshacer',
                      onClick: () =>
                        void ejecutar(() => deshacerEliminacionAccion(r.valor.eliminacionId)),
                    },
                  });
                }}
              >
                <Trash2Icon aria-hidden />
                Eliminar
              </OpcionDeMenu>
            </ContenidoDeMenu>
          </Menu>
        </Fila>
      ))}
    </ul>
  );
}

export function ListaDePapelera({ grupos }: { grupos: readonly FilaDePapelera[] }) {
  const [borrando, setBorrando] = useState<FilaDePapelera | null>(null);

  async function borrar(grupo: FilaDePapelera) {
    setBorrando(null);
    const r = await ejecutar(() => eliminarDefinitivamenteAccion(grupo.eliminacionId));
    if (r) toast.success('Eliminada definitivamente');
  }

  if (grupos.length === 0) {
    return <p className="text-secundario mt-6 text-[15px]">La papelera está vacía.</p>;
  }
  return (
    <>
      <ul aria-label="En la papelera" className="divide-borde border-borde mt-4 divide-y border-y">
        {grupos.map((g) => (
          <Fila
            key={g.eliminacionId}
            id={g.id}
            titulo={g.titulo}
            meta={
              <>
                <time title={g.fechaCompleta}>Eliminada {g.cuando}</time>
                {g.cantidad > 1 && ` · ${g.cantidad} notas`} · se borra el {g.seBorra}
              </>
            }
          >
            <Boton
              onClick={async () => {
                const r = await ejecutar(() => deshacerEliminacionAccion(g.eliminacionId));
                if (r) toast.success(avisoDeRestauracion(r.valor.aLaRaiz));
              }}
            >
              <ArchiveRestoreIcon aria-hidden />
              <span className="max-sm:sr-only">Restaurar</span>
            </Boton>
            <Menu>
              <DisparadorDeMenu
                aria-label={`Más acciones para «${g.titulo}»`}
                className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida -mr-2 inline-flex size-11 shrink-0 items-center justify-center lg:size-9"
              >
                <EllipsisIcon className="size-5" aria-hidden />
              </DisparadorDeMenu>
              <ContenidoDeMenu>
                <OpcionDeMenu peligro onSelect={() => setBorrando(g)}>
                  <Trash2Icon aria-hidden />
                  Eliminar definitivamente
                </OpcionDeMenu>
              </ContenidoDeMenu>
            </Menu>
          </Fila>
        ))}
      </ul>
      <Dialogo
        abierto={borrando !== null}
        alCambiar={(a) => !a && setBorrando(null)}
        titulo={
          borrando
            ? `¿Eliminar definitivamente «${borrando.titulo}»${
                borrando.cantidad > 1 ? ` y ${borrando.cantidad - 1} notas más` : ''
              }?`
            : ''
        }
        descripcion="No se puede deshacer."
        pie={
          <>
            <CerrarDialogo asChild>
              <Boton>Cancelar</Boton>
            </CerrarDialogo>
            <Boton variante="peligro" onClick={() => borrando && void borrar(borrando)}>
              Eliminar definitivamente
            </Boton>
          </>
        }
      />
    </>
  );
}
