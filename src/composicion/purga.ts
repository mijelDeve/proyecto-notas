import 'server-only';
import { adjuntos, notas } from './contenedor';

const CADA = 6 * 60 * 60 * 1000;

/**
 * Borra lo que lleva más de 30 días en la papelera y luego las imágenes que ya ninguna nota usa.
 * Nunca lanza: los errores se registran.
 */
async function purgar() {
  try {
    const borradas = await notas.purgarPapelera();
    if (borradas > 0) console.info(`[papelera] ${borradas} notas borradas definitivamente`);
  } catch (error) {
    console.error('[papelera] No se pudo limpiar la papelera', error);
  }
  try {
    const limpias = await adjuntos.limpiarAdjuntos();
    if (limpias.adjuntos + limpias.archivos > 0) {
      console.info(
        `[adjuntos] ${limpias.adjuntos} imágenes sin uso y ${limpias.archivos} archivos sueltos borrados`,
      );
    }
  } catch (error) {
    console.error('[adjuntos] No se pudieron limpiar las imágenes', error);
  }
}

let iniciada = false;

/** Al arrancar y luego cada 6 horas. */
export function iniciarPurgaDeLaPapelera() {
  if (iniciada) return;
  iniciada = true;
  void purgar();
  setInterval(() => void purgar(), CADA).unref();
}
