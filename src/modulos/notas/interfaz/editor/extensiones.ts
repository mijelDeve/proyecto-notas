'use client';

import type { Extensions } from '@tiptap/core';
import { TaskItem, TaskList } from '@tiptap/extension-list';
import { Placeholder } from '@tiptap/extensions';
import StarterKit from '@tiptap/starter-kit';

/** Solo http, https y mailto: un enlace pegado con otro esquema (javascript:, data:) no se acepta. */
const ESQUEMAS_PERMITIDOS = /^(https?:|mailto:)/i;

export const esEnlaceValido = (url: string) => ESQUEMAS_PERMITIDOS.test(url.trim());

/**
 * Bloques y marcas de NOTAS.md §9. Pegar conserva la estructura y descarta los estilos ajenos:
 * el esquema no tiene colores, fuentes ni tamaños, así que ProseMirror los ignora.
 */
export function extensionesDelEditor(extra: Extensions): Extensions {
  return [
    StarterKit.configure({
      heading: { levels: [1, 2, 3] },
      link: {
        openOnClick: false,
        autolink: true,
        defaultProtocol: 'https',
        protocols: ['http', 'https', 'mailto'],
        isAllowedUri: (url, ctx) => ctx.defaultValidate(url) && esEnlaceValido(url),
        HTMLAttributes: { rel: 'noopener noreferrer nofollow', target: '_blank' },
      },
      // El cursor al soltar se pinta con el acento
      dropcursor: { color: 'var(--acento)', width: 2 },
    }),
    TaskList,
    TaskItem.configure({
      nested: true,
      a11y: {
        checkboxLabel: (nodo, marcada) =>
          `${marcada ? 'Hecho' : 'Pendiente'}: ${nodo.textContent || 'casilla vacía'}`,
      },
    }),
    Placeholder.configure({
      placeholder: ({ editor }) => (editor.isEmpty ? 'Escribe o pulsa / para insertar' : ''),
      showOnlyCurrent: true,
    }),
    ...extra,
  ];
}
