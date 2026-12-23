# Decisiones

Cambios respecto de `NOTAS.md` y decisiones tomadas donde la especificación deja margen.

## Sin login ni HTTPS (2026-12-23)

**Decisión del usuario:** es un sistema personal que vive en su servidor, así que no tiene login ni HTTPS. Reemplaza los puntos de §12 «Acceso» sobre sesión, cookies, límite de intentos y HTTPS, y la casilla «Acceso privado y HTTPS» de la etapa 0.

- **Cómo se protege:** la app se publica por defecto solo en `127.0.0.1`. En el servidor se pone `APP_BIND` con la IP de Tailscale, igual que Mis Tareas y Proyectos, así que solo se abre desde los equipos de la VPN.
- **Consecuencia:** sin HTTPS el navegador no registra el service worker. La app **no se instala como PWA ni abre sin conexión**. Lo que sí se mantiene: con la app abierta, las capturas se guardan primero en IndexedDB (que no exige HTTPS) y se envían al volver la conexión, sin duplicarse gracias al `id` del dispositivo. Si más adelante se activa HTTPS (por ejemplo con Tailscale Serve), el service worker se puede agregar sin cambiar el dominio.
- **API de captura (§8):** conserva su token Bearer, porque la usan atajos y otros sistemas, no el navegador.

## Puertos

- App: `3600` en desarrollo y en el servidor (allí 3300, 3400 y 3500 ya están ocupados). E2E: `3601`.
- PostgreSQL: sin puerto publicado en `docker-compose.yml` (§12). En desarrollo, `docker-compose.dev.yml` lo abre en `127.0.0.1:5502`; `pnpm db:up` y `pnpm db:down` ya lo incluyen.

## Base de la etapa 0

- Misma pila y misma configuración de arquitectura que Proyectos (ESLint con `eslint-plugin-boundaries`), para mantener un solo estilo entre los sistemas.
- `pg_trgm` se crea en la primera migración, junto con la tabla de notas (etapa 1). Desde PostgreSQL 13 es una extensión de confianza, así que el dueño de la base puede crearla sin superusuario.
- Las imágenes se guardan en el volumen `adjuntos`, montado en `/datos/adjuntos` (`ADJUNTOS_DIR`).

## Diseño

- Las skills `emil-design-eng` y `design-taste-frontend` están instaladas. `review-animations` no existe en el paquete de Emil Kowalski: para revisar las animaciones se usa `improve-animations`, del mismo paquete.
- Tipografía Figtree (OFL), propuesta por `design-taste-frontend`. Ver `docs/diseno.md`.

## Conexión con Mis Tareas (§12)

La API ya es conocida porque la construimos juntos: `POST /api/v1/tasks` con una clave Bearer de `API_KEYS`, idempotente por `externalId`. Se usará `externalId = nota-<id>` y el origen `notas`. Se implementa en la etapa 5.
