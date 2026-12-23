import type { Reloj } from './reloj';

/** Reloj fijo para las pruebas. Por defecto: miércoles 23 de diciembre de 2026, 10:00 en Lima. */
export class RelojFijo implements Reloj {
  constructor(
    private instante = new Date('2026-12-23T15:00:00Z'),
    readonly zonaHoraria = 'America/Lima',
  ) {}

  ahora(): Date {
    return new Date(this.instante);
  }

  fijar(iso: string): void {
    this.instante = new Date(iso);
  }
}
