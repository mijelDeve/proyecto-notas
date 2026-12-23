import { fechaCompleta, tiempoRelativo } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import { OrdenarInbox, type CapturaParaOrdenar } from '@/modulos/inbox';
import { paraLista, textoPlano } from '@/modulos/notas';

export const metadata = { title: 'Ordenar' };

export default async function PaginaOrdenar() {
  const r = reloj();
  const ahora = r.ahora();
  const [inbox, arbol] = await Promise.all([notas.listarInbox(), notas.obtenerArbol()]);
  // De la más antigua a la más nueva (NOTAS.md §8)
  const capturas: CapturaParaOrdenar[] = [...inbox].reverse().map((n) => ({
    id: n.id,
    texto: [n.titulo, textoPlano(n.contenido)].filter(Boolean).join('\n'),
    cuando: tiempoRelativo(n.capturadaEn, ahora, r.zonaHoraria),
    fechaCompleta: fechaCompleta(n.capturadaEn, r.zonaHoraria),
  }));
  return <OrdenarInbox capturas={capturas} arbol={arbol.map(paraLista)} />;
}
