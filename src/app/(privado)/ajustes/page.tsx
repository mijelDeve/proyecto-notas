import { DownloadIcon } from 'lucide-react';
import { Boton } from '@/compartido/interfaz/boton';
import { SelectorDeTema } from '@/compartido/interfaz/selector-de-tema';

export const metadata = { title: 'Ajustes' };

export default function PaginaDeAjustes() {
  return (
    <div className="mx-auto max-w-[68ch] lg:mx-0">
      <h1 className="mb-6 text-[22px] leading-7 font-semibold">Ajustes</h1>
      <SelectorDeTema />

      <section aria-labelledby="titulo-exportar" className="border-borde mt-8 border-t pt-6">
        <h2 id="titulo-exportar" className="text-[15px] font-semibold">
          Exportar
        </h2>
        <p className="text-secundario mt-0.5 text-[14px] leading-5">
          Todas tus notas en Markdown dentro de un zip: el árbol en carpetas, el inbox y el archivo
          aparte, y las imágenes enlazadas. Sirve para llevarte las notas; no reemplaza el respaldo
          del servidor.
        </p>
        <Boton comoHijo className="mt-3">
          {/* Enlace normal: el navegador descarga el archivo sin salir de la página */}
          <a href="/api/exportar" download>
            <DownloadIcon aria-hidden />
            Descargar zip
          </a>
        </Boton>
      </section>
    </div>
  );
}
