import { fechaCompleta, tiempoRelativo } from '@/compartido/dominio/tiempo-relativo';
import { notas, reloj } from '@/composicion/contenedor';
import {
  Buscador,
  MINIMO_PARA_BUSCAR,
  ResultadosDeBusqueda,
  type ResultadoEnVista,
} from '@/modulos/notas';

export const metadata = { title: 'Buscar' };

type Props = { searchParams: Promise<{ q?: string | string[]; archivo?: string | string[] }> };

const uno = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v) ?? '';

export default async function PaginaDeBusqueda({ searchParams }: Props) {
  const params = await searchParams;
  const consulta = uno(params.q).slice(0, 200);
  const incluirArchivo = uno(params.archivo) === '1';
  const r = reloj();
  const ahora = r.ahora();
  const { resultados, hayMas } = await notas.buscarNotas(consulta, { incluirArchivo });
  const enVista: ResultadoEnVista[] = resultados.map((x) => ({
    ...x,
    cuando: tiempoRelativo(x.actualizadaEn, ahora, r.zonaHoraria),
    fechaCompleta: fechaCompleta(x.actualizadaEn, r.zonaHoraria),
  }));
  const corta = consulta.trim().length > 0 && consulta.trim().length < MINIMO_PARA_BUSCAR;

  return (
    <div className="mx-auto max-w-[68ch]">
      <h1 className="mb-3 text-[22px] leading-7 font-semibold">Buscar</h1>
      <Buscador consulta={consulta} incluirArchivo={incluirArchivo} />
      <div className="mt-2">
        {consulta.trim() === '' ? (
          <p className="text-secundario text-[15px]">
            Busca en títulos y texto de tus notas y del inbox, sin importar tildes ni mayúsculas.
          </p>
        ) : corta ? (
          <p className="text-secundario text-[15px]">
            Escribe al menos {MINIMO_PARA_BUSCAR} letras.
          </p>
        ) : enVista.length === 0 ? (
          <p className="text-secundario text-[15px]">
            Nada coincide con «{consulta.trim()}»
            {incluirArchivo ? '.' : '. Prueba incluyendo el archivo.'}
          </p>
        ) : (
          <ResultadosDeBusqueda resultados={enVista} hayMas={hayMas} />
        )}
      </div>
    </div>
  );
}
