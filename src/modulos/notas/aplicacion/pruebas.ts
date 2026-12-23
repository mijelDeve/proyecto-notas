import { RelojFijo } from '@/compartido/dominio/pruebas';
import type { Nota } from '../dominio/nota';
import type { DependenciasDeNotas } from './dependencias';
import type { RepositorioDeNotas } from './puertos/repositorio-de-notas';

/** Repositorio en memoria para probar los casos de uso sin base de datos. */
export class NotasEnMemoria implements RepositorioDeNotas {
  readonly notas = new Map<string, Nota>();

  async buscar(id: string) {
    return this.notas.get(id) ?? null;
  }

  async crearSiNoExiste(nota: Nota) {
    const existente = this.notas.get(nota.id);
    if (existente) return { nota: existente, creada: false };
    this.notas.set(nota.id, nota);
    return { nota, creada: true };
  }

  async listarInbox() {
    return [...this.notas.values()]
      .filter((n) => n.enInbox && !n.archivadaEn && !n.eliminadaEn)
      .sort((a, b) => b.capturadaEn.getTime() - a.capturadaEn.getTime());
  }

  async contarInbox() {
    return (await this.listarInbox()).length;
  }

  async conDescendientes(id: string) {
    const raiz = this.notas.get(id);
    if (!raiz) return [];
    const resultado = [raiz];
    for (let i = 0; i < resultado.length; i++) {
      const madre = resultado[i]!;
      resultado.push(...[...this.notas.values()].filter((n) => n.padreId === madre.id));
    }
    return resultado;
  }

  async eliminadasJuntas(eliminacionId: string) {
    return [...this.notas.values()].filter((n) => n.eliminacionId === eliminacionId);
  }

  async actualizarEstados(notas: readonly Nota[]) {
    for (const n of notas) this.notas.set(n.id, n);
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
