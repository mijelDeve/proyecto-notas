import { SelectorDeTema } from '@/compartido/interfaz/selector-de-tema';

export const metadata = { title: 'Ajustes' };

export default function PaginaDeAjustes() {
  return (
    <div className="mx-auto max-w-[68ch] lg:mx-0">
      <h1 className="mb-6 text-[22px] leading-7 font-semibold">Ajustes</h1>
      <SelectorDeTema />
    </div>
  );
}
