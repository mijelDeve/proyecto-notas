'use client';

import { CheckIcon } from 'lucide-react';
import { useEffect, useId, useRef, useState, useSyncExternalStore } from 'react';
import { Boton } from '@/compartido/interfaz/boton';
import { useEspacioDelTeclado } from '@/compartido/interfaz/use-espacio-del-teclado';
import { uuidV7 } from '@/compartido/interfaz/uuid';
import { cn } from '@/compartido/interfaz/utilidades';
import { LIMITE_DE_CAPTURA } from '@/modulos/notas';
import { guardarBorrador, leerBorrador } from './borrador';
import { encolar } from './cola-de-capturas';
import { ENFOCAR_CAPTURA, RECUPERAR_TEXTO } from './eventos';

/** Teclado físico y puntero fino (PC): Enter guarda. En el celular, Enter es salto de línea. */
const esPc = () => matchMedia('(pointer: fine)').matches;
const sinSuscripcion = () => () => {};

type Props = {
  /** `barra`: fija sobre la navegación en el celular, arriba del inbox en escritorio. `hoja`: dentro de un panel. */
  variante: 'barra' | 'hoja';
  alGuardar?: () => void;
};

/**
 * Captura rápida (NOTAS.md §8): lo único obligatorio es escribir algo. Guardar vacía el campo y
 * lo deja listo para la siguiente idea. En PC, Enter guarda (Shift + Enter, otra línea). El borrador sobrevive a cerrar la app.
 */
export function CampoDeCaptura({ variante, alGuardar }: Props) {
  const campo = useRef<HTMLTextAreaElement>(null);
  const idDelCampo = useId();
  const [error, setError] = useState<string | null>(null);
  const [enfocado, setEnfocado] = useState(false);
  const { inset } = useEspacioDelTeclado(variante === 'barra' && enfocado);
  // Antes de hidratar, enviar recargaría la página y perdería el texto: el botón espera
  const listo = useSyncExternalStore(
    sinSuscripcion,
    () => true,
    () => false,
  );

  const ajustarAlto = () => {
    const el = campo.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${el.scrollHeight + 2}px`;
  };

  useEffect(() => {
    const el = campo.current;
    if (!el) return;
    // Lo escrito antes de que cargara la página tiene prioridad sobre el borrador guardado
    if (el.value === '') el.value = leerBorrador();
    else guardarBorrador(el.value);
    ajustarAlto();
    if (variante === 'hoja' || new URLSearchParams(location.search).has('capturar')) el.focus();
    const enfocar = () => el.focus();
    const recuperar = (evento: Event) => {
      const texto = (evento as CustomEvent<string>).detail;
      el.value = el.value.trim() === '' ? texto : `${el.value}\n${texto}`;
      guardarBorrador(el.value);
      ajustarAlto();
      el.focus();
    };
    window.addEventListener(ENFOCAR_CAPTURA, enfocar);
    window.addEventListener(RECUPERAR_TEXTO, recuperar);
    return () => {
      window.removeEventListener(ENFOCAR_CAPTURA, enfocar);
      window.removeEventListener(RECUPERAR_TEXTO, recuperar);
    };
  }, [variante]);

  async function guardar() {
    const el = campo.current;
    if (!el) return;
    const texto = el.value;
    if (texto.trim() === '') {
      el.focus();
      return;
    }
    if (texto.length > LIMITE_DE_CAPTURA) {
      setError(
        `Máximo ${LIMITE_DE_CAPTURA.toLocaleString('es-PE')} caracteres. Tienes ${texto.length.toLocaleString('es-PE')}.`,
      );
      return;
    }
    setError(null);
    // Primero en el dispositivo; el borrador se borra solo cuando la captura ya está a salvo
    await encolar({ id: uuidV7(), texto, capturadaEn: new Date().toISOString() });
    el.value = '';
    guardarBorrador('');
    ajustarAlto();
    el.focus();
    alGuardar?.();
  }

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        void guardar();
      }}
      data-enfocado={enfocado}
      style={variante === 'barra' && inset > 0 ? { bottom: inset } : undefined}
      className={cn(
        variante === 'barra' &&
          'border-borde bg-lienzo fixed inset-x-0 bottom-[calc(3.5rem+env(safe-area-inset-bottom))] z-30 border-t px-3 py-2 data-[enfocado=true]:bottom-0 data-[enfocado=true]:pb-[max(0.5rem,env(safe-area-inset-bottom))] lg:static lg:border-0 lg:bg-transparent lg:p-0',
      )}
    >
      <label htmlFor={idDelCampo} className="sr-only">
        Capturar una idea
      </label>
      <div className="flex items-end gap-2">
        <textarea
          ref={campo}
          id={idDelCampo}
          rows={1}
          placeholder="¿Qué tienes en mente?"
          enterKeyHint="enter"
          autoComplete="off"
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${idDelCampo}-error` : `${idDelCampo}-ayuda`}
          data-enfoque
          onFocus={() => setEnfocado(true)}
          onBlur={(e) => {
            // Pasar al botón de guardar no cuenta: la barra no debe moverse a mitad del toque
            if (!e.currentTarget.form?.contains(e.relatedTarget)) setEnfocado(false);
          }}
          onInput={(e) => {
            guardarBorrador(e.currentTarget.value);
            ajustarAlto();
            if (error) setError(null);
          }}
          onKeyDown={(e) => {
            if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
            // PC: Enter guarda y Shift + Enter hace otra línea. En todos lados, Ctrl/Cmd + Enter guarda.
            if (e.ctrlKey || e.metaKey || (!e.shiftKey && esPc())) {
              e.preventDefault();
              void guardar();
            }
          }}
          className="border-borde-fuerte bg-superficie text-texto placeholder:text-tenue rounded-panel max-h-[40dvh] min-h-12 flex-1 resize-none overflow-y-auto border px-3.5 py-3 text-[17px] leading-6 outline-none focus-visible:outline-2"
        />
        <Boton
          type="submit"
          variante="principal"
          tamano="icono"
          aria-label="Guardar en el inbox"
          disabled={!listo}
          // El campo conserva el foco (y el teclado sigue abierto para la siguiente idea)
          onMouseDown={(e) => e.preventDefault()}
          className="size-12 lg:size-12"
        >
          <CheckIcon aria-hidden />
        </Boton>
      </div>
      {error ? (
        <p id={`${idDelCampo}-error`} role="alert" className="text-peligro mt-1.5 text-[13px]">
          {error}
        </p>
      ) : (
        <p id={`${idDelCampo}-ayuda`} className="text-tenue mt-1.5 hidden text-[13px] lg:block">
          Enter para guardar · Shift + Enter para otra línea
        </p>
      )}
    </form>
  );
}
