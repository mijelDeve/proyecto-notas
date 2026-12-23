# Diseño

> **Estado: propuesta, pendiente de aprobación.**
> Muestra visual: `docs/muestra/index.html` (ábrela en el navegador; usa el tema del sistema y tiene un botón para cambiarlo).

## Dirección

Un cuaderno, no un tablero. La pantalla se llena de texto y la interfaz se aparta: mientras escribes solo quedan el título, el texto y un estado de guardado discreto. Superficies planas, una línea fina para separar y color solo donde significa algo.

- **Capturar primero.** El inbox abre con el campo de captura enfocado. En el celular, el campo vive abajo, sobre la navegación, al alcance del pulgar, como quien escribe un mensaje. Debajo de la cabecera, la lista de lo capturado, de lo más nuevo a lo más antiguo.
- **Ordenar es una nota a la vez.** La vista «Ordenar» muestra la nota completa en el centro y las acciones en una sola fila con su tecla: `Mover · M`, `Tarea · T`, `Archivar · A`, `Eliminar · E`, `Omitir · S`. Arriba, «Quedan 12». Sin rachas, puntos ni felicitaciones.
- **El árbol es un índice al lado del texto.** En escritorio, el árbol queda a la izquierda y la nota a la derecha, con su ruta arriba («Trabajo › Clientes › Acme»). En el celular se recorre nivel por nivel: cada nivel es una lista de una columna, con la ruta para volver.
- **Lectura cómoda.** El texto de la nota tiene un ancho de 68 caracteres, también en pantallas anchas.
- **Identidad propia, sin parecerse a Notion.** Nada de bloques con asas al pasar el ratón, emojis de portada ni portadas de imagen. La nota se ve como una página de texto bien compuesta.
- **Controles de la skill:** `VARIANCE` baja, `MOTION` baja y `DENSITY` baja a media.

## Color

Un solo color de acento, el **verde pino**: botón principal, selección, foco, enlaces y el cursor del editor. Todo lo demás son grises cálidos, como papel y tinta.

| Token                  | Claro     | Oscuro    | Uso                                          |
| ---------------------- | --------- | --------- | -------------------------------------------- |
| `--lienzo`             | `#FAF9F6` | `#141413` | Fondo de la página y del editor              |
| `--superficie`         | `#FFFFFF` | `#1B1B19` | Campo de captura, menús, panel inferior      |
| `--superficie-hundida` | `#F1EFEA` | `#242421` | Fila seleccionada, bloque de código, cita    |
| `--borde`              | `#E6E3DC` | `#2F2E2B` | Separadores de una línea                     |
| `--borde-fuerte`       | `#8C887F` | `#75716A` | Bordes de campos y casillas (≥ 3:1)          |
| `--texto`              | `#1D1C1A` | `#ECEAE5` | Texto de las notas y de la interfaz          |
| `--texto-secundario`   | `#4D4A45` | `#B9B5AD` | Ruta, fechas y metadatos                     |
| `--texto-tenue`        | `#6B675F` | `#8F8B83` | Marcadores de posición y ayudas (≥ 4.5:1)    |
| `--acento`             | `#2F6B4F` | `#7CC4A0` | Botón principal, enlaces, selección, foco    |
| `--acento-texto`       | `#FFFFFF` | `#0E1F16` | Texto sobre el acento                        |
| `--acento-suave`       | `#E6F0EA` | `#1C2E24` | Nota abierta en el árbol, selección de texto |
| `--peligro`            | `#B42318` | `#F38A80` | Eliminar, error de guardado                  |
| `--aviso`              | `#8A5A00` | `#E7B54A` | Sin conexión, captura por enviar, conflicto  |

Contraste medido sobre `--lienzo`, `--superficie` y `--superficie-hundida`: el texto queda entre 4.6:1 y 17:1, y los bordes de controles entre 3.1:1 y 3.8:1. Los estados se comunican siempre con icono y texto, nunca solo con color: «Guardado», «Guardando…», «Sin conexión», «No se guardó» y «Por enviar».

## Tipografía

**Figtree** (OFL), una sola familia para la interfaz y las notas, servida por la propia aplicación. Es una sans geométrica suave, cálida y muy legible en párrafos largos. El código usa la monoespaciada del sistema (`ui-monospace`).

| Token         | Tamaño / interlineado   | Peso | Uso                                        |
| ------------- | ----------------------- | ---- | ------------------------------------------ |
| `titulo-nota` | 30 / 38 (móvil 26 / 34) | 650  | Título de la nota                          |
| `h1` de nota  | 24 / 32                 | 640  | Título 1 dentro del editor                 |
| `h2` de nota  | 20 / 28                 | 620  | Título 2                                   |
| `h3` de nota  | 17 / 26                 | 620  | Título 3                                   |
| `texto-nota`  | 17 / 28                 | 400  | Párrafos de la nota y del campo de captura |
| `interfaz`    | 15 / 22 (móvil 16 / 24) | 450  | Árbol, listas, botones                     |
| `meta`        | 13 / 18                 | 450  | Ruta, fechas, estado de guardado           |
| `etiqueta`    | 13 / 16                 | 560  | Teclas, etiquetas de campos                |

