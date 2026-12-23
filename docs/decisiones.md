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

## Etapa 1: inbox

- **Dónde vive la captura.** La captura crea una Nota, así que su caso de uso y su persistencia están en el módulo `notas`. El módulo `inbox` tiene la interfaz: el campo, la lista, la cola sin conexión y las Server Actions. Así no hace falta un puerto entre dos módulos que comparten la misma entidad.
- **`posicion` vacía en el inbox.** Una nota del inbox no tiene lugar entre hermanas; recibe su `posicion` al moverla al árbol (etapa 2).
- **Hora de captura del futuro.** Si el reloj del dispositivo está adelantado, se guarda la hora del servidor.
- **Límite de una captura:** 20 000 caracteres (también para la API de captura).
- **El id lo genera el dispositivo** (UUID v7, con `crypto.getRandomValues`). `crypto.randomUUID` solo existe con HTTPS.
- **Cola sin conexión.** IndexedDB guarda cada captura antes de enviarla y la borra cuando el servidor la confirma. Se reintenta al abrir la app, al volver a ella y al recuperar la conexión. Si el servidor rechaza una captura (algo que el campo ya evita), no se pierde: aparece con «Volver a editar», que devuelve el texto al campo.
- **El botón de guardar no se activa hasta que la página carga.** Antes, enviar el formulario recargaría la página y perdería el texto. Lo escrito antes de cargar tiene prioridad sobre el borrador guardado.
- **El botón de guardar no le quita el foco al campo.** El teclado del celular sigue abierto para la siguiente idea, y la barra no se mueve a mitad del toque.
- **PWA.** Hay manifiesto, iconos y un acceso directo «Capturar» (`/inbox?capturar=1`). Sin HTTPS no se instala ni hay service worker (ver «Sin login ni HTTPS»).
- **Navegación de esta etapa.** Inbox, Capturar y Ajustes. Notas y Buscar se suman cuando existan (etapas 2 y 3); no se muestran destinos vacíos.
- **Tema por dispositivo.** Ajustes guarda «Como el sistema», «Claro» u «Oscuro» en el navegador, y se aplica antes de pintar para que no parpadee.
- **Enter en PC.** Con puntero fino (PC), Enter guarda y Shift + Enter hace otra línea; en el celular, Enter es salto de línea y se guarda con el botón. Ctrl/Cmd + Enter guarda en ambos.
- **Atajo global de captura:** `Ctrl/Cmd + Shift + Espacio`. En el inbox enfoca su campo; en otras pantallas abre un panel.

## Etapa 2: notas

- **Orden entre hermanas:** índice fraccionario en base 62 (`dominio/posicion.ts`). Subir o bajar cambia solo la clave de esa nota. La columna `posicion` usa `COLLATE "C"` para ordenar byte a byte, igual que en el código.
- **Primera línea guardada:** `primera_linea` se calcula al guardar. Así, el árbol y las listas muestran el título visible sin leer el contenido. El título sigue sin guardarse cuando está vacío (§7).
- **Conflictos:** cada guardado manda la versión con que se empezó a escribir. El `UPDATE` solo se aplica si esa versión sigue siendo la guardada; si no, vuelve la otra versión y se elige entre «Quedarme con esta», «Usar la otra» o «Conservar ambas». «Conservar ambas» guarda lo escrito aquí como copia («… (copia)») junto a la nota.
- **Texto sin confirmar:** queda en `localStorage` (`notas:sin-guardar:<id>`) hasta que el servidor lo confirma. Al abrir la nota se recupera y se reenvía con su versión original; si la nota cambió entretanto, aparece el conflicto.
- **Guardado:** 800 ms después de la última tecla, al cambiar de pantalla, al ocultar la pestaña y al volver la conexión. Sin red, se reintenta cada 5 s. Escribir no recarga la página; solo se actualiza el árbol cuando cambia el título visible.
- **Movimientos:** se hacen dentro de una transacción con `pg_advisory_xact_lock`, para que dos movimientos simultáneos no formen un ciclo (probado en integración).
- **Restaurar sin madre:** si la nota madre está archivada, en la papelera o borrada, la nota vuelve a la raíz y se avisa.
- **Purga de la papelera:** `src/instrumentation.ts` la ejecuta al arrancar y luego cada 6 horas, a través de `composicion/purga.ts`.
- **Celular:** la navegación inferior era Inbox, Notas, Capturar y Ajustes hasta la etapa 3 (ver abajo).
- **Árbol lateral:** se envía completo (id, madre, título, favorita), sin contenido; 5 000 notas se leen en menos de 1 s (prueba de integración). Los niveles abiertos se recuerdan en el dispositivo.
- **Enlaces:** solo `http`, `https` y `mailto`. Pegar conserva la estructura y descarta estilos porque el esquema del editor no tiene colores ni fuentes.
- **Imágenes del editor y su limpieza:** resueltas en la etapa 4 (ver abajo).

## Etapa 3: ordenar y buscar

