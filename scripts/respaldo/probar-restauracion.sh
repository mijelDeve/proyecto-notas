#!/usr/bin/env bash
# Prueba de punta a punta en un proyecto de Docker aparte (nunca toca «notas»):
# crea una nota con imagen, respalda, borra todo (también los volúmenes), restaura y
# comprueba que la nota y la imagen vuelven byte a byte.
#
# Uso: scripts/respaldo/probar-restauracion.sh
set -euo pipefail

cd "$(dirname "$0")/../.."
export PROYECTO=notas-prueba-respaldo
export APP_BIND=127.0.0.1 APP_PORT=3650 POSTGRES_PASSWORD=prueba-respaldo
C=(docker compose -p "$PROYECTO")
URL="http://127.0.0.1:$APP_PORT"
TEMPORAL="$(mktemp -d)"
limpiar() {
  "${C[@]}" down -v --remove-orphans >/dev/null 2>&1 || true
  rm -rf "$TEMPORAL"
}
trap limpiar EXIT
sql() { "${C[@]}" exec -T db psql -U notas -d notas -v ON_ERROR_STOP=1 -tAc "$1"; }

echo "== 1. Arranca una instalación vacía"
"${C[@]}" up -d --build --wait

echo "== 2. Una nota con texto y una imagen"
NOTA="$(cat /proc/sys/kernel/random/uuid)"
sql "insert into notas (id, en_inbox, contenido, texto_busqueda, capturada_en, creada_en, actualizada_en)
     values ('$NOTA', true, '{\"type\":\"doc\",\"content\":[]}', 'prueba de respaldo', now(), now(), now())"
# PNG de 1×1
echo 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==' |
  base64 -d >"$TEMPORAL/original.png"
RESPUESTA="$(curl -fsS -X POST "$URL/api/adjuntos?nota=$NOTA" \
  -H 'x-notas-subida: 1' -H 'content-type: application/octet-stream' \
  --data-binary "@$TEMPORAL/original.png")"
DIRECCION="$(echo "$RESPUESTA" | sed -E 's/.*"direccion":"([^"]+)".*/\1/')"
sql "update notas set contenido = '{\"type\":\"doc\",\"content\":[{\"type\":\"paragraph\",\"content\":[{\"type\":\"text\",\"text\":\"Prueba de respaldo\"}]},{\"type\":\"image\",\"attrs\":{\"src\":\"$DIRECCION\"}}]}' where id = '$NOTA'"
echo "   nota $NOTA, imagen $DIRECCION"

echo "== 3. Respaldo"
scripts/respaldo/respaldar.sh "$TEMPORAL/respaldos"

echo "== 4. Se pierde todo: contenedores y volúmenes"
"${C[@]}" down -v
"${C[@]}" up -d --wait
[ "$(sql "select count(*) from notas")" = "0" ] || { echo "Error: la base no quedó vacía" >&2; exit 1; }
if curl -fs -o /dev/null "$URL$DIRECCION"; then echo "Error: la imagen no debería existir" >&2; exit 1; fi

echo "== 5. Restauración"
SIN_PREGUNTAR=1 scripts/respaldo/restaurar.sh "$TEMPORAL"/respaldos/notas-2*.dump "$TEMPORAL"/respaldos/notas-adjuntos-*.tar.gz

echo "== 6. Comprobación"
TEXTO="$(sql "select contenido->'content'->0->'content'->0->>'text' from notas where id = '$NOTA'")"
[ "$TEXTO" = "Prueba de respaldo" ] || { echo "Error: la nota no volvió ($TEXTO)" >&2; exit 1; }
curl -fsS "$URL$DIRECCION" -o "$TEMPORAL/restaurada.png"
cmp "$TEMPORAL/original.png" "$TEMPORAL/restaurada.png"
# La aplicación restaurada puede seguir subiendo imágenes (permisos del volumen)
curl -fsS -o /dev/null -X POST "$URL/api/adjuntos?nota=$NOTA" \
  -H 'x-notas-subida: 1' -H 'content-type: application/octet-stream' \
  --data-binary "@$TEMPORAL/original.png"
echo "OK: la nota y su imagen se restauraron completas."
