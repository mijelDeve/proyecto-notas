'use client';

import {
  ArchiveIcon,
  CheckSquareIcon,
  CloudOffIcon,
  EllipsisIcon,
  FolderInputIcon,
  ListOrderedIcon,
  Trash2Icon,
  XIcon,
} from 'lucide-react';
import Link from 'next/link';
import { DropdownMenu } from 'radix-ui';
import { useState, useTransition } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { ejecutar as ejecutarYAvisar } from '@/compartido/interfaz/ejecutar';
import { cn } from '@/compartido/interfaz/utilidades';
import {
  archivarAccion,
  archivarVariasAccion,
  desarchivarAccion,
  desarchivarVariasAccion,
  deshacerEliminacionAccion,
  deshacerEliminacionesAccion,
  devolverAlInboxAccion,
  eliminarAccion,
  eliminarVariasAccion,
  MoverNota,
  type NotaEnLista,
  type Respuesta,
} from '@/modulos/notas';
import {
  quitarDeLaCola,
  useEnLinea,
  usePendientes,
  type CapturaPendiente,
} from './cola-de-capturas';
import { recuperarTexto } from './eventos';

export type FilaDelInbox = {
  readonly id: string;
  readonly texto: string;
  /** «hace 5 min», calculado en el servidor con la zona de la aplicación. */
  readonly cuando: string;
  readonly fechaCompleta: string;
};

const SIN_CONEXION = 'No se pudo completar. Revisa la conexión e inténtalo de nuevo.';
const DURACION_DESHACER = 6000;

/** Ejecuta una acción y avisa del error; devuelve el valor solo si salió bien. */
async function ejecutar<T>(accion: () => Promise<Respuesta<T>>): Promise<T | null> {
  try {
    const r = await accion();
    if (r.ok) return r.valor;
    toast.error(r.mensaje);
  } catch {
    toast.error(SIN_CONEXION);
  }
  return null;
}

/** Tras sacar una fila, el foco pasa a la siguiente (o al campo de captura si no quedan). */
function enfocarDespues(indice: number) {
  setTimeout(() => {
    const filas = document.querySelectorAll<HTMLElement>('[data-acciones-de-fila]');
    const siguiente = filas[Math.min(indice, filas.length - 1)];
    (siguiente ?? document.querySelector<HTMLElement>('[data-enfoque]'))?.focus();
  }, 50);
}

