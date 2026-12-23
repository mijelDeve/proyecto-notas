import { fechaCompleta, tiempoRelativo } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import { ListaDeArchivo, tituloVisible, type FilaDeArchivo } from '@/modulos/notas';

export const metadata = { title: 'Archivo' };

export default async function PaginaDeArchivo() {
  const r = reloj();
  const ahora = r.ahora();
  const filas: FilaDeArchivo[] = (await notas.listarArchivo()).map((n) => ({
    id: n.id,
    titulo: tituloVisible(n),
    cuando: tiempoRelativo(n.archivadaEn ?? ahora, ahora, r.zonaHoraria),
    fechaCompleta: fechaCompleta(n.archivadaEn ?? ahora, r.zonaHoraria),
  }));
  return (
    <div className="mx-auto max-w-[68ch]">
      <h1 className="text-[22px] leading-7 font-semibold">Archivo</h1>
      <p className="text-secundario mt-1 text-[15px]">
        Notas que ya no usas, con lo que contienen. No aparecen en el árbol.
      </p>
      <ListaDeArchivo notas={filas} />
    </div>
  );
}
