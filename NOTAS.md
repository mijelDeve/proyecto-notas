# Sistema de notas personales con inbox

> Especificación para construir el proyecto con Claude Code.
> Lee el documento completo antes de escribir código. Construye **una etapa a la vez** (sección 13) y detente al final de cada una para que la revise.

## 1. Objetivo

Aplicación web privada, para una sola persona, con dos usos:

1. **Capturar** en segundos todo lo que me viene a la mente.
2. **Guardar y encontrar** notas organizadas dentro de otras notas.

Principio central: **capturar no exige decidir nada.** Ordenar es un paso posterior.

Interfaz en español. Se usa en celular y computadora, con prioridad para la captura desde el celular.

## 2. Alcance

### Versión 1
- Inbox con captura rápida, también sin conexión
- Flujo para ordenar el inbox
- Notas dentro de notas, sin límite de niveles
- Editor de texto enriquecido con menú `/` e imágenes
- Búsqueda, favoritos, archivo y papelera
- Exportación a Markdown

### Versión 2
- Enlaces entre notas con `[[ ]]` y lista de menciones
- Etiquetas y plantillas
- Historial de versiones
- Vincular notas con proyectos
- Captura por voz o Telegram

### Fuera de alcance
- Bases de datos, tablas con propiedades, tableros y calendario
- Colaboración, comentarios, permisos y notas públicas
- Edición sin conexión: en la versión 1, sin internet solo se puede **capturar**
- App nativa

## 3. Conceptos

Solo existe una entidad: **Nota**. El inbox no es otro sistema, sino las notas que todavía no tienen lugar.

| Situación | Significado |
|---|---|
| En inbox | Capturada, sin ordenar. No aparece en el árbol |
| En el árbol | Tiene lugar: en la raíz o dentro de otra nota |
| Archivada | Fuera del árbol, pero se conserva y se puede buscar |
| En papelera | Se elimina definitivamente a los 30 días |

## 4. Stack

| Área | Elección |
|---|---|
| Framework | Next.js, última versión estable con parches de seguridad, App Router |
| Lenguaje | TypeScript en modo `strict` |
| Estilos | Tailwind CSS, con tokens propios en variables CSS |
| Componentes base | shadcn/ui, adaptados al diseño del proyecto |
| Editor | Tiptap, solo extensiones de código abierto |
| Base de datos | PostgreSQL 17, con la extensión `pg_trgm` |
| ORM | Drizzle |
| Validación | Zod, solo en los bordes |
| Captura sin conexión | PWA con service worker e IndexedDB |
| Pruebas | Vitest y Playwright, en móvil y escritorio |
| Despliegue | Docker Compose en mi servidor |

Consulta la documentación de la versión instalada de cada librería. No asumas APIs de memoria.

## 5. Arquitectura

- **Screaming Architecture:** las carpetas nombran el negocio.
- **Hexagonal:** el dominio no conoce Next.js, React, Tiptap, Drizzle ni HTTP.

```text
src/
├── app/                          # Rutas delgadas, sin reglas de negocio
│   ├── (privado)/
│   │   ├── inbox/
│   │   ├── notas/[id]/
│   │   ├── buscar/
│   │   ├── archivo/
│   │   └── papelera/
│   └── api/v1/capturas/
│
├── modulos/
│   ├── notas/                    # Nota, árbol, archivo y papelera
│   │   ├── dominio/
│   │   │   ├── nota.ts
│   │   │   ├── mover-nota.ts
│   │   │   └── errores.ts
│   │   ├── aplicacion/
│   │   │   ├── puertos/
│   │   │   ├── guardar-contenido.ts
│   │   │   ├── mover-nota.ts
│   │   │   └── eliminar-nota.ts
│   │   ├── infraestructura/
│   │   ├── interfaz/             # Árbol, editor y Server Actions
│   │   └── index.ts              # Única API pública del módulo
│   ├── inbox/                    # Capturar, ordenar y cola sin conexión
│   ├── busqueda/
│   ├── adjuntos/
│   ├── exportacion/
│   └── tareas/                   # Puerto hacia el sistema mis-tareas
│
├── compartido/                   # Resultado, Reloj, conexión y sistema de diseño
└── composicion/                  # Conecta los puertos con sus adaptadores
```