export function ListaDelInbox({
  notas,
  arbol,
}: {
  notas: readonly FilaDelInbox[];
  arbol: readonly NotaEnLista[];
}) {
  const [seleccionando, setSeleccionando] = useState(false);
  const [seleccion, setSeleccion] = useState<ReadonlySet<string>>(new Set());
  const [moviendo, setMoviendo] = useState(false);
  // Solo lo que sigue en la lista (otra pestaña pudo ordenar algo)
  const elegidas = notas.filter((n) => seleccion.has(n.id)).map((n) => n.id);

  const terminar = () => {
    setSeleccionando(false);
    setSeleccion(new Set());
  };
  const alternar = (id: string) =>
    setSeleccion((antes) => {
      const siguiente = new Set(antes);
      if (!siguiente.delete(id)) siguiente.add(id);
      return siguiente;
    });
  const cuantas = (n: number, una: string, varias: string) => (n === 1 ? una : `${n} ${varias}`);

  async function archivarElegidas() {
    const ids = elegidas;
    if (!(await ejecutarYAvisar(() => archivarVariasAccion(ids)))) return;
    terminar();
    toast(cuantas(ids.length, 'Archivada', 'archivadas'), {
      duration: DURACION_DESHACER,
      action: {
        label: 'Deshacer',
        onClick: () => void ejecutarYAvisar(() => desarchivarVariasAccion(ids)),
      },
    });
  }

  async function eliminarElegidas() {
    const ids = elegidas;
    const r = await ejecutarYAvisar(() => eliminarVariasAccion(ids));
    if (!r) return;
    terminar();
    toast(cuantas(ids.length, 'Enviada a la papelera', 'en la papelera'), {
      duration: DURACION_DESHACER,
      action: {
        label: 'Deshacer',
        onClick: () =>
          void ejecutarYAvisar(() => deshacerEliminacionesAccion(r.valor.eliminaciones)),
      },
    });
  }

  const pendientes = usePendientes();
  const enLinea = useEnLinea();
  const enServidor = new Set(notas.map((n) => n.id));
  // Una captura enviada puede seguir en la cola un instante: no se muestra dos veces
  const porEnviar = pendientes.filter((p) => !enServidor.has(p.id));
  const total = notas.length + porEnviar.length;

  return (
    <section aria-labelledby="titulo-lista" className="mt-4 lg:mt-6">
      {seleccionando ? (
        <div
          role="toolbar"
          aria-label="Acciones para las seleccionadas"
          className="border-borde bg-lienzo sticky top-0 z-20 -mx-1 flex flex-wrap items-center gap-1 border-b px-1 py-1.5"
        >
          <p
            id="titulo-lista"
            role="status"
            className="cifras mr-auto pl-1 text-[15px] font-semibold"
          >
            {elegidas.length === 0
              ? 'Elige capturas'
              : cuantas(elegidas.length, '1 seleccionada', 'seleccionadas')}
          </p>
          <Boton
            variante="fantasma"
            disabled={elegidas.length === 0}
            onClick={() => setMoviendo(true)}
          >
            <FolderInputIcon aria-hidden />
            <span className="max-sm:sr-only">Mover</span>
          </Boton>
          <Boton
            variante="fantasma"
            disabled={elegidas.length === 0}
            onClick={() => void archivarElegidas()}
          >
            <ArchiveIcon aria-hidden />
            <span className="max-sm:sr-only">Archivar</span>
          </Boton>
          <Boton
            variante="fantasma"
            className="text-peligro"
            disabled={elegidas.length === 0}
            onClick={() => void eliminarElegidas()}
          >
            <Trash2Icon aria-hidden />
            <span className="max-sm:sr-only">Eliminar</span>
          </Boton>
          <Boton variante="fantasma" onClick={terminar}>
            <XIcon aria-hidden />
            <span className="max-sm:sr-only">Cancelar</span>
          </Boton>
        </div>
      ) : (
        <div className="flex min-h-11 flex-wrap items-center gap-2">
          <h2
            id="titulo-lista"
            className="text-secundario cifras mr-auto text-[13px] leading-[18px]"
          >
            {total === 0 ? 'Nada por ordenar' : `${total} por ordenar`}
          </h2>
          {notas.length > 0 && (
            <>
              <Boton variante="fantasma" onClick={() => setSeleccionando(true)}>
                <CheckSquareIcon aria-hidden />
                <span className="max-sm:sr-only">Seleccionar</span>
              </Boton>
              <Boton comoHijo>
                <Link href="/inbox/ordenar">
                  <ListOrderedIcon aria-hidden />
                  Ordenar
                </Link>
              </Boton>
            </>
          )}
        </div>
      )}
      <MoverNota
        abierta={moviendo}
        alCambiar={setMoviendo}
        mover={{
          ids: elegidas,
          padreActual: undefined,
          descripcion:
            elegidas.length === 1
              ? 'La captura sale del inbox.'
              : `Las ${elegidas.length} capturas salen del inbox.`,
        }}
        notas={arbol}
        alMovida={(destino) => {
          const ids = elegidas;
          terminar();
          toast(`${cuantas(ids.length, 'Movida', 'movidas')} a «${destino.titulo}»`, {
            duration: DURACION_DESHACER,
            action: {
              label: 'Deshacer',
              onClick: () => void ejecutarYAvisar(() => devolverAlInboxAccion(ids)),
            },
          });
        }}
      />
      {!enLinea && (
        <p role="status" className="text-aviso mt-2 flex items-start gap-2 text-[14px] leading-5">
          <CloudOffIcon className="mt-0.5 size-4 shrink-0" aria-hidden />
          Sin conexión. Lo que captures se enviará al volver.
        </p>
      )}
      {total === 0 ? (
        <p className="text-secundario border-borde mt-3 border-t pt-4">
          Lo que captures aparece aquí, de lo más nuevo a lo más antiguo.
        </p>
      ) : (
        <ul className="border-borde mt-3 border-t">
          {!seleccionando &&
            porEnviar.map((p) => <FilaPendiente key={p.id} captura={p} enLinea={enLinea} />)}
          {notas.map((n, i) => (
            <FilaGuardada
              key={n.id}
              nota={n}
              indice={porEnviar.length + i}
              seleccion={
                seleccionando
                  ? { marcada: seleccion.has(n.id), alternar: () => alternar(n.id) }
                  : null
              }
            />
          ))}
        </ul>
      )}
    </section>
  );
}

function Texto({ children }: { children: string }) {
  return (
    <p className="line-clamp-3 text-[17px] leading-[26px] break-words whitespace-pre-line">
      {children}
    </p>
  );
}

