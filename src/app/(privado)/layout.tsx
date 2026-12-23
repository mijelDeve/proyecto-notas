import { connection } from 'next/server';
import { AtajoDeBusqueda } from '@/compartido/interfaz/atajo-de-busqueda';
import { notas } from '@/composicion/contenedor';
import { CapturaGlobal, NavegacionConCaptura } from '@/modulos/inbox';
import { ArbolLateral, paraLista } from '@/modulos/notas';

export default async function LayoutPrivado({ children }: { children: React.ReactNode }) {
  await connection();
  const [enInbox, arbol] = await Promise.all([notas.contarInbox(), notas.obtenerArbol()]);
  return (
    <div className="flex min-h-dvh">
      <NavegacionConCaptura
        enInbox={enInbox}
        lateral={<ArbolLateral notas={arbol.map(paraLista)} />}
      />
      <main className="w-full min-w-0 px-5 pt-[max(1rem,env(safe-area-inset-top))] pb-[calc(10rem+env(safe-area-inset-bottom))] lg:px-12 lg:pt-6 lg:pb-12">
        {children}
      </main>
      <CapturaGlobal />
      <AtajoDeBusqueda />
    </div>
  );
}