### Reglas obligatorias
1. Las dependencias apuntan hacia adentro: `infraestructura` e `interfaz` → `aplicacion` → `dominio`.
2. `dominio` es TypeScript puro, sin librerías externas.
3. Un módulo solo importa de otro a través de su `index.ts`.
4. Rutas y Server Actions validan, llaman a un caso de uso y traducen el resultado. Nada más.
5. Los errores esperados se devuelven como `Resultado`, no como excepciones.
6. ESLint debe hacer fallar la revisión si se incumplen las reglas 1, 2 o 3.

**Sin exceso de abstracción:** crea puertos solo en fronteras reales. Sin buses de eventos, CQRS ni contenedores de inyección de dependencias.

Nombres de negocio en español, sin tildes ni `ñ` en el código.

## 6. Modelo de datos

### Nota

| Campo | Detalle |
|---|---|
| `id` | UUID. En las capturas lo genera el dispositivo |
| `padreId` | Opcional. Sin valor = raíz o inbox |
| `enInbox` | Booleano. Si es verdadero, `padreId` debe estar vacío |
| `titulo` | Puede estar vacío |
| `contenido` | JSON del editor. Es la fuente de verdad |
| `textoBusqueda` | Título y texto en minúsculas y sin tildes. Se calcula al guardar |
| `posicion` | Clave de orden entre hermanas (índice fraccionario) |
| `icono` | Opcional |
| `favorita` | Booleano |
| `version` | Entero que aumenta con cada guardado |
| `capturadaEn` | Hora real de la captura, aunque se haya enviado después |
| `archivadaEn` | Opcional |
| `eliminadaEn`, `eliminacionId` | Opcionales. El segundo agrupa lo que se eliminó junto |
| `tareaExternaId` | Opcional. Tarea creada en `mis-tareas` |
| `creadaEn`, `actualizadaEn` | |

### Adjunto
`id`, `notaId`, `nombreOriginal`, `tipo`, `tamano`, `ruta`, `creadoEn`

Agrega restricciones en la base para `enInbox` y para impedir que una nota sea su propia madre.

## 7. Reglas de negocio

### Árbol
- Una nota no puede moverse dentro de sí misma ni de una descendiente. Comprobarlo dentro de una transacción que evite movimientos simultáneos.
- Al mover una nota, se mueven también las que contiene.
- No se puede mover una nota dentro de otra que esté en inbox, archivada o en papelera.
- Mover sin conexión o con error revierte la interfaz y muestra el motivo.

### Título
- Si está vacío, se muestra la primera línea del contenido. Si tampoco hay contenido, "Sin título".
- Ese texto se calcula para mostrarlo; no se guarda como título.

### Guardado
- Automático, poco después de dejar de escribir y al salir de la nota.
- Estado visible y discreto: `Guardando`, `Guardado`, `Sin conexión` o `Error`.
- Cada guardado envía la `version` que tenía. Si la nota cambió en otro dispositivo, **no se sobrescribe**: el usuario elige quedarse con una versión o conservar ambas, creando una copia.
- Si falla un guardado, el texto permanece en el dispositivo hasta que se confirme.

### Archivo y papelera
- Archivar o eliminar una nota incluye a sus descendientes. Antes se indica cuántas son.
- Restaurar recupera todo lo que se eliminó junto, con su estructura.
- Si la nota madre ya no está disponible, se restaura en la raíz y se avisa.
- Tras eliminar, se ofrece "Deshacer" durante unos segundos.
- A los 30 días se borran definitivamente las notas y sus adjuntos.

## 8. Inbox