- Los campos usan 16 px o más en el celular (`texto-nota` es 17 px), para evitar el zoom de iOS.
- `tabular-nums` en fechas, horas y contadores.
- Mayúscula solo inicial. Sin mayúsculas sostenidas ni etiquetas monoespaciadas decorativas.
- Fechas relativas cortas en listas: «hace 5 min», «ayer», «lun 21 dic»; la fecha completa aparece en el título del elemento.

## Espaciado y medidas

Base de 4 px. Escala: `4, 8, 12, 16, 24, 32, 48, 64`.

|                         | Móvil         | Escritorio                                |
| ----------------------- | ------------- | ----------------------------------------- |
| Margen de página        | 20 px         | 48 px alrededor de la columna de texto    |
| Ancho del texto         | Todo el ancho | `68ch` (≈ 680 px), centrado en su zona    |
| Fila del árbol y listas | 48 px         | 32 px (árbol) y 44 px (inbox)             |
| Controles               | 44 px de alto | 36 px de alto, área de clic ≥ 32 px       |
| Barra lateral           | —             | 272 px, se puede ocultar (`Ctrl/Cmd + \`) |

## Radios

| Token             | Valor | Uso                                             |
| ----------------- | ----- | ----------------------------------------------- |
| `--radio-control` | 8 px  | Botones, campos, filas seleccionadas            |
| `--radio-panel`   | 12 px | Menú `/`, buscador, diálogos                    |
| `--radio-hoja`    | 18 px | Esquinas superiores del panel inferior en móvil |

Sin tarjetas dentro de tarjetas. Las capturas del inbox son filas separadas por una línea, no tarjetas.

## Sombras

Planas salvo lo que flota:

| Token               | Claro                                                            | Oscuro                                          | Uso                                        |
| ------------------- | ---------------------------------------------------------------- | ----------------------------------------------- | ------------------------------------------ |
| `--sombra-flotante` | `0 10px 30px rgb(29 28 26 / .10), 0 1px 2px rgb(29 28 26 / .08)` | `0 10px 30px rgb(0 0 0 / .5)` + borde `--borde` | Menú `/`, buscador, panel inferior, avisos |

## Estructura

- **Celular:** navegación inferior con Inbox, Notas, Capturar y Buscar, con icono y texto, respetando `safe-area-inset-bottom`. «Capturar» abre el panel de captura desde cualquier pantalla. En el editor, la barra de formato sube sobre el teclado y la navegación inferior se oculta mientras escribes.
- **Escritorio (≥ 1024 px):** barra lateral con Inbox (y su número), Favoritas y el árbol; abajo, Archivo, Papelera y Ajustes. `Ctrl/Cmd + K` abre el buscador y `Ctrl/Cmd + Shift + Espacio` abre la captura desde cualquier pantalla (no choca con el navegador ni con el editor).
- **Nota:** ruta, título, estado de guardado a la derecha de la ruta, el texto y, al final, «Contiene» con las notas hijas.

## Movimiento

- Solo para explicar un cambio: abrir el panel inferior o el menú `/`, una nota que sale del inbox al ordenarla, el aviso de «Deshacer».
- 120–200 ms, `ease-out` fuerte (`cubic-bezier(0.23, 1, 0.32, 1)`), animando solo `transform` y `opacity`. Panel inferior: 240 ms con curva de cajón.
- **Nada se anima al escribir, al usar atajos ni al cambiar de nota.**
- Con `prefers-reduced-motion`, el resultado aparece sin desplazamiento.

## Estados

- **Cargando:** la forma del contenido (líneas de texto tenues), sin spinner de página completa.
- **Vacío:** el inbox vacío dice «Nada por ordenar» y deja el campo de captura listo. Una nota vacía muestra «Escribe o pulsa / para insertar».
- **Sin resultados:** «Nada coincide con “término”», con la opción de incluir el archivo.
- **Sin conexión:** aviso fijo y discreto arriba: «Sin conexión. Lo que captures se enviará al volver». Las capturas pendientes llevan el icono de nube tachada y «Por enviar».
- **Error de guardado:** «No se guardó. Tu texto sigue en este dispositivo», con «Reintentar». El aviso no se cierra solo.
- **Conflicto:** «Esta nota cambió en otro dispositivo», con «Quedarme con esta», «Usar la otra» y «Conservar ambas».
- **Contenido muy largo:** los títulos se cortan con elipsis en el árbol y las listas; la ruta abrevia los niveles del medio («Trabajo › … › Acme»).

## Accesibilidad

- Contraste AA en ambos temas (ver Color).
- Foco visible: anillo de 2 px en `--acento` con 2 px de separación.
- El árbol sigue el patrón `tree` (flechas para recorrer y abrir niveles). Reordenar y mover tienen el selector «Mover a…», sin arrastrar.
- Cada acción de «Ordenar» tiene botón y tecla; los gestos son un extra.
