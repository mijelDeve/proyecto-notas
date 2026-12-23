import type { Metadata } from 'next';
import { notFound } from 'next/navigation';
import { fechaCompleta, fechaDelDia } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import {
  DIAS_EN_PAPELERA,
  NotaAbierta,
  paraLista,
  situacion,
  tituloVisible,
  type DatosDeNotaAbierta,
} from '@/modulos/notas';

type Props = { params: Promise<{ id: string }> };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

async function detalle(id: string) {
  return UUID.test(id) ? notas.obtenerNota(id) : null;
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const d = await detalle((await params).id);
  return { title: d ? tituloVisible(d.nota) : 'Nota no encontrada' };
}

export default async function PaginaDeNota({ params }: Props) {
  const { id } = await params;
  const [d, arbol] = await Promise.all([detalle(id), notas.obtenerArbol()]);
  if (!d) notFound();
  const { nota } = d;
  const zona = reloj().zonaHoraria;
  const donde = situacion(nota);

  let aviso: string | null = null;
  if (donde === 'papelera' && nota.eliminadaEn) {
    const seBorra = new Date(nota.eliminadaEn.getTime() + DIAS_EN_PAPELERA * 86_400_000);
    aviso = `En la papelera. Se borra para siempre el ${fechaDelDia(seBorra, zona)}.`;
  } else if (donde === 'archivada' && nota.archivadaEn) {
    aviso = `Archivada el ${fechaCompleta(nota.archivadaEn, zona)}.`;
  }

  const datos: DatosDeNotaAbierta = {
    nota: {
      id: nota.id,
      version: nota.version,
      titulo: nota.titulo,
      contenido: nota.contenido,
      padreId: nota.padreId,
      enInbox: nota.enInbox,
      favorita: nota.favorita,
      tituloVisible: tituloVisible(nota),
    },
    situacion: donde,
    aviso,
    eliminacionId: nota.eliminacionId,
    ruta: d.ruta.map((r) => ({ id: r.id, titulo: tituloVisible(r) })),
    hijas: d.hijas.map(paraLista),
    descendientes: d.descendientes,
    lugar: d.lugar,
    arbol: arbol.map(paraLista),
  };
  return <NotaAbierta {...datos} />;
}
