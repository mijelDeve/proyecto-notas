'use client';

import type { ReactNode } from 'react';
import { Navegacion } from '@/compartido/interfaz/navegacion';
import { abrirCaptura } from './eventos';

/** La navegación con su botón «Capturar» conectado a la captura global. */
export function NavegacionConCaptura({
  enInbox,
  lateral,
}: {
  enInbox: number;
  lateral?: ReactNode;
}) {
  return <Navegacion enInbox={enInbox} alCapturar={abrirCaptura} lateral={lateral} />;
}
