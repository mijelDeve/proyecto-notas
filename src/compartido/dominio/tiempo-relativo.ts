/** Día del calendario (AAAA-MM-DD) de un instante en una zona IANA. */
function dia(instante: Date, zona: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone: zona,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(instante);
}

const sinPunto = (texto: string) => texto.replace('.', '');

/**
 * Fecha corta y relativa para las listas (docs/diseno.md): «hace un momento», «hace 5 min»,
 * «hace 3 h», «ayer», «lun 21 dic» o «21 dic 2025».
 */
export function tiempoRelativo(fecha: Date, ahora: Date, zona: string): string {
  const segundos = Math.round((ahora.getTime() - fecha.getTime()) / 1000);
  const hoy = dia(ahora, zona);
  if (segundos < 60) return 'hace un momento';
  if (segundos < 3600) return `hace ${Math.floor(segundos / 60)} min`;
  if (dia(fecha, zona) === hoy) return `hace ${Math.floor(segundos / 3600)} h`;
  if (dia(fecha, zona) === dia(new Date(ahora.getTime() - 86_400_000), zona)) return 'ayer';
  const partes = new Intl.DateTimeFormat('es-PE', {
    timeZone: zona,
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).formatToParts(fecha);
  const parte = (tipo: string) => sinPunto(partes.find((p) => p.type === tipo)?.value ?? '');
  const mismoAno = dia(fecha, zona).slice(0, 4) === hoy.slice(0, 4);
  return mismoAno
    ? `${parte('weekday')} ${parte('day')} ${parte('month')}`
    : `${parte('day')} ${parte('month')} ${parte('year')}`;
}

/** Fecha y hora completas, para el atributo `title` y los lectores de pantalla. */
export function fechaCompleta(fecha: Date, zona: string): string {
  return new Intl.DateTimeFormat('es-PE', {
    timeZone: zona,
    dateStyle: 'long',
    timeStyle: 'short',
    hourCycle: 'h23',
  }).format(fecha);
}

/** Solo el día: «22 de enero de 2027». */
export function fechaDelDia(fecha: Date, zona: string): string {
  return new Intl.DateTimeFormat('es-PE', { timeZone: zona, dateStyle: 'long' }).format(fecha);
}
