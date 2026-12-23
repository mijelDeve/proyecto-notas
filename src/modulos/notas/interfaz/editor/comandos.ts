'use client';

import type { Editor, Range } from '@tiptap/core';
import {
  CodeIcon,
  FileTextIcon,
  Heading1Icon,
  Heading2Icon,
  Heading3Icon,
  ImageIcon,
  LinkIcon,
  ListChecksIcon,
  ListIcon,
  ListOrderedIcon,
  MinusIcon,
  PilcrowIcon,
  QuoteIcon,
  type LucideIcon,
} from 'lucide-react';

/** Lo que el editor no puede hacer solo: crear una nota hija y pedir la dirección de un enlace. */
export type AccionesDelEditor = {
  crearNotaDentro: () => void;
  pedirEnlace: () => void;
  elegirImagen: () => void;
};

export type Comando = {
  readonly id: string;
  readonly titulo: string;
  readonly pista?: string;
  readonly icono: LucideIcon;
  /** Palabras extra para filtrar, sin tildes. */
  readonly claves: string;
  readonly ejecutar: (editor: Editor, rango: Range, acciones: AccionesDelEditor) => void;
};

const cadena = (editor: Editor, rango: Range) => editor.chain().focus().deleteRange(rango);

/** Menú `/` (NOTAS.md §9). */
export const COMANDOS: readonly Comando[] = [
  {
    id: 'texto',
    titulo: 'Texto',
    icono: PilcrowIcon,
    claves: 'parrafo texto normal',
    ejecutar: (e, r) => cadena(e, r).setParagraph().run(),
  },
  {
    id: 'h1',
    titulo: 'Título 1',
    pista: '#',
    icono: Heading1Icon,
    claves: 'titulo encabezado h1',
    ejecutar: (e, r) => cadena(e, r).setHeading({ level: 1 }).run(),
  },
  {
    id: 'h2',
    titulo: 'Título 2',
    pista: '##',
    icono: Heading2Icon,
    claves: 'titulo encabezado h2 subtitulo',
    ejecutar: (e, r) => cadena(e, r).setHeading({ level: 2 }).run(),
  },
  {
    id: 'h3',
    titulo: 'Título 3',
    pista: '###',
    icono: Heading3Icon,
    claves: 'titulo encabezado h3',
    ejecutar: (e, r) => cadena(e, r).setHeading({ level: 3 }).run(),
  },
  {
    id: 'lista',
    titulo: 'Lista',
    pista: '-',
    icono: ListIcon,
    claves: 'lista vinetas puntos',
    ejecutar: (e, r) => cadena(e, r).toggleBulletList().run(),
  },
  {
    id: 'numerada',
    titulo: 'Lista numerada',
    pista: '1.',
    icono: ListOrderedIcon,
    claves: 'lista numerada ordenada numeros',
    ejecutar: (e, r) => cadena(e, r).toggleOrderedList().run(),
  },
  {
    id: 'casillas',
    titulo: 'Casillas',
    pista: '[]',
    icono: ListChecksIcon,
    claves: 'casillas tareas checklist pendientes',
    ejecutar: (e, r) => cadena(e, r).toggleTaskList().run(),
  },
  {
    id: 'cita',
    titulo: 'Cita',
    pista: '>',
    icono: QuoteIcon,
    claves: 'cita quote',
    ejecutar: (e, r) => cadena(e, r).toggleBlockquote().run(),
  },
  {
    id: 'codigo',
    titulo: 'Bloque de código',
    pista: '```',
    icono: CodeIcon,
    claves: 'codigo code bloque',
    ejecutar: (e, r) => cadena(e, r).toggleCodeBlock().run(),
  },
  {
    id: 'separador',
    titulo: 'Separador',
    pista: '---',
    icono: MinusIcon,
    claves: 'separador linea divisor',
    ejecutar: (e, r) => cadena(e, r).setHorizontalRule().run(),
  },
  {
    id: 'enlace',
    titulo: 'Enlace',
    icono: LinkIcon,
    claves: 'enlace link url',
    ejecutar: (e, r, a) => {
      cadena(e, r).run();
      a.pedirEnlace();
    },
  },
  {
    id: 'imagen',
    titulo: 'Imagen',
    pista: 'JPG, PNG, WebP o GIF',
    icono: ImageIcon,
    claves: 'imagen foto figura archivo subir',
    ejecutar: (e, r, a) => {
      cadena(e, r).run();
      a.elegirImagen();
    },
  },
  {
    id: 'nota',
    titulo: 'Nota',
    pista: 'dentro de esta',
    icono: FileTextIcon,
    claves: 'nota pagina subnota hija dentro',
    ejecutar: (e, r, a) => {
      cadena(e, r).run();
      a.crearNotaDentro();
    },
  },
];

const normalizar = (t: string) => t.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase();

export function filtrarComandos(consulta: string): Comando[] {
  const q = normalizar(consulta.trim());
  if (q === '') return [...COMANDOS];
  return COMANDOS.filter((c) => normalizar(`${c.titulo} ${c.claves}`).includes(q));
}
