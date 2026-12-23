#!/usr/bin/env bash
# Respaldo de Notas: la base y las imágenes, juntas. Una sin la otra no sirve (NOTAS.md §12).
#
# Uso, desde cualquier carpeta del servidor:
#   scripts/respaldo/respaldar.sh [carpeta-destino]        (por defecto ./respaldos del proyecto)
# Variables:
#   PROYECTO  nombre del proyecto de Docker Compose (por defecto: notas)
#
# Deja dos archivos con la misma fecha:
#   notas-AAAAMMDD-HHMMSS.dump            la base (pg_dump, formato propio, comprimido)
#   notas-adjuntos-AAAAMMDD-HHMMSS.tar.gz el volumen de imágenes
set -euo pipefail

cd "$(dirname "$0")/../.."
PROYECTO="${PROYECTO:-notas}"
DESTINO="$(realpath -m "${1:-./respaldos}")"
FECHA="$(date +%Y%m%d-%H%M%S)"
BASE="notas-$FECHA.dump"
IMAGENES="notas-adjuntos-$FECHA.tar.gz"
mkdir -p "$DESTINO"

# 1. Primero la base. Las imágenes van después: así cada imagen que la base nombra ya está en disco.
docker compose -p "$PROYECTO" exec -T db pg_dump -U notas -d notas --format=custom >"$DESTINO/$BASE.parcial"
mv "$DESTINO/$BASE.parcial" "$DESTINO/$BASE"

# 2. El volumen de imágenes, montado solo para lectura.
docker run --rm \
  -v "${PROYECTO}_adjuntos:/datos:ro" \
  -v "$DESTINO:/destino" \
  alpine:3 tar -czf "/destino/$IMAGENES.parcial" -C /datos .
mv "$DESTINO/$IMAGENES.parcial" "$DESTINO/$IMAGENES"

# 3. Un respaldo vacío no es un respaldo.
if [ ! -s "$DESTINO/$BASE" ] || [ ! -s "$DESTINO/$IMAGENES" ]; then
  echo "Error: el respaldo quedó vacío." >&2
  exit 1
fi
echo "Base:     $DESTINO/$BASE"
echo "Imágenes: $DESTINO/$IMAGENES"
