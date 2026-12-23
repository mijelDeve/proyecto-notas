'use client';

import { ArchiveRestoreIcon, PlusIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import type { Situacion } from '../dominio/nota';
import { desarchivarAccion, deshacerEliminacionAccion } from './acciones';
import { AccionesDeNota } from './acciones-de-nota';
import { useCrearNota } from './crear-nota';
import { EditorDeNota, type NotaEnEdicion } from './editor/editor-de-nota';
import { ListaDeNotas } from './lista-de-notas';
import { RutaDeNota } from './ruta-de-nota';
import type { NotaEnLista } from './vista';

export type DatosDeNotaAbierta = {
  readonly nota: NotaEnEdicion & { readonly favorita: boolean; readonly tituloVisible: string };
  readonly situacion: Situacion;
  /** «Archivada el …» o «Se borra para siempre el …», ya con la zona de la aplicación. */
  readonly aviso: string | null;
  readonly eliminacionId: string | null;
  readonly ruta: readonly { id: string; titulo: string }[];
  readonly hijas: readonly NotaEnLista[];
  readonly descendientes: number;
  readonly lugar: { indice: number; total: number } | null;
  /** Todo el árbol, para «Mover a…». */
  readonly arbol: readonly NotaEnLista[];
};

/** La pantalla de una nota: ruta, título, texto y, al final, lo que contiene (NOTAS.md §10). */
export function NotaAbierta(datos: DatosDeNotaAbierta) {
  const { nota, situacion } = datos;
  const router = useRouter();
  const { crear, creando } = useCrearNota();
  const enArbol = situacion === 'arbol';
  const editable = situacion === 'arbol' || situacion === 'inbox';

  async function restaurar() {
    const r =
      situacion === 'papelera' && datos.eliminacionId
        ? await ejecutar(() => deshacerEliminacionAccion(datos.eliminacionId!))
        : await ejecutar(() => desarchivarAccion(nota.id));
    if (!r) return;
    toast.success(
      r.valor.aLaRaiz ? 'Restaurada en Notas: su nota madre ya no está disponible' : 'Restaurada',
    );
    router.refresh();
  }

  return (
    <article className="mx-auto w-full max-w-[68ch]">
      <EditorDeNota
        // Otra versión de la misma nota (tras restaurar o elegir en un conflicto) no reinicia el editor
        key={nota.id}
        nota={nota}
        editable={editable}
        alCrearNotaDentro={enArbol ? () => crear(nota.id) : null}
        cabecera={(estado) => (
          <>
            <div className="flex min-h-11 items-center gap-2">
              <RutaDeNota ruta={datos.ruta} enInbox={nota.enInbox} />
              <div className="ml-auto flex shrink-0 items-center gap-1">
                {estado}
                {editable && (
                  <AccionesDeNota
                    nota={{ ...nota, titulo: nota.tituloVisible }}
                    enArbol={enArbol}
                    descendientes={datos.descendientes}
                    lugar={datos.lugar}
                    notas={datos.arbol}
                    alCrearNotaDentro={() => void crear(nota.id)}
                  />
                )}
              </div>
            </div>
            {!editable && (
              <div className="bg-hundida rounded-control mt-3 flex flex-wrap items-center gap-x-4 gap-y-2 px-3 py-2">
                <p className="text-secundario min-w-0 flex-1 text-[14px] leading-5">
                  {datos.aviso}
                </p>
                <Boton onClick={() => void restaurar()}>
                  <ArchiveRestoreIcon aria-hidden />
                  Restaurar
                </Boton>
              </div>
            )}
          </>
        )}
      />

      {enArbol && (
        <section aria-labelledby="contiene" className="mt-16">
          <div className="mb-2 flex items-center justify-between gap-2">
            <h2 id="contiene" className="text-secundario text-[13px] font-semibold">
              Contiene
            </h2>
            <Boton variante="fantasma" disabled={creando} onClick={() => void crear(nota.id)}>
              <PlusIcon aria-hidden />
              Nueva nota dentro
            </Boton>
          </div>
          {datos.hijas.length > 0 ? (
            <ListaDeNotas notas={datos.hijas} etiqueta="Notas que contiene" />
          ) : (
            <p className="text-tenue border-borde border-t pt-3 text-[15px]">
              Todavía no contiene notas.
            </p>
          )}
        </section>
      )}
    </article>
  );
}
