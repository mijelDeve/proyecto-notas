'use client';

import type { Editor } from '@tiptap/core';
import { useState } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { CerrarDialogo, Dialogo } from '@/compartido/interfaz/dialogo';
import { esEnlaceValido } from './extensiones';

/** Pide la dirección de un enlace. Con texto seleccionado lo enlaza; sin selección inserta la dirección. */
export function DialogoDeEnlace({
  editor,
  abierto,
  alCambiar,
}: {
  editor: Editor | null;
  abierto: boolean;
  alCambiar: (abierto: boolean) => void;
}) {
  const actual = (editor?.getAttributes('link').href as string | undefined) ?? '';
  const [error, setError] = useState<string | null>(null);

  function aplicar(formulario: FormData) {
    if (!editor) return;
    let url = String(formulario.get('url') ?? '').trim();
    if (url === '') {
      editor.chain().focus().extendMarkRange('link').unsetLink().run();
      alCambiar(false);
      return;
    }
    if (!/^[a-z]+:/i.test(url))
      url = url.includes('@') && !url.includes('/') ? `mailto:${url}` : `https://${url}`;
    if (!esEnlaceValido(url)) {
      setError('Usa una dirección que empiece con http, https o mailto.');
      return;
    }
    const { empty } = editor.state.selection;
    if (empty && !editor.isActive('link')) {
      editor
        .chain()
        .focus()
        .insertContent({ type: 'text', text: url, marks: [{ type: 'link', attrs: { href: url } }] })
        .run();
    } else {
      editor.chain().focus().extendMarkRange('link').setLink({ href: url }).run();
    }
    alCambiar(false);
  }

  return (
    <Dialogo
      abierto={abierto}
      alCambiar={(a) => {
        setError(null);
        alCambiar(a);
      }}
      titulo={actual ? 'Editar enlace' : 'Agregar enlace'}
      descripcion="Déjalo vacío para quitar el enlace."
      pie={
        <>
          <CerrarDialogo asChild>
            <Boton>Cancelar</Boton>
          </CerrarDialogo>
          <Boton variante="principal" type="submit" form="formulario-de-enlace">
            Guardar enlace
          </Boton>
        </>
      }
    >
      <form id="formulario-de-enlace" action={aplicar} className="mt-4" noValidate>
        <label htmlFor="url-del-enlace" className="mb-1.5 block text-[13px] font-semibold">
          Dirección
        </label>
        <input
          id="url-del-enlace"
          name="url"
          type="url"
          inputMode="url"
          autoComplete="off"
          defaultValue={actual}
          placeholder="https://"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? 'error-del-enlace' : undefined}
          className="border-borde-fuerte bg-lienzo rounded-control focus-visible:outline-acento min-h-11 w-full border px-3 text-base lg:min-h-9 lg:text-[15px]"
        />
        {error && (
          <p id="error-del-enlace" className="text-peligro mt-1.5 text-[13px]">
            {error}
          </p>
        )}
      </form>
    </Dialogo>
  );
}
