#!/bin/sh
set -e
# Aplica las migraciones pendientes y arranca el servidor.
node /app/setup.cjs
exec node /app/server.js
