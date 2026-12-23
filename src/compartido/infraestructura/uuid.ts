import { randomUUID } from 'node:crypto';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

/** Un id que no es UUID no existe: se descarta antes de consultar (PostgreSQL lo rechazaría). */
export const esUuid = (valor: string) => UUID.test(valor);

export const nuevoUuid = () => randomUUID();
