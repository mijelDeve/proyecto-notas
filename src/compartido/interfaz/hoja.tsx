'use client';

import { XIcon } from 'lucide-react';
import { Dialog } from 'radix-ui';
import { useRef, type CSSProperties, type ReactNode } from 'react';
import { useDeslizarParaCerrar } from './use-deslizar-para-cerrar';
import { useEspacioDelTeclado } from './use-espacio-del-teclado';
import { cn } from './utilidades';

type PropsDeHoja = {
  abierta: boolean;
  alCambiar: (abierta: boolean) => void;
  titulo: string;
  descripcion?: string;
  children: ReactNode;
  /** Acciones: siempre visibles, también con el teclado abierto. */
  pie?: ReactNode;
};

/**
 * Formularios: panel inferior en el móvil (se cierra deslizando hacia abajo) y panel lateral
 * desde 1024 px. Un formulario nuevo marca su primer campo con `data-enfoque`. Entra en 220 ms con la curva de los paneles de iOS y sale más rápido.
 */
export function Hoja({ abierta, alCambiar, titulo, descripcion, children, pie }: PropsDeHoja) {
  const { inset, height } = useEspacioDelTeclado(abierta);
  const contenido = useRef<HTMLDivElement>(null);
  // Sin Dialog.Trigger, Radix no sabe a dónde devolver el foco: se recuerda quién abrió la hoja
  const origen = useRef<HTMLElement | null>(null);
  const deslizar = useDeslizarParaCerrar(contenido, () => alCambiar(false));
  const estilo = {
    '--teclado': `${inset}px`,
    ...(height !== null && { '--alto-visible': `${height}px` }),
  } as CSSProperties;

  return (
    <Dialog.Root open={abierta} onOpenChange={alCambiar}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-velo data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=open]:animate-in data-[state=open]:fade-in-0 fixed inset-0 z-50 data-[state=closed]:duration-150 data-[state=open]:duration-200" />
        <Dialog.Content
          ref={contenido}
          style={estilo}
          onOpenAutoFocus={(evento) => {
            origen.current =
              document.activeElement instanceof HTMLElement ? document.activeElement : null;
            // Radix enfocaría el botón «Cerrar»; en un formulario nuevo, el foco va al primer campo
            const campo = contenido.current?.querySelector<HTMLElement>('[data-enfoque]');
            if (campo) {
              evento.preventDefault();
              campo.focus();
            }
          }}
          onCloseAutoFocus={(evento) => {
            evento.preventDefault();
            const activo = document.activeElement;
            // Si la persona ya enfocó otra cosa (por ejemplo, tocó fuera), no se le quita el foco
            if (activo && activo !== document.body && !contenido.current?.contains(activo)) return;
            if (origen.current?.isConnected) origen.current.focus();
          }}
          className={cn(
            'border-borde bg-superficie text-texto shadow-flotante fixed z-50 flex flex-col outline-none',
            // Móvil: panel inferior por encima del teclado
            'rounded-t-hoja inset-x-0 bottom-(--teclado) max-h-[calc(var(--alto-visible,100dvh)-0.75rem)] border-t',
            'ease-panel data-[state=closed]:animate-out data-[state=closed]:slide-out-to-bottom data-[state=open]:animate-in data-[state=open]:slide-in-from-bottom data-[state=closed]:duration-180 data-[state=open]:duration-220',
            // Escritorio: panel lateral a la derecha
            'lg:data-[state=closed]:slide-out-to-right lg:data-[state=closed]:slide-out-to-bottom-0 lg:data-[state=open]:slide-in-from-right lg:data-[state=open]:slide-in-from-bottom-0 lg:inset-y-0 lg:right-0 lg:bottom-0 lg:left-auto lg:max-h-none lg:w-[440px] lg:rounded-none lg:border-t-0 lg:border-l',
          )}
        >
          <div
            {...deslizar}
            className="relative flex shrink-0 touch-none items-start justify-between gap-2 px-4 pt-5 pb-2 select-none lg:touch-auto lg:px-6 lg:pt-6 lg:select-auto"
          >
            <span
              aria-hidden
              className="bg-borde absolute top-2 left-1/2 h-1 w-10 -translate-x-1/2 rounded-full lg:hidden"
            />
            <div className="min-w-0 pt-2">
              <Dialog.Title className="text-lg leading-6 font-semibold">{titulo}</Dialog.Title>
              <Dialog.Description
                className={descripcion ? 'text-secundario mt-0.5 text-sm' : 'sr-only'}
              >
                {descripcion ?? titulo}
              </Dialog.Description>
            </div>
            <Dialog.Close
              aria-label="Cerrar"
              className="pulsable text-secundario [@media(hover:hover)]:hover:bg-hundida -mr-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full"
            >
              <XIcon className="size-5" />
            </Dialog.Close>
          </div>
          <div className="min-h-0 flex-auto overflow-y-auto overscroll-contain px-4 py-3 lg:px-6">
            {children}
          </div>
          {pie && (
            <div className="border-borde flex shrink-0 flex-wrap items-center gap-2 border-t px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] lg:px-6 lg:pb-5">
              {pie}
            </div>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
