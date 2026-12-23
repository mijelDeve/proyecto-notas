/** Carpeta de las imágenes: en Docker, el volumen `adjuntos` (NOTAS.md §9 y §12). */
export interface AlmacenDeArchivos {
  escribir(ruta: string, datos: Uint8Array): Promise<void>;
  /** `null` si el archivo no existe. */
  leer(ruta: string): Promise<Uint8Array | null>;
  borrar(ruta: string): Promise<void>;
  listar(): Promise<readonly { readonly ruta: string; readonly modificadoEn: Date }[]>;
}