- **Ordenar el inbox** (`/inbox/ordenar`): una captura a la vez, de la más antigua a la más nueva. Acciones: Mover (M), Archivar (A), Eliminar (E) y Omitir (S). Deshacer con Z o Ctrl/Cmd+Z, que deshace la última acción aunque su aviso ya se haya cerrado. Las teclas no tienen animación. En el celular, las acciones van en una barra fija sobre la navegación.
- **«Convertir en tarea» (T)** no está todavía: depende de la integración con `mis-tareas` (etapa 5).
- **Omitidas:** al terminar, se ofrece revisar otra vez las que omitiste. Omitir no cambia nada en la base.
- **Selección múltiple** en la lista del inbox: Mover, Archivar y Eliminar varias juntas, con Deshacer. Mover varias y devolverlas al inbox pasan en una sola transacción. Una nota que ya tiene hijas no vuelve al inbox (el inbox es plano).
- **Eliminar varias:** cada nota recibe su propio identificador de eliminación, así Deshacer las devuelve todas y la papelera las sigue mostrando por separado.
- **Búsqueda** (`/buscar?q=…&archivo=1`): la consulta vive en la dirección. PostgreSQL filtra con `LIKE` sobre `texto_busqueda`, que está en minúsculas, sin tildes e indexado con trigramas. Trae hasta 200 candidatas, que la aplicación ordena: primero las que coinciden en el título, luego las más recientes. Se muestran 50 y se avisa si hay más. Se busca desde 2 letras. El archivo solo se incluye si se pide; la papelera nunca.
- **Ctrl/Cmd + K** abre la búsqueda sin animación; si ya estás en ella, enfoca el campo. Flecha abajo pasa del campo a los resultados.
- **Celular:** la navegación inferior queda Inbox, Notas, Capturar y Buscar. Ajustes, Archivo y Papelera se abren desde la pantalla Notas, que también se marca activa en esas tres pantallas.

## Etapa 4: imágenes, exportación y respaldo

- **Módulos nuevos:** `adjuntos` (imágenes) y `exportacion` (zip en Markdown), como en NOTAS.md §5. Se comunican con `notas` solo a través de la composición.
- **Tipo real:** se reconoce por los primeros bytes del archivo (JPG, PNG, WebP o GIF), nunca por la extensión ni por lo que declara el navegador. SVG no se acepta. Máximo 10 MB; el servidor deja de leer apenas se pasa.
- **Nombre en disco:** `<uuid>.<ext>` generado por la aplicación. El nombre original solo se guarda para mostrarlo. El almacén rechaza cualquier otro nombre, así que no se puede salir de la carpeta.
- **Sin login:** las imágenes se sirven sin sesión, igual que el resto de la app (decisión del proyecto: solo 127.0.0.1 o la VPN). Se sirven con `nosniff`, `Content-Security-Policy: sandbox` y caché inmutable.
- **Subidas desde otros sitios:** la subida exige la cabecera `x-notas-subida`. Un formulario o un `fetch` de otro sitio no puede enviarla, porque la app no da permiso CORS.
- **Al pegar HTML** solo se aceptan las imágenes de esta app. Las de otros sitios o en `data:` se descartan: las imágenes viven en el volumen propio.
- **Cuándo se borra una imagen:** no se borra con su nota, porque puede estar copiada en otra. La limpieza (al arrancar y cada 6 horas) borra las imágenes que ninguna nota usa (tampoco en la papelera) desde hace 7 días, y los archivos sin fila de una subida fallida tras 1 hora. Quitar una imagen del texto no la borra enseguida: Deshacer la recupera.
- **Clave foránea escrita a mano:** `adjuntos.nota_id → notas.id` está en la migración 0002 y no en el esquema de Drizzle, porque un esquema no importa la tabla de otro módulo. Al borrar la nota queda en `null`.
- **JSON simple al guardar:** el editor convierte el documento en JSON simple antes de enviarlo. ProseMirror guarda los atributos de la imagen en objetos que una Server Action no transmite, y la imagen perdía su dirección.
- **Exportación:** un zip con una carpeta raíz `notas-AAAA-MM-DD/` y dentro `Notas/` (el árbol), `Inbox/`, `Archivo/` e `imagenes/`. Una nota es `Nombre.md`; si contiene otras, van en la carpeta `Nombre/` junto a ella. Los nombres quitan caracteres no válidos en Windows, macOS y Linux, evitan los reservados de Windows y resuelven los repetidos con « (2)», sin distinguir mayúsculas. La papelera no se exporta. El zip se arma mientras se descarga, un archivo a la vez.
- **Respaldo:** `scripts/respaldo/` respalda y restaura la base y el volumen juntos, y `probar-restauracion.sh` lo prueba de punta a punta. Sumarlo a Databasus y Backrest queda pendiente hasta que estén instalados en el servidor (ver docs/respaldos.md).
- **Dockerfile:** la carpeta `/datos/adjuntos` se crea con dueño `notas`. Sin esto, el volumen nuevo sería de root y las subidas fallarían en el servidor.
