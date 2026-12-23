'use client';

import { Navegacion } from '@/compartido/interfaz/navegacion';
import { abrirCaptura } from './eventos';

/** La navegación con su botón «Capturar» conectado a la captura global. */
export function NavegacionConCaptura({ enInbox }: { enInbox: number }) {
  return <Navegacion enInbox={enInbox} alCapturar={abrirCaptura} />;
}
