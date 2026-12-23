import { Zip, ZipDeflate, ZipPassThrough, strToU8 } from 'fflate';
import type { ArchivoDelZip } from '../aplicacion/exportar';

/**
 * Arma el zip mientras se descarga: un archivo por vez, así las imágenes no se cargan todas
 * en memoria. Todo queda dentro de la carpeta `raiz`.
 */
export function zipEnFlujo(
  raiz: string,
  archivos: readonly ArchivoDelZip[],
): ReadableStream<Uint8Array> {
  let siguiente = 0;
  let zip: Zip;
  return new ReadableStream<Uint8Array>({
    start(control) {
      zip = new Zip((error, trozo, final) => {
        if (error) return control.error(error);
        control.enqueue(trozo);
        if (final) control.close();
      });
    },
    async pull() {
      const archivo = archivos[siguiente++];
      if (!archivo) {
        zip.end();
        return;
      }
      const ruta = `${raiz}/${archivo.ruta}`;
      if (typeof archivo.datos === 'string') {
        const texto = new ZipDeflate(ruta, { level: 6 });
        zip.add(texto);
        texto.push(strToU8(archivo.datos), true);
        return;
      }
      const bytes = await archivo.datos();
      if (!bytes) return; // La imagen se borró mientras tanto
      // Las imágenes ya vienen comprimidas: se guardan tal cual
      const imagen = new ZipPassThrough(ruta);
      zip.add(imagen);
      imagen.push(bytes, true);
    },
    cancel() {
      zip.terminate();
    },
  });
}