### Captura
- Campo enfocado al abrir. Lo único obligatorio es escribir algo.
- Guardar vacía el campo y lo deja listo para la siguiente idea.
- Escritorio: `Ctrl/Cmd + Enter` guarda. Un atajo abre la captura desde cualquier pantalla, sin chocar con los del navegador ni los del editor.
- Celular: acción principal al alcance del pulgar y acceso directo desde el icono de la app instalada.
- Si se cierra la app a mitad de una idea, el borrador se conserva.

### Sin conexión
- La captura se guarda primero en IndexedDB y luego se envía.
- Se reintenta al abrir la app, al volver a ella y al recuperar la conexión. No depender de Background Sync, porque no está disponible en todos los navegadores.
- El `id` generado en el dispositivo hace que reenviar no cree duplicados.
- Las capturas por enviar se ven en el inbox con un indicador.
- Si la sesión venció, la captura no se pierde: se envía después de volver a entrar.

### Ordenar
Vista que muestra una nota a la vez, de la más antigua a la más nueva, con estas acciones:

| Acción | Resultado |
|---|---|
| Mover | Elegir destino con búsqueda y destinos recientes |
| Convertir en tarea | Crea la tarea en `mis-tareas` y archiva la nota, con enlace a la tarea |
| Archivar | La saca del inbox y la conserva |
| Eliminar | La envía a la papelera |
| Omitir | Pasa a la siguiente sin cambiar nada |

- Cada acción se puede deshacer, tiene botón y tecla propia. Los gestos son un complemento, nunca la única vía.
- Mostrar cuántas quedan. Sin rachas, puntos ni mensajes de culpa.
- También se pueden seleccionar varias desde la lista.

### API de captura

Para atajos del teléfono y futuras integraciones:

```http
POST /api/v1/capturas
Authorization: Bearer <token>
```

```json
{
  "id": "0194f3c2-7b1e-7c3a-9f52-3d8e6a1b4c70",
  "texto": "Idea para el proyecto",
  "capturadaEn": "2026-12-23T09:45:00-05:00"
}
```

- El token solo permite crear capturas: no lee ni modifica notas. Se guarda como hash y se puede revocar.
- Repetir el mismo `id` devuelve la captura existente, sin duplicarla ni modificarla.
- `id` es opcional; sin él, el servidor lo genera.
- Limitar el tamaño del texto y la frecuencia de peticiones.

## 9. Editor

