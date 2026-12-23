import type { Reloj } from '@/compartido/dominio/reloj';

export class RelojDelSistema implements Reloj {
  constructor(readonly zonaHoraria: string) {}

  ahora(): Date {
    return new Date();
  }
}
