'use client';

import { elegirTema, useTema, type Tema } from './tema';

const OPCIONES: { valor: Tema; etiqueta: string }[] = [
  { valor: 'sistema', etiqueta: 'Como el sistema' },
  { valor: 'claro', etiqueta: 'Claro' },
  { valor: 'oscuro', etiqueta: 'Oscuro' },
];

/** Tema de este dispositivo. Se guarda en el navegador, no en el servidor. */
export function SelectorDeTema() {
  const tema = useTema();
  return (
    <fieldset>
      <legend className="text-[15px] font-semibold">Tema</legend>
      <p className="text-secundario mt-0.5 text-[14px]">Se guarda en este dispositivo.</p>
      <div className="border-borde-fuerte rounded-control mt-3 inline-flex flex-wrap gap-1 border p-1">
        {OPCIONES.map((o) => (
          <label
            key={o.valor}
            className="rounded-control has-checked:bg-acento-suave has-checked:text-texto text-secundario has-focus-visible:outline-acento flex min-h-11 cursor-pointer items-center px-3.5 font-semibold has-focus-visible:outline-2 has-focus-visible:outline-offset-2 lg:min-h-9"
          >
            <input
              type="radio"
              name="tema"
              value={o.valor}
              checked={tema === o.valor}
              onChange={() => elegirTema(o.valor)}
              className="sr-only"
            />
            {o.etiqueta}
          </label>
        ))}
      </div>
    </fieldset>
  );
}
