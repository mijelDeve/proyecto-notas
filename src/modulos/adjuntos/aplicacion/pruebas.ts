import { RelojFijo } from '@/compartido/dominio/pruebas';
import type { Adjunto } from '../dominio/imagen';
import type { DependenciasDeAdjuntos } from './dependencias';
import type { AlmacenDeArchivos } from './puertos/almacen-de-archivos';
import type { RepositorioDeAdjuntos } from './puertos/repositorio-de-adjuntos';

export class AdjuntosEnMemoria implements RepositorioDeAdjuntos {
  readonly filas = new Map<string, Adjunto>();
  constructor(readonly notas: Set<string>) {}

  async guardar(adjunto: Adjunto) {
    if (!adjunto.notaId || !this.notas.has(adjunto.notaId)) return false;
    this.filas.set(adjunto.id, adjunto);
    return true;
  }
  async buscar(id: string) {
    return this.filas.get(id) ?? null;
  }
  async todos() {
    return [...this.filas.values()];
  }
  async borrar(ids: readonly string[]) {
    for (const id of ids) this.filas.delete(id);
  }
}

export class ArchivosEnMemoria implements AlmacenDeArchivos {
  readonly archivos = new Map<string, { datos: Uint8Array; modificadoEn: Date }>();
  constructor(private readonly reloj: RelojFijo) {}

  async escribir(ruta: string, datos: Uint8Array) {
    this.archivos.set(ruta, { datos, modificadoEn: this.reloj.ahora() });
  }
  async leer(ruta: string) {
    return this.archivos.get(ruta)?.datos ?? null;
  }
  async borrar(ruta: string) {
    this.archivos.delete(ruta);
  }
  async listar() {
    return [...this.archivos].map(([ruta, a]) => ({ ruta, modificadoEn: a.modificadoEn }));
  }
}

export function dependenciasDePrueba(notas: string[] = []) {
  const reloj = new RelojFijo();
  const disponibles = new Set(notas);
  const usados = new Set<string>();
  let n = 0;
  const adjuntos = new AdjuntosEnMemoria(new Set(notas));
  const archivos = new ArchivosEnMemoria(reloj);
  const deps: DependenciasDeAdjuntos = {
    adjuntos,
    archivos,
    notaDisponible: async (id) => disponibles.has(id),
    enUso: async () => usados,
    reloj,
    nuevoId: () => `00000000-0000-4000-8000-${String(++n).padStart(12, '0')}`,
  };
  return { deps, adjuntos, archivos, reloj, disponibles, usados };
}
