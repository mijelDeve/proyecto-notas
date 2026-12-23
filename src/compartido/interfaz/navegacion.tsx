'use client';

import {
  ArchiveIcon,
  FileTextIcon,
  InboxIcon,
  PlusIcon,
  SearchIcon,
  Settings2Icon,
  Trash2Icon,
} from 'lucide-react';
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
 * `lateral` es lo que va entre Inbox y los enlaces de abajo (favoritas y árbol).
 * `alCapturar` abre la captura desde cualquier pantalla.
 */
export function Navegacion({
  enInbox,
  alCapturar,
  lateral,
}: {
  enInbox: number;
  alCapturar: () => void;
  lateral?: ReactNode;
}) {
  const ruta = usePathname();
  const actual = (href: string) => (esActual(ruta, href) ? 'page' : undefined);
  const numero: ReactNode =
    enInbox > 0 ? (
      <span className="text-secundario cifras ml-auto text-[13px]">{enInbox}</span>
    ) : null;
  // En el celular, «Notas» incluye el archivo, la papelera, los ajustes y cada nota abierta
  const enNotas = ['/notas', '/archivo', '/papelera', '/ajustes'].some((h) => esActual(ruta, h));

  return (
    <>
      <aside className="border-borde sticky top-0 hidden h-dvh w-[272px] shrink-0 flex-col border-r px-3 py-4 lg:flex">
        <p className="px-2.5 pb-3 text-[15px] font-semibold">Notas</p>
        <nav aria-label="Principal" className="flex min-h-0 flex-1 flex-col text-[15px]">
          <Link href="/inbox" aria-current={actual('/inbox')} className={enlaceLateral}>
            <InboxIcon className="text-secundario size-[18px]" aria-hidden />
            Inbox
            {numero}
          </Link>
          <Link href="/buscar" aria-current={actual('/buscar')} className={enlaceLateral}>
            <SearchIcon className="text-secundario size-[18px]" aria-hidden />
            Buscar
            <kbd className="text-secundario ml-auto font-sans text-[12px]">Ctrl K</kbd>
          </Link>
          {lateral}
          <div className="border-borde mt-auto flex flex-col gap-0.5 border-t pt-2">
            <Link href="/archivo" aria-current={actual('/archivo')} className={enlaceLateral}>
              <ArchiveIcon className="text-secundario size-[18px]" aria-hidden />
              Archivo
            </Link>
            <Link href="/papelera" aria-current={actual('/papelera')} className={enlaceLateral}>
              <Trash2Icon className="text-secundario size-[18px]" aria-hidden />
              Papelera
            </Link>
            <Link href="/ajustes" aria-current={actual('/ajustes')} className={enlaceLateral}>
              <Settings2Icon className="text-secundario size-[18px]" aria-hidden />
              Ajustes
            </Link>
          </div>
        </nav>
      </aside>

      <nav
        aria-label="Principal"
        className="nav-inferior border-borde bg-superficie fixed inset-x-0 bottom-0 z-40 grid grid-cols-4 border-t pb-[env(safe-area-inset-bottom)] lg:hidden"
      >
        <Link href="/inbox" aria-current={actual('/inbox')} className={enlaceInferior}>
          <InboxIcon className="size-5" aria-hidden />
          Inbox
        </Link>
        <Link href="/notas" aria-current={enNotas ? 'page' : undefined} className={enlaceInferior}>
          <FileTextIcon className="size-5" aria-hidden />
          Notas
        </Link>
        <button type="button" onClick={alCapturar} className={`pulsable ${enlaceInferior}`}>
          <PlusIcon className="size-5" aria-hidden />
          Capturar
        </button>
        <Link href="/buscar" aria-current={actual('/buscar')} className={enlaceInferior}>
          <SearchIcon className="size-5" aria-hidden />
          Buscar
        </Link>
      </nav>
    </>
  );
}
