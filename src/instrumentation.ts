// Arranque del servidor de Next.js: inicia la limpieza periódica de la papelera.
export async function register() {
  if (process.env.NEXT_RUNTIME !== 'nodejs') return;
  const { iniciarPurgaDeLaPapelera } = await import('./composicion/purga');
  iniciarPurgaDeLaPapelera();
}
