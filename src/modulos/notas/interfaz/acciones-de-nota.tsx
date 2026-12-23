'use client';

import {
  ArchiveIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  EllipsisIcon,
  FolderInputIcon,
  PlusIcon,
  StarIcon,
  Trash2Icon,
} from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import {
  ContenidoDeMenu,
  DisparadorDeMenu,
  Menu,
  OpcionDeMenu,
  SeparadorDeMenu,
} from '@/compartido/interfaz/menu';
import { cn } from '@/compartido/interfaz/utilidades';
import {
  archivarAccion,
  cambiarOrdenAccion,
  desarchivarAccion,
  deshacerEliminacionAccion,
  eliminarAccion,
  marcarFavoritaAccion,
} from './acciones';
import { MoverNota } from './mover-nota';
import type { NotaEnLista } from './vista';

const DURACION_DESHACER = 6000;

export type NotaConAcciones = {
  readonly id: string;
  readonly titulo: string;
  readonly padreId: string | null;
  readonly enInbox: boolean;
  readonly favorita: boolean;
};

const yLasQueContiene = (n: number) =>
  n === 0 ? '' : n === 1 ? ' y la nota que contiene' : ` y las ${n} notas que contiene`;

/** Favorita, «Mover a…», ordenar, archivar y eliminar (con aviso si contiene otras notas). */
export function AccionesDeNota({
  nota,
  enArbol,
  descendientes,
  lugar,
  notas,
  alCrearNotaDentro,
}: {
  nota: NotaConAcciones;
  enArbol: boolean;
  descendientes: number;
  lugar: { indice: number; total: number } | null;
  notas: readonly NotaEnLista[];
  alCrearNotaDentro: () => void;
}) {
  const router = useRouter();
  const [favorita, setFavorita] = useState(nota.favorita);
  const [moviendo, setMoviendo] = useState(false);
  const [confirmando, setConfirmando] = useState<'archivar' | 'eliminar' | null>(null);
  const destinoAlSalir = nota.enInbox
    ? '/inbox'
    : nota.padreId
      ? `/notas/${nota.padreId}`
      : '/notas';

  async function cambiarFavorita() {
    const nueva = !favorita;
    setFavorita(nueva);
    if (!(await ejecutar(() => marcarFavoritaAccion(nota.id, nueva)))) setFavorita(!nueva);
  }

  async function archivar() {
    setConfirmando(null);
    const r = await ejecutar(() => archivarAccion(nota.id));
    if (!r) return;
    router.push(destinoAlSalir);
    toast.success(r.valor.cantidad > 1 ? `Archivadas ${r.valor.cantidad} notas` : 'Archivada', {
      duration: DURACION_DESHACER,
      action: {
        label: 'Deshacer',
        onClick: () => void ejecutar(() => desarchivarAccion(nota.id)),
      },
    });
  }

  async function eliminar() {
    setConfirmando(null);
    const r = await ejecutar(() => eliminarAccion(nota.id));
    if (!r) return;
    router.push(destinoAlSalir);
    toast.success(
      r.valor.cantidad > 1 ? `${r.valor.cantidad} notas en la papelera` : 'En la papelera',
      {
        duration: DURACION_DESHACER,
        action: {
          label: 'Deshacer',
          onClick: () => void ejecutar(() => deshacerEliminacionAccion(r.valor.eliminacionId)),
        },
      },
    );
  }

  const ordenar = (direccion: 'arriba' | 'abajo') =>
    void ejecutar(() => cambiarOrdenAccion(nota.id, direccion));

  return (
    <>
      <button
        type="button"
        aria-pressed={favorita}
        aria-label="Favorita"
        title={favorita ? 'Quitar de favoritas' : 'Agregar a favoritas'}
        onClick={() => void cambiarFavorita()}
        className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida inline-flex size-11 shrink-0 items-center justify-center lg:size-9"
      >
        <StarIcon
          className={cn('size-[18px]', favorita && 'text-aviso fill-current')}
          aria-hidden
        />
      </button>
      <Menu>
        <DisparadorDeMenu
          aria-label="Acciones de la nota"
          className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida data-[state=open]:bg-hundida -mr-2 inline-flex size-11 shrink-0 items-center justify-center lg:size-9"
        >
          <EllipsisIcon className="size-5" aria-hidden />
        </DisparadorDeMenu>
        <ContenidoDeMenu>
          {enArbol && (
            <OpcionDeMenu onSelect={alCrearNotaDentro}>
              <PlusIcon aria-hidden />
              Nueva nota dentro
            </OpcionDeMenu>
          )}
          <OpcionDeMenu onSelect={() => setMoviendo(true)}>
            <FolderInputIcon aria-hidden />
            Mover a…
          </OpcionDeMenu>
          {lugar && lugar.total > 1 && (
            <>
              <OpcionDeMenu disabled={lugar.indice === 0} onSelect={() => ordenar('arriba')}>
                <ArrowUpIcon aria-hidden />
                Subir
              </OpcionDeMenu>
              <OpcionDeMenu
                disabled={lugar.indice === lugar.total - 1}
                onSelect={() => ordenar('abajo')}
              >
                <ArrowDownIcon aria-hidden />
                Bajar
              </OpcionDeMenu>
            </>
          )}
          <SeparadorDeMenu />
          <OpcionDeMenu
            onSelect={() => (descendientes > 0 ? setConfirmando('archivar') : void archivar())}
          >
            <ArchiveIcon aria-hidden />
            Archivar
          </OpcionDeMenu>
          <OpcionDeMenu
            peligro
            onSelect={() => (descendientes > 0 ? setConfirmando('eliminar') : void eliminar())}
          >
            <Trash2Icon aria-hidden />
            Eliminar
          </OpcionDeMenu>
        </ContenidoDeMenu>
      </Menu>

      <MoverNota
        abierta={moviendo}
        alCambiar={setMoviendo}
        mover={{
          ids: [nota.id],
          padreActual: nota.enInbox ? undefined : nota.padreId,
          descripcion:
            descendientes > 0 ? `«${nota.titulo}» y lo que contiene.` : `«${nota.titulo}»`,
        }}
        notas={notas}
      />

      <Dialogo
        abierto={confirmando !== null}
        alCambiar={(a) => !a && setConfirmando(null)}
        titulo={
          confirmando === 'archivar'
            ? `¿Archivar «${nota.titulo}»${yLasQueContiene(descendientes)}?`
            : `¿Eliminar «${nota.titulo}»${yLasQueContiene(descendientes)}?`
        }
        descripcion={
          confirmando === 'archivar'
            ? 'Dejarán de aparecer en el árbol. Puedes restaurarlas desde Archivo.'
            : 'Irán a la papelera. Puedes restaurarlas durante 30 días.'
        }
        pie={
          <>
            <CerrarDialogo asChild>
              <Boton>Cancelar</Boton>
            </CerrarDialogo>
            <Boton
              variante={confirmando === 'eliminar' ? 'peligro' : 'principal'}
              onClick={() => void (confirmando === 'archivar' ? archivar() : eliminar())}
            >
              {confirmando === 'archivar' ? 'Archivar' : 'Eliminar'}
            </Boton>
          </>
        }
      />
    </>
  );
}
