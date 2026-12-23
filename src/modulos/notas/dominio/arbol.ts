import { errorDeNegocio } from '@/compartido/dominio/error-de-validacion';
import { exito, fallo, type Resultado } from '@/compartido/dominio/resultado';
import { documentoVacio, type Documento } from './documento';
import type { ErrorDeNotas } from './errores';
import { derivados, situacion, type Nota } from './nota';

export const LIMITE_DE_TITULO = 300;

/** Una nota puede recibir hijas solo si está en el árbol (NOTAS.md §7). */
const puedeTenerHijas = (nota: Nota) => situacion(nota) === 'arbol';

const destinoNoValido = () =>
  fallo(
    errorDeNegocio(
      'destino_no_valido',
      'No se puede poner una nota dentro de otra que está en el inbox, archivada o en la papelera.',
    ),
  );

function validarTitulo(titulo: string): Resultado<string, ErrorDeNotas> {
  const limpio = titulo.replace(/\s+/g, ' ').trim();
  if (limpio.length > LIMITE_DE_TITULO) {
    return fallo(
      errorDeNegocio(
        'titulo_demasiado_largo',
        `El título no puede pasar de ${LIMITE_DE_TITULO} caracteres.`,
        'titulo',
      ),
    );
  }
  return exito(limpio);
}

export type DatosDeNotaNueva = {
  readonly id: string;
  /** Sin madre: en la raíz, o en el inbox si `enInbox`. */
  readonly madre: Nota | null;
  readonly enInbox?: boolean;
  readonly titulo?: string;
  readonly contenido?: Documento;
  /** Posición al final de sus hermanas; las del inbox no tienen. */
  readonly posicion: string;
};

/** Crea una nota en el árbol (o en el inbox, para una copia de una nota del inbox). */
export function crearNota(datos: DatosDeNotaNueva, ahora: Date): Resultado<Nota, ErrorDeNotas> {
  if (datos.madre && !puedeTenerHijas(datos.madre)) return destinoNoValido();
  const titulo = validarTitulo(datos.titulo ?? '');
  if (!titulo.ok) return titulo;
  const contenido = datos.contenido ?? documentoVacio();
  const enInbox = !datos.madre && (datos.enInbox ?? false);
  return exito({
    id: datos.id,
    padreId: datos.madre?.id ?? null,
    enInbox,
    titulo: titulo.valor,
    contenido,
    ...derivados(titulo.valor, contenido),
    posicion: enInbox ? null : datos.posicion,
    icono: null,
    favorita: false,
    version: 1,
    capturadaEn: ahora,
    archivadaEn: null,
    eliminadaEn: null,
    eliminacionId: null,
    tareaExternaId: null,
    creadaEn: ahora,
    actualizadaEn: ahora,
  });
}

/** Nuevo título y contenido: aumenta la versión y recalcula lo derivado (NOTAS.md §7, Guardado). */
export function editarContenido(
  nota: Nota,
  cambios: { readonly titulo: string; readonly contenido: Documento },
  ahora: Date,
): Resultado<Nota, ErrorDeNotas> {
  if (nota.eliminadaEn) {
    return fallo(errorDeNegocio('nota_no_disponible', 'La nota está en la papelera.'));
  }
  const titulo = validarTitulo(cambios.titulo);
  if (!titulo.ok) return titulo;
  return exito({
    ...nota,
    titulo: titulo.valor,
    contenido: cambios.contenido,
    ...derivados(titulo.valor, cambios.contenido),
    version: nota.version + 1,
    actualizadaEn: ahora,
  });
}

/**
 * Mueve una nota (con todo lo que contiene) a la raíz o dentro de otra. No puede ir dentro de sí
 * misma ni de una descendiente: `ancestrosDelDestino` son los ids desde la raíz hasta el destino.
 */
export function mover(
  nota: Nota,
  destino: Nota | null,
  ancestrosDelDestino: readonly string[],
  posicion: string,
  ahora: Date,
): Resultado<Nota, ErrorDeNotas> {
  const donde = situacion(nota);
  if (donde === 'archivada' || donde === 'papelera') {
    return fallo(errorDeNegocio('nota_no_disponible', 'Restaura la nota antes de moverla.'));
  }
  if (destino) {
    if (destino.id === nota.id || ancestrosDelDestino.includes(nota.id)) {
      return fallo(
        errorDeNegocio(
          'movimiento_ciclico',
          'Una nota no puede ir dentro de sí misma ni de una nota que contiene.',
        ),
      );
    }
    if (!puedeTenerHijas(destino)) return destinoNoValido();
  }
  return exito({
    ...nota,
    padreId: destino?.id ?? null,
    enInbox: false,
    posicion,
    actualizadaEn: ahora,
  });
}

/** Cambia el orden entre hermanas, sin cambiar de madre. */
export function reordenar(
  nota: Nota,
  posicion: string,
  ahora: Date,
): Resultado<Nota, ErrorDeNotas> {
  if (situacion(nota) !== 'arbol') {
    return fallo(errorDeNegocio('no_se_puede_mover_ahi', 'Solo se ordenan las notas del árbol.'));
  }
  return exito({ ...nota, posicion, actualizadaEn: ahora });
}

export const marcarFavorita = (nota: Nota, favorita: boolean, ahora: Date): Nota => ({
  ...nota,
  favorita,
  actualizadaEn: ahora,
});

/**
 * Al restaurar: si la madre de la nota ya no está disponible, la nota vuelve a la raíz
 * (NOTAS.md §7). Devuelve si hubo que moverla, para avisar.
 */
export function ubicarAlRestaurar(
  nota: Nota,
  madre: Nota | null,
  posicionEnLaRaiz: string,
): { nota: Nota; aLaRaiz: boolean } {
  if (nota.padreId === null || (madre && puedeTenerHijas(madre))) return { nota, aLaRaiz: false };
  return { nota: { ...nota, padreId: null, posicion: posicionEnLaRaiz }, aLaRaiz: true };
}

/** Las notas de un grupo cuya madre no está en el grupo: las que encabezan lo restaurado. */
export function cabezasDelGrupo(grupo: readonly Nota[]): Nota[] {
  const ids = new Set(grupo.map((n) => n.id));
  return grupo.filter((n) => n.padreId === null || !ids.has(n.padreId));
}

/**
 * Devuelve al inbox una nota que se acababa de mover desde ahí (deshacer «Mover» al ordenar).
 * Una nota con hijas no puede volver: en el inbox no se contienen notas.
 */
export function devolverAlInbox(
  nota: Nota,
  tieneHijas: boolean,
  ahora: Date,
): Resultado<Nota, ErrorDeNotas> {
  if (situacion(nota) !== 'arbol' || tieneHijas) {
    return fallo(errorDeNegocio('no_se_puede_mover_ahi', 'Esta nota ya no puede volver al inbox.'));
  }
  return exito({ ...nota, padreId: null, enInbox: true, posicion: null, actualizadaEn: ahora });
}
