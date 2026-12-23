import { redirect } from 'next/navigation';

/** El inbox es la pantalla de inicio (NOTAS.md §10). */
export default function Inicio() {
  redirect('/inbox');
}
