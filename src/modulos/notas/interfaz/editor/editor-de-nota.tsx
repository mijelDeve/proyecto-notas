'use client';

import { EditorContent, useEditor, type JSONContent } from '@tiptap/react';
import { AlertTriangleIcon, CheckIcon, CloudOffIcon, PenLineIcon } from 'lucide-react';
import { useRouter } from 'next/navigation';
import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
  type ReactNode,
} from 'react';
import { toast } from 'sonner';
import { Boton } from '@/compartido/interfaz/boton';
import { Dialogo } from '@/compartido/interfaz/dialogo';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { textoPlano, type Documento } from '../../dominio/documento';
import { primeraLinea } from '../../dominio/texto';
import { crearNotaAccion, guardarContenidoAccion } from '../acciones';
import { BarraDeFormato } from './barra-de-formato';
import { DialogoDeEnlace } from './dialogo-de-enlace';
import { extensionesDelEditor } from './extensiones';
import { TIPOS_ACEPTADOS, extensionesDeImagen, insertarImagenes } from './imagenes';
import { GuardadoAutomatico, type Cambio, type Fase } from './guardado-automatico';
import { crearMenuDeComandos } from './menu-de-comandos';

const LIMITE_DE_TITULO = 300;

export type NotaEnEdicion = {
  readonly id: string;
  readonly version: number;
  readonly titulo: string;
  readonly contenido: Documento;
  readonly padreId: string | null;
  readonly enInbox: boolean;
};

/** El documento guardado es de solo lectura; Tiptap pide uno modificable (no lo modifica). */
const paraTiptap = (d: Documento) => d as unknown as JSONContent;

const tituloDeCopia = ({ titulo, contenido }: Cambio) =>
  `${titulo.trim() || primeraLinea(textoPlano(contenido), 80) || 'Sin título'} (copia)`.slice(
    0,
    LIMITE_DE_TITULO,
  );

/** El título crece con el texto. */
function ajustarAlto(campo: HTMLTextAreaElement | null) {
  if (!campo) return;
  campo.style.height = 'auto';
  campo.style.height = `${campo.scrollHeight}px`;
}

/**
 * Título y texto de una nota con guardado automático. Lo que no se confirmó queda copiado en el
 * dispositivo; si la nota cambió en otro dispositivo no se sobrescribe y se pregunta qué hacer.
 */
/**
 * El documento como JSON simple. ProseMirror guarda los atributos de algunos nodos (la imagen)
 * en objetos que React no envía a una Server Action: llegarían vacíos y la imagen perdería su
 * dirección.
 */
const documentoDelEditor = (e: { getJSON: () => unknown }): Documento =>
  JSON.parse(JSON.stringify(e.getJSON())) as Documento;

