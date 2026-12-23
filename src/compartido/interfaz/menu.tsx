'use client';

import { DropdownMenu } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from './utilidades';

/** Menú de acciones (Radix): se abre desde su botón en 150 ms y se cierra en 100 ms. */
export const Menu = DropdownMenu.Root;
export const DisparadorDeMenu = DropdownMenu.Trigger;

export function ContenidoDeMenu({
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Content>) {
  return (
    <DropdownMenu.Portal>
      <DropdownMenu.Content
        align="end"
        sideOffset={4}
        collisionPadding={8}
        className={cn(
          'border-borde bg-superficie shadow-flotante rounded-panel data-[state=open]:animate-in data-[state=open]:fade-in-0 data-[state=open]:zoom-in-95 data-[state=closed]:animate-out data-[state=closed]:fade-out-0 z-50 min-w-52 origin-(--radix-dropdown-menu-content-transform-origin) border p-1 data-[state=closed]:duration-100 data-[state=open]:duration-150',
          className,
        )}
        {...props}
      />
    </DropdownMenu.Portal>
  );
}

export function OpcionDeMenu({
  peligro,
  className,
  ...props
}: ComponentProps<typeof DropdownMenu.Item> & { peligro?: boolean }) {
  return (
    <DropdownMenu.Item
      className={cn(
        'rounded-control data-highlighted:bg-hundida flex min-h-11 cursor-default items-center gap-3 px-3 outline-none data-disabled:opacity-50 lg:min-h-9 [&_svg]:size-[18px] [&_svg]:shrink-0',
        peligro ? 'text-peligro' : '[&_svg]:text-secundario',
        className,
      )}
      {...props}
    />
  );
}

export const SeparadorDeMenu = () => <DropdownMenu.Separator className="bg-borde my-1 h-px" />;
