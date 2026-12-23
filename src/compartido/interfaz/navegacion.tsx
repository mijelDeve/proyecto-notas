'use client';

import { InboxIcon, PlusIcon, Settings2Icon } from 'lucide-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';

const esActual = (ruta: string, href: string) => ruta === href || ruta.startsWith(`${href}/`);

const enlaceLateral =
  'rounded-control text-texto aria-[current=page]:bg-acento-suave [@media(hover:hover)]:hover:bg-hundida flex min-h-8 items-center gap-2.5 px-2.5';
const enlaceInferior =
  'text-secundario aria-[current=page]:text-acento flex min-h-14 flex-col items-center justify-center gap-0.5 text-[12px] leading-[14px] font-semibold';

/**
 * Barra lateral en escritorio y barra inferior en el celular (docs/diseno.md).
 * `alCapturar` abre la captura desde cualquier pantalla.
 */
export function Navegacion({ enInbox, alCapturar }: { enInbox: number; alCapturar: () => void }) {
  const ruta = usePathname();
  const actual = (href: string) => (esActual(ruta, href) ? 'page' : undefined);
  const numero: ReactNode =
    enInbox > 0 ? (
      <span className="text-secundario cifras ml-auto text-[13px]">{enInbox}</span>
    ) : null;

  return (
    <>
      <aside className="border-borde sticky top-0 hidden h-dvh w-[272px] shrink-0 flex-col border-r px-3 py-4 lg:flex">
        <p className="px-2.5 pb-3 text-[15px] font-semibold">Notas</p>
        <nav aria-label="Principal" className="flex flex-1 flex-col gap-0.5 text-[15px]">
          <Link href="/inbox" aria-current={actual('/inbox')} className={enlaceLateral}>
            <InboxIcon className="text-secundario size-[18px]" aria-hidden />
            Inbox
            {numero}
          </Link>
          <div className="border-borde mt-auto flex flex-col gap-0.5 border-t pt-2">
            <Link href="/ajustes" aria-current={actual('/ajustes')} className={enlaceLateral}>
              <Settings2Icon className="text-secundario size-[18px]" aria-hidden />
              Ajustes
            </Link>
          </div>
        </nav>
      </aside>

      <nav
        aria-label="Principal"
        className="nav-inferior border-borde bg-superficie fixed inset-x-0 bottom-0 z-40 grid grid-cols-3 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <Link href="/inbox" aria-current={actual('/inbox')} className={enlaceInferior}>
          <InboxIcon className="size-5" aria-hidden />
          Inbox
        </Link>
        <button type="button" onClick={alCapturar} className={`pulsable ${enlaceInferior}`}>
          <PlusIcon className="size-5" aria-hidden />
          Capturar
        </button>
        <Link href="/ajustes" aria-current={actual('/ajustes')} className={enlaceInferior}>
          <Settings2Icon className="size-5" aria-hidden />
          Ajustes
        </Link>
      </nav>
    </>
  );
}
