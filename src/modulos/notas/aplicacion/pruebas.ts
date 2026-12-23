import { RelojFijo } from '@/compartido/dominio/pruebas';
import { imagenesDelDocumento } from '../dominio/documento';
import { situacion, type Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';
import type {
  GrupoEnPapelera,
  RepositorioDeNotas,
  ResumenDeNota,
} from './puertos/repositorio-de-notas';

const resumen = (n: Nota): ResumenDeNota => ({
  id: n.id,
  padreId: n.padreId,
  enInbox: n.enInbox,
  titulo: n.titulo,
  primeraLinea: n.primeraLinea,
  posicion: n.posicion,
  favorita: n.favorita,
  archivadaEn: n.archivadaEn,
  actualizadaEn: n.actualizadaEn,
});

/** Orden byte a byte, como `COLLATE "C"` en PostgreSQL: las claves de posición no siguen reglas de idioma. */
const comparar = (x: string, y: string) => (x < y ? -1 : x > y ? 1 : 0);
const porPosicion = (a: ResumenDeNota, b: ResumenDeNota) =>
  comparar(a.posicion ?? '', b.posicion ?? '') || comparar(a.id, b.id);

/** Repositorio en memoria para probar los casos de uso sin base de datos. */
export class NotasEnMemoria implements RepositorioDeNotas {
  readonly notas = new Map<string, Nota>();

  private todas() {
    return [...this.notas.values()];
  }

  async buscar(id: string) {
    return this.notas.get(id) ?? null;
  }

  async crearSiNoExiste(nota: Nota) {
    const existente = this.notas.get(nota.id);
    if (existente) return { nota: existente, creada: false };
    this.notas.set(nota.id, nota);
    return { nota, creada: true };
  }

  async guardarSiVersion(nota: Nota, versionBase: number) {
    if (this.notas.get(nota.id)?.version !== versionBase) return false;
    this.notas.set(nota.id, nota);
    return true;
  }

  async actualizar(nota: Nota) {
    const actual = this.notas.get(nota.id);
    if (actual)
      this.notas.set(nota.id, { ...nota, contenido: actual.contenido, version: actual.version });
  }

  async actualizarEstados(notas: readonly Nota[]) {
    for (const n of notas) await this.actualizar(n);
  }

  async listarInbox() {
    return this.todas()
      .filter((n) => situacion(n) === 'inbox')
      .sort((a, b) => b.capturadaEn.getTime() - a.capturadaEn.getTime());
  }

  async contarInbox() {
    return (await this.listarInbox()).length;
  }

  async arbol() {
    return this.todas()
      .filter((n) => situacion(n) === 'arbol')
      .map(resumen)
      .sort(porPosicion);
  }

  async hijas(padreId: string | null) {
    return (await this.arbol()).filter((n) => n.padreId === padreId);
  }

  async posicionesDeHijas(padreId: string | null) {
    return this.todas()
      .filter((n) => n.padreId === padreId && !n.enInbox)
      .map((n) => n.posicion);
  }

  async ancestros(id: string) {
    const ruta: ResumenDeNota[] = [];
    let actual = this.notas.get(id);
    while (actual?.padreId) {
      const madre = this.notas.get(actual.padreId);
      if (!madre) break;
      ruta.unshift(resumen(madre));
      actual = madre;
    }
    return ruta;
  }

  async contarDescendientes(id: string) {
    return (await this.conDescendientes(id)).filter((n) => n.id !== id && !n.eliminadaEn).length;
  }

  async conDescendientes(id: string) {
    const raiz = this.notas.get(id);
    if (!raiz) return [];
    const resultado = [raiz];
    for (let i = 0; i < resultado.length; i++) {
      const madre = resultado[i]!;
      resultado.push(...this.todas().filter((n) => n.padreId === madre.id));
    }
    return resultado;
  }

  async buscarTexto(consulta: string, opciones: { incluirArchivo: boolean; limite: number }) {
    return this.todas()
      .filter((n) => !n.eliminadaEn && (opciones.incluirArchivo || !n.archivadaEn))
      .filter((n) => n.textoBusqueda.includes(consulta))
      .sort((a, b) => b.actualizadaEn.getTime() - a.actualizadaEn.getTime())
      .slice(0, opciones.limite)
      .map(resumen);
  }

  async contenidos(ids: readonly string[]) {
    return new Map(
      ids.flatMap((id) => {
        const n = this.notas.get(id);
        return n ? [[id, n.contenido] as const] : [];
      }),
    );
  }

  async noEliminadas() {
    return this.todas().filter((n) => !n.eliminadaEn);
  }

  async direccionesDeImagenes() {
    return [...new Set(this.todas().flatMap((n) => imagenesDelDocumento(n.contenido)))];
  }

  async archivadas() {
    return this.todas()
      .filter((n) => situacion(n) === 'archivada')
      .filter((n) => {
        const madre = n.padreId ? this.notas.get(n.padreId) : undefined;
        return madre?.archivadaEn?.getTime() !== n.archivadaEn?.getTime() || !!madre?.eliminadaEn;
      })
      .sort((a, b) => b.archivadaEn!.getTime() - a.archivadaEn!.getTime())
      .map(resumen);
  }

  async papelera(): Promise<GrupoEnPapelera[]> {
    const grupos = new Map<string, Nota[]>();
    for (const n of this.todas()) {
      if (n.eliminacionId) grupos.set(n.eliminacionId, [...(grupos.get(n.eliminacionId) ?? []), n]);
    }
    return [...grupos.entries()]
      .map(([eliminacionId, notas]) => {
        const ids = new Set(notas.map((n) => n.id));
        const cabeza = notas.find((n) => !n.padreId || !ids.has(n.padreId)) ?? notas[0]!;
        return {
          eliminacionId,
          eliminadaEn: cabeza.eliminadaEn!,
          cabeza: resumen(cabeza),
          cantidad: notas.length,
        };
      })
      .sort((a, b) => b.eliminadaEn.getTime() - a.eliminadaEn.getTime());
  }

  async eliminadasJuntas(eliminacionId: string) {
    return this.todas().filter((n) => n.eliminacionId === eliminacionId);
  }

  private async borrarConDescendientes(ids: string[]) {
    let total = 0;
    for (const id of ids) {
      for (const n of await this.conDescendientes(id)) total += Number(this.notas.delete(n.id));
    }
    return total;
  }

  async borrarDefinitivamente(eliminacionId: string) {
    return this.borrarConDescendientes(
      (await this.eliminadasJuntas(eliminacionId)).map((n) => n.id),
    );
  }

  async purgarEliminadasAntesDe(fecha: Date) {
    return this.borrarConDescendientes(
      this.todas()
        .filter((n) => n.eliminadaEn && n.eliminadaEn < fecha)
        .map((n) => n.id),
    );
  }

  enTransaccion<T>(operacion: (repositorio: RepositorioDeNotas) => Promise<T>): Promise<T> {
    return operacion(this);
  }
}

export function dependenciasDePrueba() {
  let contador = 0;
  const notas = new NotasEnMemoria();
  const reloj = new RelojFijo();
  const deps: DependenciasDeNotas = {
    notas,
    reloj,
    nuevoId: () => `00000000-0000-4000-8000-${String(++contador).padStart(12, '0')}`,
  };
  return { deps, notas, reloj };
}
