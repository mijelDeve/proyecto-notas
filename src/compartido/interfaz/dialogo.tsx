'use client';

import { Dialog } from 'radix-ui';
import type { ReactNode } from 'react';
import { cn } from './utilidades';

type PropsDeDialogo = {
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
  titulo: string;
  descripcion?: ReactNode;
  children?: ReactNode;
  /** Botones, en orden de lectura: el principal al final. */
  pie: ReactNode;
  /** Para un aviso que no se debe cerrar sin elegir (un conflicto). */
  obligatorio?: boolean;
};

/** Diálogo centrado para confirmar o decidir. Entra en 150 ms y sale en 100 ms. */
export function Dialogo({
  abierto,
  alCambiar,
  titulo,
  descripcion,
  children,
  pie,
  obligatorio,
}: PropsDeDialogo) {
  const impedir = (evento: Event) => {
    if (obligatorio) evento.preventDefault();
  };
  return (
    <Dialog.Root open={abierto} onOpenChange={alCambiar}>
      <Dialog.Portal>
        <Dialog.Overlay className="bg-velo data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 fixed inset-0 z-50 data-[state=closed]:duration-100 data-[state=open]:duration-150" />
        <Dialog.Content
          onEscapeKeyDown={impedir}
          onPointerDownOutside={impedir}
          onInteractOutside={impedir}
          className={cn(
            'border-borde bg-superficie text-texto shadow-flotante rounded-panel fixed top-1/2 left-1/2 z-50 w-[calc(100%-2.5rem)] max-w-[440px] -translate-x-1/2 -translate-y-1/2 border p-5 outline-none lg:p-6',
            'data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 data-[state=closed]:duration-100 data-[state=open]:duration-150',
          )}
        >
          <Dialog.Title className="text-lg leading-6 font-semibold text-balance">
            {titulo}
          </Dialog.Title>
          <Dialog.Description
            asChild={typeof descripcion !== 'string'}
            className={descripcion ? 'text-secundario mt-2 text-[15px] leading-[22px]' : 'sr-only'}
          >
            {typeof descripcion === 'string' || !descripcion ? (
              (descripcion ?? titulo)
            ) : (
              <div>{descripcion}</div>
            )}
          </Dialog.Description>
          {children}
          <div className="mt-5 flex flex-col-reverse gap-2 sm:flex-row sm:flex-wrap sm:justify-end">
            {pie}
          </div>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export const CerrarDialogo = Dialog.Close;
