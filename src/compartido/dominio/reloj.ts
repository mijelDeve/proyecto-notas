/** Puerto para la fecha y hora actuales: permite probar el dominio con un reloj fijo. */
export interface Reloj {
  ahora(): Date;
  /** Zona IANA de la aplicación, por ejemplo `America/Lima`. */
  readonly zonaHoraria: string;
}