export function EditorDeNota({
  nota,
  editable,
  cabecera,
  alCrearNotaDentro,
}: {
  nota: NotaEnEdicion;
  editable: boolean;
  /** La fila de arriba (ruta y acciones), que recibe el estado del guardado ya dibujado. */
  cabecera: (estado: ReactNode) => ReactNode;
  alCrearNotaDentro: (() => Promise<void>) | null;
}) {
  const router = useRouter();
  const [guardado] = useState(
    () => new GuardadoAutomatico(nota.id, nota.version, guardarContenidoAccion),
  );
  const { fase, mensaje, conflicto } = useSyncExternalStore(
    guardado.suscribir,
    guardado.leer,
    guardado.leer,
  );
  const [menu] = useState(() => crearMenuDeComandos());
  const [pidiendoEnlace, setPidiendoEnlace] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const campoDeTitulo = useRef<HTMLTextAreaElement>(null);
  const selectorDeImagen = useRef<HTMLInputElement>(null);
  const [extensiones] = useState(() =>
    extensionesDelEditor([menu.extension, ...extensionesDeImagen(nota.id)]),
  );

  const editor = useEditor({
    immediatelyRender: false,
    editable,
    extensions: extensiones,
    content: paraTiptap(nota.contenido),
    editorProps: {
      attributes: {
        class: 'texto-de-nota',
        'aria-label': 'Texto de la nota',
        'aria-multiline': 'true',
      },
      // Que el cursor no quede debajo de la barra de formato ni del teclado
      scrollMargin: { top: 24, bottom: 96, left: 0, right: 0 },
      scrollThreshold: { top: 24, bottom: 96, left: 0, right: 0 },
    },
    onUpdate: ({ editor: e }) =>
      guardado.cambiar({
        titulo: campoDeTitulo.current?.value ?? nota.titulo,
        contenido: documentoDelEditor(e),
      }),
    onFocus: () => setEscribiendo(true),
    onBlur: () => setEscribiendo(false),
  });

  const actual = (): Cambio => ({
    titulo: campoDeTitulo.current?.value ?? nota.titulo,
    contenido: editor ? documentoDelEditor(editor) : nota.contenido,
  });

  const mostrar = (cambio: Cambio) => {
    editor?.commands.setContent(paraTiptap(cambio.contenido), { emitUpdate: false });
    if (campoDeTitulo.current) {
      campoDeTitulo.current.value = cambio.titulo;
      ajustarAlto(campoDeTitulo.current);
    }
  };

  // Lo que el menú `/` no puede hacer solo
  useEffect(() => {
    menu.fijarAcciones({
      crearNotaDentro: () => {
        if (alCrearNotaDentro) void alCrearNotaDentro();
        else toast.error('Esta nota no puede contener otras: sácala primero del inbox.');
      },
      pedirEnlace: () => setPidiendoEnlace(true),
      elegirImagen: () => selectorDeImagen.current?.click(),
    });
  }, [menu, alCrearNotaDentro]);

  // Restaurar desde el archivo o la papelera vuelve editable la nota sin recrear el editor
  useEffect(() => {
    editor?.setEditable(editable);
  }, [editor, editable]);

  // Si quedó texto sin confirmar en este dispositivo, vuelve al editor y se envía
  useEffect(() => {
    if (!editor || !editable) return;
    const recuperado = guardado.recuperar(nota);
    if (recuperado) mostrar(recuperado);
    // Solo al abrir la nota
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editor]);

  // Guardar al salir: al cambiar de pantalla, al ocultar la pestaña o al recuperar la conexión
  useEffect(() => {
    const alOcultar = () => {
      if (document.visibilityState === 'hidden') void guardado.enviar();
    };
    const ahora = () => void guardado.enviar();
    document.addEventListener('visibilitychange', alOcultar);
    window.addEventListener('pagehide', ahora);
    window.addEventListener('online', ahora);
    return () => {
      document.removeEventListener('visibilitychange', alOcultar);
      window.removeEventListener('pagehide', ahora);
      window.removeEventListener('online', ahora);
      void guardado.enviar();
    };
  }, [guardado]);

  // Alto inicial del título y, en una nota nueva y vacía, el cursor en el título
  useLayoutEffect(() => {
    ajustarAlto(campoDeTitulo.current);
    if (editable && nota.version === 1 && nota.titulo === '' && textoPlano(nota.contenido) === '') {
      campoDeTitulo.current?.focus();
    }
  }, [editable, nota]);

  function usarLaOtra() {
    const otra = guardado.usarLaOtra();
    if (!otra) return;
    mostrar(otra);
    router.refresh();
  }

  async function conservarAmbas() {
    const mio = guardado.loMio(actual());
    const copia = await ejecutar(() =>
      crearNotaAccion({
        padreId: nota.enInbox ? null : nota.padreId,
        enInbox: nota.enInbox,
        titulo: tituloDeCopia(mio),
        contenido: mio.contenido,
      }),
    );
    if (!copia) return;
    usarLaOtra();
    toast.success('Tu versión se guardó como una copia', {
      action: { label: 'Abrir', onClick: () => router.push(`/notas/${copia.valor.id}`) },
    });
  }

  return (
    <div data-enfocado={escribiendo ? 'true' : undefined}>
      {cabecera(
        editable ? (
          <EstadoDelGuardado fase={fase} alReintentar={() => void guardado.enviar()} />
        ) : null,
      )}

      {fase === 'error' || fase === 'sin-conexion' ? (
        <p
          role="alert"
          className="bg-hundida rounded-control text-texto mt-3 flex items-start gap-2 px-3 py-2 text-[14px] leading-5"
        >
          <AlertTriangleIcon className="text-aviso mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            {mensaje ??
              (fase === 'sin-conexion'
                ? 'Sin conexión. Tu texto sigue en este dispositivo y se enviará al volver.'
                : 'No se guardó. Tu texto sigue en este dispositivo.')}
          </span>
        </p>
      ) : null}

      <textarea
        ref={campoDeTitulo}
        defaultValue={nota.titulo}
        rows={1}
        maxLength={LIMITE_DE_TITULO}
        readOnly={!editable}
        placeholder="Sin título"
        aria-label="Título"
        spellCheck
        onInput={(e) => {
          const campo = e.currentTarget;
          // El título es una sola línea, también al pegar
          if (/[\r\n]/.test(campo.value)) campo.value = campo.value.replace(/[\r\n]+/g, ' ');
          ajustarAlto(campo);
          guardado.cambiar(actual());
        }}
        onKeyDown={(e) => {
          const campo = e.currentTarget;
          const alFinal = campo.selectionStart === campo.value.length;
          if (
            (e.key === 'Enter' && !e.nativeEvent.isComposing) ||
            (e.key === 'ArrowDown' && alFinal)
          ) {
            e.preventDefault();
            if (!editor) return;
            // Ya, no en el siguiente cuadro: lo que se escriba enseguida va al texto, no al título
            editor.view.focus();
            editor.commands.setTextSelection(0);
          }
        }}
        className="placeholder:text-tenue mt-6 block w-full resize-none overflow-hidden bg-transparent text-[26px] leading-[34px] font-[650] outline-none lg:text-[30px] lg:leading-[38px]"
      />

      <div className="mt-3">
        {editor ? (
          <EditorContent editor={editor} />
        ) : (
          // Antes de que cargue el editor: el mismo texto, para que nada salte
          <div className="texto-de-nota" aria-hidden>
            {textoPlano(nota.contenido)
              .split('\n')
              .map((linea, i) => (
                <p key={i}>{linea || '\u00a0'}</p>
              ))}
          </div>
        )}
      </div>

      <menu.MenuDeComandos />
      {editor && editable && (
        <BarraDeFormato
          editor={editor}
          visible={escribiendo}
          alPedirEnlace={() => setPidiendoEnlace(true)}
          alElegirImagen={() => selectorDeImagen.current?.click()}
        />
      )}
      {editable && (
        <input
          ref={selectorDeImagen}
          type="file"
          accept={TIPOS_ACEPTADOS}
          multiple
          hidden
          aria-label="Elegir imágenes"
          onChange={(e) => {
            const archivos = [...(e.currentTarget.files ?? [])];
            e.currentTarget.value = '';
            if (editor && archivos.length > 0) void insertarImagenes(editor, nota.id, archivos);
          }}
        />
      )}
      <DialogoDeEnlace editor={editor} abierto={pidiendoEnlace} alCambiar={setPidiendoEnlace} />

      <Dialogo
        abierto={conflicto !== null}
        alCambiar={() => undefined}
        obligatorio
        titulo="Esta nota cambió en otro dispositivo"
        descripcion="Lo que escribiste aquí sigue en este dispositivo. Elige con qué versión quedarte."
        pie={
          <>
            <Boton onClick={() => void conservarAmbas()}>Conservar ambas</Boton>
            <Boton onClick={usarLaOtra}>Usar la otra</Boton>
            <Boton variante="principal" onClick={() => guardado.quedarmeConLaMia(actual())}>
              Quedarme con esta
            </Boton>
          </>
        }
      >
        {conflicto && (
          <div className="bg-hundida rounded-control mt-4 px-3 py-2.5">
            <p className="text-secundario text-[13px] font-semibold">La otra versión</p>
            <p className="mt-1 line-clamp-4 text-[15px] leading-[22px] whitespace-pre-line">
              {[conflicto.titulo, textoPlano(conflicto.contenido)].filter(Boolean).join('\n') ||
                'Vacía'}
            </p>
          </div>
        )}
      </Dialogo>
    </div>
  );
}

