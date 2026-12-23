/** Caracteres que no valen en un nombre de archivo en Windows, macOS o Linux. */
const PROHIBIDOS = /[<>:"/\\|?*\u0000-\u001f\u007f]/g;
/** Nombres reservados en Windows, con o sin extensión. */
const RESERVADOS = /^(con|prn|aux|nul|com[0-9]|lpt[0-9])$/i;

export const LARGO_DE_NOMBRE = 80;

/** Un título convertido en nombre de archivo válido en cualquier sistema. */
export function nombreSeguro(titulo: string, porDefecto = 'Sin título'): string {
  let nombre = titulo
    .normalize('NFC')
    .replace(PROHIBIDOS, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^\.+/, '');
  // Por caracteres, no por unidades UTF-16: no se parte un emoji
  nombre = Array.from(nombre).slice(0, LARGO_DE_NOMBRE).join('');
  nombre = nombre.replace(/[. ]+$/, '');
  if (!nombre) nombre = porDefecto;
  if (RESERVADOS.test(nombre.split('.')[0] ?? '')) nombre = `_${nombre}`;
  return nombre;
}

/**
 * Nombres ya usados en una carpeta. Los repetidos reciben « (2)», « (3)»… Compara sin
 * distinguir mayúsculas, porque Windows y macOS no las distinguen.
 */
export class NombresDeUnaCarpeta {
  private readonly usados = new Set<string>();

  reservar(nombre: string): string {
    let elegido = nombre;
    for (let n = 2; this.usados.has(elegido.toLowerCase()); n++) elegido = `${nombre} (${n})`;
    this.usados.add(elegido.toLowerCase());
    return elegido;
  }
}
