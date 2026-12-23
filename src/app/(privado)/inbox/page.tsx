import { fechaCompleta, tiempoRelativo } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import { CampoDeCaptura, ListaDelInbox, type FilaDelInbox } from '@/modulos/inbox';
import { paraLista, textoPlano } from '@/modulos/notas';

export const metadata = { title: 'Inbox' };

/** Lo que se muestra de cada captura: el inicio basta para reconocerla. */
const LARGO_DE_VISTA = 600;

export default async function PaginaDeInbox() {
  const r = reloj();
  const ahora = r.ahora();
  const [inbox, arbol] = await Promise.all([notas.listarInbox(), notas.obtenerArbol()]);
  const filas: FilaDelInbox[] = inbox.map((n) => ({
    id: n.id,
    texto: textoPlano(n.contenido).slice(0, LARGO_DE_VISTA),
    cuando: tiempoRelativo(n.capturadaEn, ahora, r.zonaHoraria),
    fechaCompleta: fechaCompleta(n.capturadaEn, r.zonaHoraria),
  }));

  return (
    <div className="mx-auto max-w-[68ch] lg:mx-0">
      <h1 className="mb-3 text-[22px] leading-7 font-semibold lg:mb-4">Inbox</h1>
      <CampoDeCaptura variante="barra" />
      <ListaDelInbox notas={filas} arbol={arbol.map(paraLista)} />
    </div>
  );
}
