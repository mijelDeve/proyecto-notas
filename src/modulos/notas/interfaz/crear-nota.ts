'use client';

import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { ejecutar } from '@/compartido/interfaz/ejecutar';
import { crearNotaAccion } from './acciones';

/** Crea una nota vacía (en la raíz o dentro de otra) y la abre. */
export function useCrearNota() {
  const router = useRouter();
  const [creando, setCreando] = useState(false);
  async function crear(padreId: string | null) {
    if (creando) return;
    setCreando(true);
    const r = await ejecutar(() => crearNotaAccion({ padreId }));
    setCreando(false);
    if (r) router.push(`/notas/${r.valor.id}`);
  }
  return { crear, creando };
}
