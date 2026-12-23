'use client';

import { PlusIcon } from 'lucide-react';
import { Boton } from '@/compartido/interfaz/boton';
import { useCrearNota } from './crear-nota';

export function BotonNuevaNota({ padreId = null }: { padreId?: string | null }) {
  const { crear, creando } = useCrearNota();
  return (
    <Boton variante="principal" disabled={creando} onClick={() => void crear(padreId)}>
      <PlusIcon aria-hidden />
      Nueva nota
    </Boton>
  );
}
