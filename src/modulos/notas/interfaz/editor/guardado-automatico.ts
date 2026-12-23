'use client';

import type { Documento } from '../../dominio/documento';
import type { RespuestaDeGuardado } from '../acciones';
import { borrarSinGuardar, escribirSinGuardar, leerSinGuardar } from './guardado-local';

/** Espera tras la última tecla antes de guardar (NOTAS.md §7: «poco después de dejar de escribir»). */
export const ESPERA_AL_ESCRIBIR = 800;
const ESPERA_PARA_REINTENTAR = 5000;

export type Cambio = { readonly titulo: string; readonly contenido: Documento };
export type OtraVersion = Cambio & { readonly version: number };
export type Fase = 'guardado' | 'guardando' | 'sin-conexion' | 'error' | 'conflicto';

export type EstadoDelGuardado = {
  readonly fase: Fase;
  /** Motivo de un rechazo del servidor (por ejemplo, una nota demasiado grande). */
  readonly mensaje: string | null;
  readonly conflicto: OtraVersion | null;
};

type Enviar = (datos: {
  id: string;
  versionBase: number;
  titulo: string;
  contenido: Documento;
}) => Promise<RespuestaDeGuardado>;

const mismoTexto = (a: Cambio, b: Cambio) =>
  a.titulo === b.titulo && JSON.stringify(a.contenido) === JSON.stringify(b.contenido);

/**
 * Guardado automático de una nota. Cada guardado lleva la versión con que se empezó a escribir;
 * lo que el servidor no confirmó queda copiado en el dispositivo. Un guardado a la vez: lo
 * escrito mientras uno viaja se envía al terminar.
 */
export class GuardadoAutomatico {
  private version: number;
  private pendiente: Cambio | null = null;
  private enVuelo = false;
  private temporizador: ReturnType<typeof setTimeout> | undefined;
  private estado: EstadoDelGuardado = { fase: 'guardado', mensaje: null, conflicto: null };
  private readonly oyentes = new Set<() => void>();

  constructor(
    private readonly id: string,
    version: number,
    private readonly enviarAlServidor: Enviar,
  ) {
    this.version = version;
  }

  readonly suscribir = (oyente: () => void) => {
    this.oyentes.add(oyente);
    return () => this.oyentes.delete(oyente);
  };

  readonly leer = () => this.estado;

  private publicar(cambio: Partial<EstadoDelGuardado>) {
    this.estado = { ...this.estado, ...cambio };
    this.oyentes.forEach((o) => o());
  }

  private respaldar() {
    if (!this.pendiente) return;
    escribirSinGuardar(this.id, { versionBase: this.version, ...this.pendiente, en: Date.now() });
  }

  private programar(espera: number) {
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => void this.enviar(), espera);
  }

  /** Lo último escrito: se copia en el dispositivo y se envía poco después. */
  cambiar(cambio: Cambio) {
    this.pendiente = cambio;
    this.respaldar();
    if (this.estado.conflicto) return;
    const { fase } = this.estado;
    if (fase !== 'sin-conexion' && fase !== 'error') this.publicar({ fase: 'guardando' });
    if (!this.enVuelo) this.programar(ESPERA_AL_ESCRIBIR);
  }

  /** Envía ya lo pendiente (al salir de la nota, al ocultar la pestaña o al volver la red). */
  readonly enviar = async (): Promise<void> => {
    clearTimeout(this.temporizador);
    const cambio = this.pendiente;
    if (!cambio || this.enVuelo || this.estado.conflicto) return;
    this.enVuelo = true;
    this.publicar({ fase: 'guardando' });
    let reintentar = false;
    try {
      const r = await this.enviarAlServidor({ id: this.id, versionBase: this.version, ...cambio });
      if (r.ok) {
        this.version = r.version;
        if (this.pendiente === cambio) {
          this.pendiente = null;
          borrarSinGuardar(this.id);
          this.publicar({ fase: 'guardado', mensaje: null });
        } else {
          this.respaldar();
        }
      } else if (r.conflicto) {
        this.publicar({ fase: 'conflicto', conflicto: r.conflicto });
      } else {
        this.publicar({ fase: 'error', mensaje: r.mensaje });
      }
    } catch {
      // Sin red o servidor caído: el texto sigue en el dispositivo y se reintenta
      this.publicar({ fase: navigator.onLine ? 'error' : 'sin-conexion', mensaje: null });
      reintentar = true;
    } finally {
      this.enVuelo = false;
    }
    if (this.estado.conflicto) return;
    if (reintentar) this.programar(ESPERA_PARA_REINTENTAR);
    else if (this.pendiente && this.pendiente !== cambio) this.programar(ESPERA_AL_ESCRIBIR);
  };

  /**
   * Texto que quedó sin confirmar en este dispositivo, si difiere del guardado. Se vuelve a
   * enviar con la versión con que se empezó: si la nota cambió desde entonces, el servidor avisa.
   */
  recuperar(guardado: Cambio): Cambio | null {
    const local = leerSinGuardar(this.id);
    if (!local) return null;
    if (mismoTexto(local, guardado)) {
      borrarSinGuardar(this.id);
      return null;
    }
    this.version = local.versionBase;
    this.pendiente = { titulo: local.titulo, contenido: local.contenido };
    void this.enviar();
    return this.pendiente;
  }

  /** Lo pendiente o, si no hay, lo que muestra el editor. */
  loMio(actual: Cambio): Cambio {
    return this.pendiente ?? actual;
  }

  /** Quedarse con lo escrito aquí: se guarda encima de la otra versión. */
  quedarmeConLaMia(actual: Cambio) {
    const otra = this.estado.conflicto;
    if (!otra) return;
    this.version = otra.version;
    this.pendiente ??= actual;
    this.publicar({ conflicto: null });
    this.respaldar();
    void this.enviar();
  }

  /** Usar la otra versión: lo escrito aquí se descarta (o ya se guardó como copia). */
  usarLaOtra(): OtraVersion | null {
    const otra = this.estado.conflicto;
    if (!otra) return null;
    this.version = otra.version;
    this.pendiente = null;
    borrarSinGuardar(this.id);
    this.publicar({ fase: 'guardado', mensaje: null, conflicto: null });
    return otra;
  }

  detener() {
    clearTimeout(this.temporizador);
  }
}
