# Respaldos de Notas

La base de datos y el volumen de imágenes se respaldan **juntos**: una nota sin sus imágenes, o
imágenes sin la base que las nombra, no sirven (NOTAS.md §12). La exportación a Markdown de
Ajustes es para llevarse las notas y no reemplaza el respaldo.

## Qué hay que respaldar

| Qué                          | Dónde está en el servidor                                            |
| ---------------------------- | -------------------------------------------------------------------- |
| Base `notas` (PostgreSQL 17) | Contenedor `notas-db-1`, volumen `notas_pgdata`. No publica puertos. |
| Imágenes                     | Volumen `notas_adjuntos` (`/datos/adjuntos` dentro de la app)        |

## Respaldo manual

Desde la carpeta del proyecto en el servidor:

```sh
scripts/respaldo/respaldar.sh /ruta/de/respaldos
```

Deja `notas-FECHA.dump` (la base) y `notas-adjuntos-FECHA.tar.gz` (las imágenes). La base se
copia primero, así toda imagen que la base nombra ya está en el archivo de imágenes.

## Restaurar

```sh
scripts/respaldo/restaurar.sh notas-FECHA.dump notas-adjuntos-FECHA.tar.gz
```

Pide escribir `RESTAURAR`. Detiene la app, recrea la base, reemplaza el volumen de imágenes y
vuelve a arrancar.

## Prueba de restauración

`scripts/respaldo/probar-restauracion.sh` hace el recorrido completo en un proyecto de Docker
aparte (`notas-prueba-respaldo`, puerto 3650), sin tocar la instalación real:

1. levanta una instalación vacía con la imagen actual;
2. crea una nota con una imagen;
3. respalda;
4. borra contenedores y volúmenes;
5. restaura;
6. comprueba la nota, la imagen byte a byte y que se pueden subir imágenes nuevas.

Se ejecutó con éxito el 23 de diciembre de 2026 en Docker (WSL) local.

## Sumarlo al sistema de respaldos del servidor

Cuando Databasus y Backrest estén instalados (Parte 2 de `proyecto-backups`):

- **Databasus:** agregar la base `notas` (servidor `notas-db-1`, puerto 5432, red `notas_default`)
  con el usuario de solo lectura para respaldos. Diaria, con las otras bases.
- **Backrest:** agregar el volumen de imágenes como origen de **solo lectura**
  (`/var/lib/docker/volumes/notas_adjuntos/_data`), en el mismo plan que las exportaciones de
  Databasus.
- **DbGate:** volver a ejecutar `instalar-dbgate.sh` para que muestre la base nueva.

Todo esto cambia el servidor: se hace con confirmación, paso a paso.