- Párrafo, títulos 1 a 3, listas, casillas, cita, bloque de código, separador, enlace e imagen
- Negrita, cursiva, tachado y código en línea
- Menú `/` filtrable, incluida la opción **Nota**, que crea una nota dentro de la actual
- Atajos de Markdown al escribir: `#`, `-`, `[]`, `>` y ```` ``` ````
- Pegar conserva la estructura básica y descarta los estilos ajenos
- Al final de cada nota, lista de las notas que contiene. La jerarquía depende de `padreId`, no de un bloque dentro del texto
- En celular, barra de formato sobre el teclado que no tape el cursor
- Deshacer y rehacer

### Imágenes
- Pegar, arrastrar o elegir. Máximo 10 MB: JPG, PNG, WebP y GIF. No aceptar SVG.
- Verificar el tipo real del archivo, no solo su extensión.
- Guardar en un volumen propio con nombre generado y servir solo con sesión iniciada.

## 10. Pantallas

| Pantalla | Contenido |
|---|---|
| **Inbox** (inicio) | Captura, lista de pendientes y botón "Ordenar" |
| **Nota** | Ruta, título, editor y notas contenidas |
| **Buscar** | Resultados con fragmento y ruta |
| **Archivo** y **Papelera** | Restaurar o eliminar definitivamente |
| **Ajustes** | Tema, tokens, exportación y sesión |

**Escritorio:** barra lateral con Inbox, Favoritas y árbol. `Ctrl/Cmd + K` abre la búsqueda.

**Celular:** navegación inferior con Inbox, Notas, Capturar y Buscar. El árbol se recorre nivel por nivel, sin comprimir varios en pantalla. Mover se hace con un selector, no arrastrando.

### Búsqueda
- En títulos y contenido, sin distinguir tildes ni mayúsculas, con coincidencias parciales.
- Primero las coincidencias de título y luego por fecha de actualización.
- Incluye el inbox. El archivo aparece con un filtro; la papelera, no.
- Usar un índice `pg_trgm` sobre `textoBusqueda`. No agregar otro motor de búsqueda.

### Exportación
- Un `.zip` con archivos Markdown, carpetas según la jerarquía y las imágenes con rutas relativas.
- Resolver títulos repetidos y caracteres no válidos en nombres de archivo.
- Incluir inbox y archivo en carpetas separadas.

## 11. Diseño y móvil

### Skills

```bash
npx skills@latest add emilkowalski/skills
npx skills@latest add https://github.com/Leonxlnx/taste-skill --skill "design-taste-frontend"
```

| Momento | Skill |
|---|---|
| Definir la dirección visual y los tokens | `design-taste-frontend` |
| Construir componentes e interacciones | `emil-design-eng` |
| Revisar las animaciones | `review-animations` |

`design-taste-frontend` está orientada a landing pages y portafolios. Para esta herramienta diaria usa `VARIANCE` baja, `MOTION` baja y `DENSITY` baja a media: lo importante es leer y escribir.

Prioridad si hay conflicto: este documento → accesibilidad → `emil-design-eng` → `design-taste-frontend`. Si una skill no se puede instalar, avísame y continúa con estos criterios.

### Criterios
- Antes de programar pantallas, propón paleta, tipografía, espaciado y tokens en `docs/diseno.md` y espera mi aprobación.
- Tranquilo y legible. La interfaz se retira mientras escribo.
- Ancho de lectura de 65 a 75 caracteres.
- Identidad propia: no copiar la apariencia de Notion.
- Temas claro y oscuro.
- Evitar degradados morados, tarjetas dentro de tarjetas, emojis como iconos de interfaz y sombras excesivas.
- Diseñar los estados de carga, vacío, error, sin conexión y contenido muy largo.

### Móvil
- Diseñar primero para 375 px. Sin desplazamiento horizontal entre 320 y 1440 px.
- Áreas táctiles de 44 × 44 px como mínimo y campos con texto de 16 px o más.
- Respetar `safe-area-inset`, usar `dvh` y comprobar todo con el teclado abierto.
- Nada depende de `hover`.

### Movimiento y accesibilidad
- Animaciones menores a 300 ms, solo con `transform` y `opacity`. Ninguna al escribir ni al usar atajos.
- Respetar `prefers-reduced-motion`.
- WCAG 2.2 nivel AA, uso completo con teclado y foco visible.
- El árbol sigue el patrón accesible `tree`, y reordenar tiene alternativa sin arrastre.

## 12. Servidor, seguridad y respaldos

### Acceso
- Un solo usuario, sin registro público. Todas las rutas y adjuntos requieren sesión o token.
- **La PWA y la captura sin conexión requieren HTTPS.** No funcionan abriendo `http://IP:puerto` desde el celular. Resolverlo en la etapa 0 con un dominio y proxy inverso, o con una VPN que ofrezca HTTPS.
- Preferir acceso por VPN antes que publicar la app en internet.
- Limitar intentos de acceso y usar cookies `HttpOnly`, `Secure` y `SameSite`.
- No guardar en la caché del service worker el contenido de las notas. Solo la interfaz y las capturas por enviar.
- No registrar el contenido de las notas en los logs.

### Despliegue
- Proyecto de Docker Compose llamado `notas`, con base propia y volumen propio para adjuntos.
- No publicar el puerto de PostgreSQL.
- No modificar otros sistemas del servidor.
- Las migraciones se ejecutan antes de iniciar la app. Entregar `.env.example`.

