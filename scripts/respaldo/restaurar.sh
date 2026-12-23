#!/usr/bin/env bash
# Restaura Notas desde un respaldo de respaldar.sh.
# BORRA la base y las imágenes actuales del proyecto y pone las del respaldo.
#
# Uso:
#   scripts/respaldo/restaurar.sh <notas-FECHA.dump> <notas-adjuntos-FECHA.tar.gz>
# Variables:
#   PROYECTO       nombre del proyecto de Docker Compose (por defecto: notas)
#   SIN_PREGUNTAR  1 para no pedir confirmación (solo para la prueba automática)
set -euo pipefail

if [ $# -ne 2 ]; then
  echo "Uso: $0 <notas-FECHA.dump> <notas-adjuntos-FECHA.tar.gz>" >&2
  exit 2
fi
BASE="$(realpath "$1")"
IMAGENES="$(realpath "$2")"
cd "$(dirname "$0")/../.."
PROYECTO="${PROYECTO:-notas}"
C=(docker compose -p "$PROYECTO")

if [ "${SIN_PREGUNTAR:-}" != "1" ]; then
  echo "Se reemplazarán la base y las imágenes del proyecto «$PROYECTO» por:"
  echo "  $BASE"
  echo "  $IMAGENES"
  read -r -p "Escribe RESTAURAR para continuar: " respuesta
  [ "$respuesta" = "RESTAURAR" ] || { echo "Cancelado."; exit 1; }
fi

# La aplicación se detiene para que nadie escriba durante la restauración
"${C[@]}" stop app
"${C[@]}" up -d --wait db

# 1. La base: se recrea vacía y se carga el respaldo; cualquier error detiene todo
"${C[@]}" exec -T db psql -U notas -d postgres -v ON_ERROR_STOP=1 \
  -c 'drop database if exists notas with (force)' \
  -c 'create database notas owner notas'
"${C[@]}" exec -T db pg_restore -U notas -d notas --exit-on-error <"$BASE"

# 2. Las imágenes: se vacía el volumen y se extrae el respaldo (conserva dueño y permisos)
docker run --rm \
  -v "${PROYECTO}_adjuntos:/datos" \
  -v "$(dirname "$IMAGENES"):/origen:ro" \
  alpine:3 sh -c "find /datos -mindepth 1 -delete && tar -xzf '/origen/$(basename "$IMAGENES")' -C /datos"

"${C[@]}" up -d --wait app
echo "Restauración terminada."
