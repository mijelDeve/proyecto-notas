import { fechaCompleta, fechaDelDia, tiempoRelativo } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import {
  DIAS_EN_PAPELERA,
  ListaDePapelera,
  tituloVisible,
  type FilaDePapelera,
} from '@/modulos/notas';

export const metadata = { title: 'Papelera' };

export default async function PaginaDePapelera() {
  const r = reloj();
  const ahora = r.ahora();
  const grupos: FilaDePapelera[] = (await notas.listarPapelera()).map((g) => ({
    id: g.cabeza.id,
    eliminacionId: g.eliminacionId,
    titulo: tituloVisible(g.cabeza),
    cantidad: g.cantidad,
    cuando: tiempoRelativo(g.eliminadaEn, ahora, r.zonaHoraria),
    fechaCompleta: fechaCompleta(g.eliminadaEn, r.zonaHoraria),
    seBorra: fechaDelDia(
      new Date(g.eliminadaEn.getTime() + DIAS_EN_PAPELERA * 86_400_000),
      r.zonaHoraria,
    ),
  }));
  return (
    <div className="mx-auto max-w-[68ch]">
      <h1 className="text-[22px] leading-7 font-semibold">Papelera</h1>
      <p className="text-secundario mt-1 text-[15px]">
        Lo que está aquí se borra para siempre a los {DIAS_EN_PAPELERA} días.
      </p>
      <ListaDePapelera grupos={grupos} />
    </div>
  );
}