function FilaPendiente({ captura, enLinea }: { captura: CapturaPendiente; enLinea: boolean }) {
  return (
    <li className="border-borde border-b py-3">
      <Texto>{captura.texto}</Texto>
      {captura.rechazo ? (
        <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1">
          <p role="alert" className="text-peligro text-[13px] leading-[18px]">
            No se guardó: {captura.rechazo}
          </p>
          <button
            type="button"
            className="text-acento min-h-11 text-[14px] font-semibold underline-offset-4 hover:underline lg:min-h-8"
            onClick={async () => {
              recuperarTexto(captura.texto);
              await quitarDeLaCola(captura.id);
            }}
          >
            Volver a editar
          </button>
        </div>
      ) : (
        <p className="text-secundario mt-1 flex items-center gap-3 text-[13px] leading-[18px]">
          {captura.intentada || !enLinea ? (
            <span className="text-aviso inline-flex items-center gap-1 font-semibold">
              <CloudOffIcon className="size-4" aria-hidden />
              Por enviar
            </span>
          ) : (
            <span>Guardando…</span>
          )}
        </p>
      )}
    </li>
  );
}

function FilaGuardada({
  nota,
  indice,
  seleccion,
}: {
  nota: FilaDelInbox;
  indice: number;
  seleccion: { marcada: boolean; alternar: () => void } | null;
}) {
  const [ocupada, iniciar] = useTransition();

  const archivar = () =>
    iniciar(async () => {
      const r = await ejecutar(() => archivarAccion(nota.id));
      if (!r) return;
      enfocarDespues(indice);
      toast('Archivada', {
        duration: DURACION_DESHACER,
        action: {
          label: 'Deshacer',
          onClick: () => void ejecutar(() => desarchivarAccion(nota.id)),
        },
      });
    });

  const eliminar = () =>
    iniciar(async () => {
      const r = await ejecutar(() => eliminarAccion(nota.id));
      if (!r) return;
      enfocarDespues(indice);
      toast('Enviada a la papelera', {
        duration: DURACION_DESHACER,
        action: {
          label: 'Deshacer',
          onClick: () => void ejecutar(() => deshacerEliminacionAccion(r.eliminacionId)),
        },
      });
    });

  return (
    <li
      aria-busy={ocupada || undefined}
      className={cn(
        'border-borde flex items-start gap-2 border-b py-3 lg:px-1',
        ocupada && 'opacity-60',
      )}
    >
      {seleccion && (
        <input
          type="checkbox"
          id={`elegir-${nota.id}`}
          checked={seleccion.marcada}
          onChange={seleccion.alternar}
          className="accent-acento mt-1 size-5 shrink-0 cursor-pointer"
        />
      )}
      <div className="min-w-0 flex-1">
        {seleccion ? (
          <label htmlFor={`elegir-${nota.id}`} className="block cursor-pointer">
            <Texto>{nota.texto}</Texto>
          </label>
        ) : (
          <Link
            href={`/notas/${nota.id}`}
            className="rounded-control focus-visible:outline-acento [@media(hover:hover)]:hover:decoration-borde-fuerte block [@media(hover:hover)]:hover:underline"
          >
            <Texto>{nota.texto}</Texto>
          </Link>
        )}
        <p className="text-secundario cifras mt-1 text-[13px] leading-[18px]">
          <time title={nota.fechaCompleta}>{nota.cuando}</time>
        </p>
      </div>
      {!seleccion && (
        <DropdownMenu.Root>
          <DropdownMenu.Trigger
            data-acciones-de-fila
            aria-label="Acciones de la captura"
            className="pulsable text-secundario rounded-control [@media(hover:hover)]:hover:bg-hundida data-[state=open]:bg-hundida -mr-2 inline-flex size-11 shrink-0 items-center justify-center lg:size-9"
          >
            <EllipsisIcon className="size-5" aria-hidden />
          </DropdownMenu.Trigger>
          <DropdownMenu.Portal>
            <DropdownMenu.Content
              align="end"
              sideOffset={4}
              className="border-borde bg-superficie shadow-flotante rounded-panel data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 z-50 min-w-48 origin-(--radix-dropdown-menu-content-transform-origin) border p-1 data-[state=closed]:duration-100 data-[state=open]:duration-150"
            >
              <DropdownMenu.Item
                onSelect={archivar}
                className="rounded-control data-highlighted:bg-hundida flex min-h-11 cursor-default items-center gap-3 px-3 outline-none lg:min-h-9"
              >
                <ArchiveIcon className="text-secundario size-[18px]" aria-hidden />
                Archivar
              </DropdownMenu.Item>
              <DropdownMenu.Item
                onSelect={eliminar}
                className="rounded-control data-highlighted:bg-hundida text-peligro flex min-h-11 cursor-default items-center gap-3 px-3 outline-none lg:min-h-9"
              >
                <Trash2Icon className="size-[18px]" aria-hidden />
                Eliminar
              </DropdownMenu.Item>
            </DropdownMenu.Content>
          </DropdownMenu.Portal>
        </DropdownMenu.Root>
      )}
    </li>
  );
}
