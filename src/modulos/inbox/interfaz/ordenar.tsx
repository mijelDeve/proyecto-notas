'use client';

import {
  ArchiveIcon,
  ArrowLeftIcon,
  FolderInputIcon,
  SkipForwardIcon,
  Trash2Icon,
  Undo2Icon,
  type LucideIcon,
} from 'lucide-react';
import Link from 'next/link';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { cn } from '@/compartido/interfaz/utilidades';
import {
  archivarAccion,
  desarchivarAccion,
  deshacerEliminacionAccion,
  devolverAlInboxAccion,
  eliminarAccion,
  MoverNota,
  type NotaEnLista,
} from '@/modulos/notas';

export type CapturaParaOrdenar = {
  readonly id: string;
  readonly texto: string;
  readonly cuando: string;
  readonly fechaCompleta: string;
};

const sinCambios = () => () => undefined;

type Hecho = {
  readonly id: string;
  readonly deshacer: () => Promise<boolean>;
  /** El aviso con «Deshacer», que se cierra si se deshace con la tecla. */
  readonly aviso?: string;
};

let avisos = 0;

const DURACION_DESHACER = 6000;

/** ¿La tecla iba a un campo, un menú o un diálogo? Entonces no es un atajo de «Ordenar». */
function escribiendoEnOtroLado(e: KeyboardEvent) {
  const el = e.target as HTMLElement | null;
  return (
    !!el?.closest(
      'input, textarea, select, [contenteditable="true"], [role="dialog"], [role="menu"]',
    ) || !!document.querySelector('[role="dialog"]')
  );
}

/**
 * «Ordenar»: una captura a la vez, de la más antigua a la más nueva (NOTAS.md §8). Cada acción
 * tiene botón y tecla y se puede deshacer. Sin rachas ni felicitaciones: solo cuántas quedan.
 */
