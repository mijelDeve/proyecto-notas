import { randomUUID } from 'node:crypto';
import { mkdir, readFile, readdir, rename, rm, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import type { AlmacenDeArchivos } from '../aplicacion/puertos/almacen-de-archivos';

/** Solo nombres generados por la aplicación: `<uuid>.<ext>`. Impide salir de la carpeta. */
const NOMBRE_VALIDO = /^[0-9a-z-]+\.(jpg|png|webp|gif)$/;

/** Guarda los archivos en una carpeta (el volumen `adjuntos` en Docker). */
export class AlmacenEnDisco implements AlmacenDeArchivos {
  private readonly carpeta: string;

  constructor(carpeta: string) {
    this.carpeta = path.resolve(carpeta);
  }

  private ubicar(ruta: string) {
    if (!NOMBRE_VALIDO.test(ruta)) throw new Error(`Nombre de archivo no válido: ${ruta}`);
    return path.join(this.carpeta, ruta);
  }

  async escribir(ruta: string, datos: Uint8Array) {
    const destino = this.ubicar(ruta);
    await mkdir(this.carpeta, { recursive: true });
    // Se escribe aparte y luego se renombra: nunca queda un archivo a medias con el nombre final
    const temporal = path.join(this.carpeta, `.${randomUUID()}.tmp`);
    await writeFile(temporal, datos, { flag: 'wx' });
    await rename(temporal, destino);
  }

  async leer(ruta: string) {
    try {
      return new Uint8Array(await readFile(this.ubicar(ruta)));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return null;
      throw error;
    }
  }

  async borrar(ruta: string) {
    await rm(this.ubicar(ruta), { force: true });
  }

  async listar() {
    let nombres: string[];
    try {
      nombres = await readdir(this.carpeta);
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === 'ENOENT') return [];
      throw error;
    }
    const archivos = nombres.filter((n) => NOMBRE_VALIDO.test(n));
    return Promise.all(
      archivos.map(async (ruta) => ({
        ruta,
        modificadoEn: (await stat(path.join(this.carpeta, ruta))).mtime,
      })),
    );
  }
}
