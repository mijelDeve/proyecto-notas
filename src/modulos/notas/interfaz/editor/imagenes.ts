'use client';

import type { Editor } from '@tiptap/core';
import FileHandler from '@tiptap/extension-file-handler';
import Image from '@tiptap/extension-image';
import { toast } from 'sonner';
import { TIPOS_DE_IMAGEN, adjuntoDeLaDireccion, subirImagen } from '@/modulos/adjuntos';

/** Para el selector de archivos. */
export const TIPOS_ACEPTADOS = Object.keys(TIPOS_DE_IMAGEN).join(',');

/**
 * Imagen como bloque. Al pegar HTML solo se aceptan las imágenes de esta aplicación: una
 * imagen de otro sitio (o en `data:`) se descarta, porque las imágenes viven en el volumen propio.
 */
const ImagenPropia = Image.extend({
  parseHTML() {
    return [
      {
        tag: 'img[src]',
        getAttrs: (el) => (adjuntoDeLaDireccion(el.getAttribute('src') ?? '') ? null : false),
      },
    ];
  },
}).configure({
  inline: false,
  allowBase64: false,
  HTMLAttributes: { loading: 'lazy', decoding: 'async' },
});

/** Texto alternativo inicial: el nombre del archivo sin extensión. */
const textoAlternativo = (nombre: string) => nombre.replace(/\.[^.]+$/, '').trim() || 'Imagen';

/**
 * Sube las imágenes una por una y las inserta donde se soltaron, o en el cursor. El texto
 * nunca espera a la subida: se puede seguir escribiendo.
 */
export async function insertarImagenes(
  editor: Editor,
  notaId: string,
  archivos: readonly File[],
  posicion?: number,
) {
  if (!editor.isEditable) return;
  let donde = posicion;
  for (const archivo of archivos) {
    const aviso = toast.loading(`Subiendo «${archivo.name}»…`);
    const r = await subirImagen(notaId, archivo);
    if (!r.ok) {
      toast.error(r.mensaje, { id: aviso });
      continue;
    }
    toast.dismiss(aviso);
    if (editor.isDestroyed) return;
    const imagen = {
      type: 'image',
      attrs: { src: r.direccion, alt: textoAlternativo(archivo.name) },
    };
    if (donde === undefined) {
      editor.chain().focus().insertContent(imagen).run();
    } else {
      const antes = editor.state.doc.content.size;
      editor.chain().insertContentAt(Math.min(donde, antes), imagen).run();
      // La siguiente va detrás de la que se acaba de insertar
      donde = Math.min(donde, antes) + (editor.state.doc.content.size - antes);
    }
  }
}

/** Extensiones de imagen de una nota: pegar y soltar archivos suben a esa nota. */
export function extensionesDeImagen(notaId: string) {
  return [
    ImagenPropia,
    FileHandler.configure({
      onPaste: (editor, archivos) => void insertarImagenes(editor, notaId, archivos),
      onDrop: (editor, archivos, posicion) =>
        void insertarImagenes(editor, notaId, archivos, posicion),
    }),
  ];
}
