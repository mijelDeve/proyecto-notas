import { Slot } from 'radix-ui';
import type { ComponentProps } from 'react';
import { cn } from './utilidades';

const VARIANTES = {
  principal: 'bg-acento text-acento-texto border-acento hover:brightness-110',
  secundario: 'bg-superficie text-texto border-borde-fuerte [@media(hover:hover)]:hover:bg-hundida',
  fantasma:
    'border-transparent text-secundario [@media(hover:hover)]:hover:bg-hundida hover:text-texto',
  peligro: 'bg-superficie text-peligro border-borde-fuerte [@media(hover:hover)]:hover:bg-hundida',
} as const;

const TAMANOS = {
  normal: 'min-h-11 px-4 text-[15px] lg:min-h-9 lg:px-3 lg:text-sm',
  icono: 'size-11 lg:size-9 justify-center',
} as const;

export type PropsDeBoton = ComponentProps<'button'> & {
  variante?: keyof typeof VARIANTES;
  tamano?: keyof typeof TAMANOS;
  /** Renderiza el hijo (por ejemplo, un Link) con el aspecto de botón. */
  comoHijo?: boolean;
};

export function Boton({
  variante = 'secundario',
  tamano = 'normal',
  comoHijo,
  className,
  type,
  ...props
}: PropsDeBoton) {
  const Componente = comoHijo ? Slot.Root : 'button';
  return (
    <Componente
      type={comoHijo ? undefined : (type ?? 'button')}
      className={cn(
        'pulsable rounded-control inline-flex shrink-0 items-center gap-2 border font-medium whitespace-nowrap select-none disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-[18px] [&_svg]:shrink-0',
        VARIANTES[variante],
        TAMANOS[tamano],
        className,
      )}
      {...props}
    />
  );
}