export function OrdenarInbox({
  capturas,
  arbol,
}: {
  capturas: readonly CapturaParaOrdenar[];
  arbol: readonly NotaEnLista[];
}) {
  // Lo resuelto se oculta enseguida, antes de que el servidor responda
  const [ocultas, setOcultas] = useState<ReadonlySet<string>>(new Set());
  const [omitidas, setOmitidas] = useState<readonly string[]>([]);
  const [historial, setHistorial] = useState<readonly Hecho[]>([]);
  const [moviendo, setMoviendo] = useState(false);
  // Las teclas funcionan cuando la página ya se hidrató: lo marca `data-listo`
  const listo = useSyncExternalStore(
    sinCambios,
    () => true,
    () => false,
  );

  const pendientes = capturas.filter((c) => !ocultas.has(c.id));
  const porRevisar = pendientes.filter((c) => !omitidas.includes(c.id));
  const actual = porRevisar[0];

  const ocultar = (id: string, si: boolean) =>
    setOcultas((antes) => {
      const siguiente = new Set(antes);
      if (si) siguiente.add(id);
      else siguiente.delete(id);
      return siguiente;
    });

  function registrar(datos: Omit<Hecho, 'aviso'>, aviso: string | null) {
    const hecho: Hecho = aviso ? { ...datos, aviso: `ordenar-${++avisos}` } : datos;
    setHistorial((h) => [...h, hecho]);
    if (aviso) {
      toast(aviso, {
        id: hecho.aviso,
        duration: DURACION_DESHACER,
        action: { label: 'Deshacer', onClick: () => void deshacer(hecho) },
      });
    }
  }

  async function deshacer(hecho: Hecho | undefined) {
    if (!hecho) return;
    setHistorial((h) => h.filter((x) => x !== hecho));
    if (hecho.aviso) toast.dismiss(hecho.aviso);
    if (await hecho.deshacer()) ocultar(hecho.id, false);
  }

  async function archivar(id: string) {
    ocultar(id, true);
    const r = await ejecutar(() => archivarAccion(id));
    if (!r) return ocultar(id, false);
    registrar(
      { id, deshacer: async () => !!(await ejecutar(() => desarchivarAccion(id))) },
      'Archivada',
    );
  }

  async function eliminar(id: string) {
    ocultar(id, true);
    const r = await ejecutar(() => eliminarAccion(id));
    if (!r) return ocultar(id, false);
    registrar(
      {
        id,
        deshacer: async () =>
          !!(await ejecutar(() => deshacerEliminacionAccion(r.valor.eliminacionId))),
      },
      'En la papelera',
    );
  }

  function omitir(id: string) {
    setOmitidas((o) => [...o, id]);
    registrar(
      {
        id,
        deshacer: async () => {
          setOmitidas((o) => o.filter((x) => x !== id));
          return true;
        },
      },
      null,
    );
  }

  // Teclas: M, A, E, S y Z (o Ctrl/Cmd + Z) para deshacer. Sin animación: es para ir rápido.
  useEffect(() => {
    function alPulsar(e: KeyboardEvent) {
      if (e.altKey || escribiendoEnOtroLado(e)) return;
      const tecla = e.key.toLowerCase();
      const conModificador = e.ctrlKey || e.metaKey;
      if (tecla === 'z' && !e.shiftKey) {
        e.preventDefault();
        void deshacer(historial.at(-1));
        return;
      }
      if (conModificador || !actual) return;
      const acciones: Record<string, () => void> = {
        m: () => setMoviendo(true),
        a: () => void archivar(actual.id),
        e: () => void eliminar(actual.id),
        s: () => omitir(actual.id),
      };
      const accion = acciones[tecla];
      if (accion) {
        e.preventDefault();
        accion();
      }
    }
    window.addEventListener('keydown', alPulsar);
    return () => window.removeEventListener('keydown', alPulsar);
  });

  return (
    <div className="mx-auto max-w-[68ch]" data-listo={listo}>
      <div className="flex min-h-11 items-center gap-2">
        <Boton variante="fantasma" tamano="icono" comoHijo>
          <Link href="/inbox" aria-label="Volver al inbox">
            <ArrowLeftIcon aria-hidden />
          </Link>
        </Boton>
        <h1 className="text-[22px] leading-7 font-semibold">Ordenar</h1>
        <p role="status" className="text-secundario cifras ml-auto text-[13px]">
          {pendientes.length === 0
            ? 'No queda nada'
            : pendientes.length === 1
              ? 'Queda 1'
              : `Quedan ${pendientes.length}`}
        </p>
        {historial.length > 0 && (
          <Boton variante="fantasma" onClick={() => void deshacer(historial.at(-1))}>
            <Undo2Icon aria-hidden />
            Deshacer
            <Tecla>Z</Tecla>
          </Boton>
        )}
      </div>

      {actual ? (
        <>
          <article
            aria-label="Captura por ordenar"
            className="border-borde mt-4 border-t pt-5 pb-48 lg:pb-8"
          >
            <p className="text-[17px] leading-7 break-words whitespace-pre-line">{actual.texto}</p>
            <p className="text-secundario cifras mt-3 flex flex-wrap items-center gap-x-3 text-[13px] leading-[18px]">
              <time title={actual.fechaCompleta}>Capturada {actual.cuando}</time>
              <Link
                href={`/notas/${actual.id}`}
                className="text-acento min-h-11 content-center underline underline-offset-3 lg:min-h-0"
              >
                Abrir para editar
              </Link>
            </p>
          </article>

          <div
            role="toolbar"
            aria-label="Acciones para esta captura"
            className="border-borde bg-lienzo fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 grid grid-cols-4 gap-1 border-t px-2 py-2 lg:static lg:flex lg:flex-wrap lg:gap-2 lg:border-t-0 lg:bg-transparent lg:p-0"
          >
            <Accion icono={FolderInputIcon} tecla="M" onClick={() => setMoviendo(true)}>
              Mover
            </Accion>
            <Accion icono={ArchiveIcon} tecla="A" onClick={() => void archivar(actual.id)}>
              Archivar
            </Accion>
            <Accion icono={Trash2Icon} tecla="E" peligro onClick={() => void eliminar(actual.id)}>
              Eliminar
            </Accion>
            <Accion icono={SkipForwardIcon} tecla="S" onClick={() => omitir(actual.id)}>
              Omitir
            </Accion>
          </div>

          <MoverNota
            abierta={moviendo}
            alCambiar={setMoviendo}
            mover={{
              ids: [actual.id],
              padreActual: undefined,
              descripcion: 'La captura sale del inbox y queda dentro de la nota que elijas.',
            }}
            notas={arbol}
            alMovida={(destino) => {
              const id = actual.id;
              ocultar(id, true);
              registrar(
                { id, deshacer: async () => !!(await ejecutar(() => devolverAlInboxAccion([id]))) },
                destino.id ? `Movida a «${destino.titulo}»` : 'Movida a Notas',
              );
            }}
          />
        </>
      ) : pendientes.length > 0 ? (
        <div className="border-borde mt-4 border-t pt-5">
          <p className="text-[17px] leading-7">
            {omitidas.length === 1
              ? 'Queda 1 que omitiste.'
              : `Quedan ${pendientes.length} que omitiste.`}
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Boton variante="principal" onClick={() => setOmitidas([])}>
              Revisarlas otra vez
            </Boton>
            <Boton comoHijo>
              <Link href="/inbox">Volver al inbox</Link>
            </Boton>
          </div>
        </div>
      ) : (
        <div className="border-borde mt-4 border-t pt-5">
          <p className="text-[17px] leading-7">Nada por ordenar.</p>
          <div className="mt-4">
            <Boton comoHijo>
              <Link href="/inbox">Volver al inbox</Link>
            </Boton>
          </div>
        </div>
      )}
    </div>
  );
}

function Tecla({ children }: { children: string }) {
  return (
    <kbd className="border-borde text-secundario hidden rounded-[4px] border px-1 font-sans text-[12px] leading-4 font-semibold lg:inline">
      {children}
    </kbd>
  );
}

function Accion({
  icono: Icono,
  tecla,
  peligro,
  onClick,
  children,
}: {
  icono: LucideIcon;
  tecla: string;
  peligro?: boolean;
  onClick: () => void;
  children: string;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-keyshortcuts={tecla}
      className={cn(
        'pulsable rounded-control [@media(hover:hover)]:hover:bg-hundida lg:border-borde-fuerte lg:bg-superficie flex min-h-14 flex-col items-center justify-center gap-0.5 text-[13px] font-semibold lg:min-h-9 lg:flex-row lg:gap-2 lg:border lg:px-3 lg:text-sm',
        peligro ? 'text-peligro' : 'text-texto',
      )}
    >
      <Icono className="size-5 lg:size-[18px]" aria-hidden />
      {children}
      <Tecla>{tecla}</Tecla>
    </button>
  );
}
