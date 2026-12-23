# Notas

Notas personales con inbox: capturar en segundos y ordenar después. La especificación está en `NOTAS.md`; los cambios respecto de ella, en `docs/decisiones.md`.

## Desarrollo

```bash
cp .env.example .env
pnpm install
pnpm db:up          # PostgreSQL 17 en 127.0.0.1:5502
pnpm db:migrate
pnpm dev            # http://127.0.0.1:3600
```

Revisión completa: `pnpm check` (tipos, lint, pruebas y compilación), `pnpm test:integration` y `pnpm test:e2e`.

## Servidor

```bash
cp .env.example .env   # define POSTGRES_PASSWORD y APP_BIND (la IP de Tailscale del servidor)
docker compose up -d --build
```

Las migraciones se aplican solas al arrancar. La app no tiene login: publícala solo en la IP de tu VPN. La base y el volumen `adjuntos` se respaldan juntos: ver [docs/respaldos.md](docs/respaldos.md).
