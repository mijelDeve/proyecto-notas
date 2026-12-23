'use client';

import type { Editor } from '@tiptap/core';
import { useEditorState } from '@tiptap/react';
import {
  BoldIcon,
  CheckIcon,
  CodeIcon,
  Heading2Icon,
  ImageIcon,
  ItalicIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  Redo2Icon,
  SlashIcon,
  StrikethroughIcon,
  Undo2Icon,
  type LucideIcon,
} from 'lucide-react';
import type { CSSProperties } from 'react';
import { useEspacioDelTeclado } from '@/compartido/interfaz/use-espacio-del-teclado';
import { cn } from '@/compartido/interfaz/utilidades';

type Accion = {
  readonly nombre: string;
  readonly icono: LucideIcon;
  readonly activa?: (e: Editor) => boolean;
  readonly puede?: (e: Editor) => boolean;
  readonly ejecutar: (e: Editor) => void;
};

/**
 * Barra de formato del celular: sube sobre el teclado mientras se escribe (NOTAS.md §9).
 * Los botones no le quitan el foco al editor, así el teclado no se cierra.
 */
export function BarraDeFormato({
  editor,
  visible,
  alPedirEnlace,
  alElegirImagen,
}: {
  editor: Editor;
  visible: boolean;
  alPedirEnlace: () => void;
  alElegirImagen: () => void;
}) {
  const { inset } = useEspacioDelTeclado(visible);
  const acciones: Accion[] = [
    {
      nombre: 'Insertar',
      icono: SlashIcon,
      ejecutar: (e) => e.chain().focus().insertContent('/').run(),
    },
    {
      nombre: 'Negrita',
      icono: BoldIcon,
      activa: (e) => e.isActive('bold'),
      ejecutar: (e) => e.chain().focus().toggleBold().run(),
    },
    {
      nombre: 'Cursiva',
      icono: ItalicIcon,
      activa: (e) => e.isActive('italic'),
      ejecutar: (e) => e.chain().focus().toggleItalic().run(),
    },
    {
      nombre: 'Encabezado',
      icono: Heading2Icon,
      activa: (e) => e.isActive('heading'),
      ejecutar: (e) => e.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      nombre: 'Lista',
      icono: ListIcon,
      activa: (e) => e.isActive('bulletList'),
      ejecutar: (e) => e.chain().focus().toggleBulletList().run(),
    },
    {
      nombre: 'Casillas',
      icono: ListChecksIcon,
      activa: (e) => e.isActive('taskList'),
      ejecutar: (e) => e.chain().focus().toggleTaskList().run(),
    },
    {
      nombre: 'Tachado',
      icono: StrikethroughIcon,
      activa: (e) => e.isActive('strike'),
      ejecutar: (e) => e.chain().focus().toggleStrike().run(),
    },
    {
      nombre: 'Código',
      icono: CodeIcon,
      activa: (e) => e.isActive('code'),
      ejecutar: (e) => e.chain().focus().toggleCode().run(),
    },
    {
      nombre: 'Enlace',
      icono: LinkIcon,
      activa: (e) => e.isActive('link'),
      ejecutar: () => alPedirEnlace(),
    },
    {
      nombre: 'Imagen',
      icono: ImageIcon,
      ejecutar: () => alElegirImagen(),
    },
    {
      nombre: 'Deshacer',
      icono: Undo2Icon,
      puede: (e) => e.can().undo(),
      ejecutar: (e) => e.chain().focus().undo().run(),
    },
    {
      nombre: 'Rehacer',
      icono: Redo2Icon,
      puede: (e) => e.can().redo(),
      ejecutar: (e) => e.chain().focus().redo().run(),
    },
  ];
  // Se vuelve a dibujar solo cuando cambia algo que la barra muestra
  const estado = useEditorState({
    editor,
    selector: ({ editor: e }) =>
      acciones.map((a) => `${a.activa?.(e) ? 1 : 0}${a.puede?.(e) === false ? 0 : 1}`).join(''),
  });

  if (!visible) return null;
  return (
    <div
      role="toolbar"
      aria-label="Formato"
      style={{ '--teclado': `${inset}px` } as CSSProperties}
      className="border-borde bg-superficie fixed inset-x-0 bottom-(--teclado) z-40 flex items-center border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
    >
      <div className="flex min-w-0 flex-1 [scrollbar-width:none] overflow-x-auto overscroll-x-contain">
        {acciones.map((a, i) => {
          const activa = estado[i * 2] === '1';
          const posible = estado[i * 2 + 1] === '1';
          return (
            <button
              key={a.nombre}
              type="button"
              aria-label={a.nombre}
              aria-pressed={a.activa ? activa : undefined}
              disabled={!posible}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => a.ejecutar(editor)}
              className={cn(
                'pulsable text-secundario inline-flex size-11 shrink-0 items-center justify-center disabled:opacity-40',
                activa && 'text-acento',
              )}
            >
              <a.icono className="size-5" aria-hidden />
            </button>
          );
        })}
      </div>
      <button
        type="button"
        aria-label="Terminar de escribir"
        onMouseDown={(e) => e.preventDefault()}
        onClick={() => editor.commands.blur()}
        className="pulsable border-borde text-acento inline-flex h-11 shrink-0 items-center gap-1.5 border-l px-3 text-[15px] font-semibold"
      >
        <CheckIcon className="size-5" aria-hidden />
        Listo
      </button>
    </div>
  );
}