### Respaldos
- La base y el volumen de adjuntos se respaldan **ambos**; uno sin el otro no sirve.
- Sumarlos al sistema de respaldos descrito en la Parte 2 de `PROYECTO.md`: la base en Databasus y los adjuntos en Backrest.
- Volver a ejecutar `instalar-dbgate.sh` para ver la nueva base.
- La exportación a Markdown es para llevarse las notas, no reemplaza el respaldo.

### Conexión con `mis-tareas`
- Mediante su API, nunca leyendo su base de datos.
- El módulo define el puerto `CreadorDeTareas`. Antes de escribir el adaptador, **pregúntame qué API ofrece `mis-tareas`** o pídeme acceso a su código.
- Enviar el `id` de la nota como clave para no crear tareas repetidas si se reintenta.
- Si la creación falla, la nota permanece en el inbox.
- Mientras la conexión no exista, no mostrar la opción.

## 13. Etapas

Al terminar cada etapa: ejecuta las pruebas, muestra capturas en 375 y 1440 px, resume lo hecho y **espera mi aprobación**.

**Etapa 0. Base**
- [x] Estructura, ESLint, base de datos, Docker y pruebas
- [x] Skills instaladas y `docs/diseno.md` aprobado
- [ ] Acceso privado y HTTPS funcionando desde mi celular

**Etapa 1. Inbox**
- [x] Captura, lista, borrador y archivar o eliminar
- [x] PWA instalable y captura sin conexión (sin HTTPS: solo la cola sin conexión, ver docs/decisiones.md)
- [ ] *Pausa: usarlo unos días desde el celular*

**Etapa 2. Notas**
- [x] Editor, guardado automático y control de conflictos (imágenes en la etapa 4)
- [x] Árbol, mover, favoritas, archivo y papelera

**Etapa 3. Ordenar y buscar**
- [ ] Flujo para ordenar el inbox
- [ ] Búsqueda

**Etapa 4. Imágenes, exportación y respaldo**
- [ ] Adjuntos y exportación a Markdown
- [ ] Base y adjuntos incluidos en los respaldos, con una restauración probada

**Etapa 5. Integraciones**
- [ ] API de captura con tokens
- [ ] Convertir en tarea de `mis-tareas`

## 14. Calidad

### Pruebas mínimas
- **Dominio:** ciclos al mover, orden entre hermanas, archivar y restaurar con descendientes, y madre no disponible.
- **Captura:** sin conexión, reenvío repetido, sesión vencida y cierre a mitad de una idea.
- **Edición:** cambios en dos dispositivos y fallo al guardar.
- **Seguridad:** adjuntos sin sesión, token revocado, token de captura intentando leer y archivo con extensión falsa.
- **Rendimiento:** árbol y búsqueda con 5 000 notas; una nota muy larga.

### Una etapa está terminada cuando
- [ ] Pasan tipos, lint, pruebas y compilación
- [ ] Se respetan las fronteras de arquitectura
- [ ] Funciona en 320, 375, 768 y 1440 px, en ambos temas
- [ ] Se puede usar solo con teclado
- [ ] No hay secretos en el repositorio

## 15. Instrucciones para el agente

1. Empieza por la etapa 0. Presenta un plan breve antes de escribir código.
2. **No perder texto del usuario** está por encima de cualquier otra consideración.
3. No agregues funciones fuera del alcance. Si crees que falta algo, proponlo.
4. Pregunta cuando una duda afecte los datos, la seguridad o la API. En lo demás, elige lo más simple y anótalo en `docs/decisiones.md`.
5. No debilites pruebas ni reglas de ESLint para que algo pase.
6. Pide confirmación antes de ejecutar en el servidor cualquier comando que cambie algo.

## 16. Decisiones pendientes

- [ ] Cómo tendrá HTTPS: dominio con proxy inverso o VPN
- [ ] Método de acceso: contraseña, passkey o enlace por correo
- [ ] Si el celular es Android o iPhone, para preparar el atajo de captura
- [ ] API disponible en `mis-tareas`
- [ ] Nombre del producto