function EstadoDelGuardado({ fase, alReintentar }: { fase: Fase; alReintentar: () => void }) {
  const base =
    'text-secundario cifras flex shrink-0 items-center gap-1.5 text-[13px] leading-[18px]';
  switch (fase) {
    case 'guardado':
      return (
        <span className={base}>
          <CheckIcon className="size-3.5" aria-hidden />
          Guardado
        </span>
      );
    case 'guardando':
      return (
        <span className={base}>
          <PenLineIcon className="size-3.5" aria-hidden />
          Guardando…
        </span>
      );
    case 'sin-conexion':
      return (
        <span className={base}>
          <CloudOffIcon className="size-3.5" aria-hidden />
          Sin conexión
        </span>
      );
    case 'conflicto':
      return (
        <span className={base}>
          <AlertTriangleIcon className="text-aviso size-3.5" aria-hidden />
          Elige una versión
        </span>
      );
    case 'error':
      return (
        <button
          type="button"
          onClick={alReintentar}
          className={`${base} pulsable text-texto rounded-control [@media(hover:hover)]:hover:bg-hundida -my-2 min-h-11 px-2 lg:min-h-8`}
        >
          <AlertTriangleIcon className="text-aviso size-3.5" aria-hidden />
          No se guardó · Reintentar
        </button>
      );
  }
}
