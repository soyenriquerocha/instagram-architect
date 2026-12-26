# Cambios

Todo cambio que notes va aquí, en español y en palabras simples. Formato:
[Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/), versiones [semver](https://semver.org/lang/es/).

## [Sin publicar]

## [1.0.3] · 2026-12-25

### Arreglado
- La guardia ya no frena una búsqueda en tu código cuando la frase termina en espacio (`grep -rn "def " src/`): la
  confundía con buscar en toda la carpeta. Lo que toca tu archivo de llaves se sigue frenando.

## [1.0.2] · 2026-12-13

### Cambiado
- Portada nueva con el estilo de tododeia: el nombre del producto en grande («Instagram Architect»), el color de la
  herramienta, los íconos 3D y el monito de tododeia. Una sola portada sirve para tema claro y oscuro, con versión quieta
  para quien pidió menos movimiento.
- El README ahora explica con imágenes: la conversación de ejemplo, cómo funciona en 5 pasos, la carpeta que te arma,
  las skills en tarjetas y qué hace la guardia. El texto original sigue ahí, plegado debajo de cada imagen.
- `assets/social-preview.png` nuevo, a partir de la portada.

## [1.0.1] · 2026-12-12

### Agregado
- El agente sugiere Zernio (con el link de Enrique) para conectar la plataforma: una vez al elegir conectores en
  `empezar` y otra solo si quieres publicar, programar o leer métricas sin conector. Nunca es requisito: pegar o
  exportar sigue valiendo.

### Arreglado
- Guardia: también pide tu «sí» si se escribe en la API de Meta o de Zernio con `method=POST` en la dirección (incluso
  por WebFetch), con un `Method-Override`, con `curl -T` o con `--upload-file`.
- `armar-laminas.mjs` y `gancho.mjs`: un JSON que es `null` ya no los tumba con una traza de Node; avisan claro.
- `revisar-mensaje.mjs`: «venta-directa» también atrapa pedir la compra en el primer mensaje («compra mi curso»,
  «inscríbete», «aparta tu lugar»).
- El ejemplo de `empezar` le pone al agente un nombre propio («Horno») y la entrevista ya no propone «el agente de …».

### Documentado
- `SECURITY.md`: la guardia no cuida sus propios archivos (`.claude/hooks/`, `.claude/settings.json`); eso lo cuida
  Claude Code.

## [1.0.0] · 2026-12-12

### Agregado
- `empezar`: te entrevista (máximo 3 preguntas por mensaje) y arma en tu proyecto tu agente de Instagram: `CLAUDE.md`,
  memoria con tu voz, marca y metas, reglas, los subagentes estratega y editor-de-voz y permisos sanos. Primero te muestra el plan y
  escribe solo con tu «sí».
- `evolucionar`: revisa tus resultados con números y su fuente, te propone cambios a la memoria del agente y los
  aplica con tu «sí», incluida la memoria que aprende (`ganchos.json`, `lexico.json`, revisada por
  `validar-memoria.mjs`). Incluye una plantilla para programarlo cada semana.
- `exportar`: copia las skills a tu proyecto para usarlas sin el plugin.
- `reel`: tres ganchos puntuados y un guion por tomas que mide su duración en sílabas.
- `caption`: escribe el texto de la publicación y lo pasa por 12 revisiones por código antes de entregarlo.
- `carrusel`: escribe las láminas y las exporta a PNG de 1080×1350 con Chrome en tu computadora.
- `historias`: arma la secuencia del día con un sticker de participación.
- `comentar`: propone tres comentarios distintos para publicaciones de otras cuentas, que suman y no venden.
- `responder`: ordena los comentarios que te llegaron, los cuenta y redacta las respuestas una por una.
- `mensajes`: redacta el mensaje privado y hasta dos seguimientos, uno por uno.
- `perfil`: puntúa tu perfil sobre 100 y reescribe primero lo que más resta.
- `plan-semanal`: arma el plan de la semana a la medida de tus horas y revisa la mezcla.
- `referentes`: saca qué se repite en lo que les funciona a otras cuentas, con los datos que tú pegas.
- `auditoria`: compara tus mejores y peores piezas con tus estadísticas y dice cuánta confianza da la muestra.
- `reciclar`: convierte un video, clase o artículo largo en las piezas de la semana.
- `humanizar`: le quita a un texto las muletillas de IA en español con un léxico propio, mide siete señales antes y
  después y lo acerca a tu voz.
- La guardia: pide tu aprobación antes de publicar, mandar o gastar, y se niega si Claude corre sin supervisión.
  Viaja también en la carpeta de tu agente (`.claude/hooks/`), así que sigue cuidando aunque no esté el plugin.
- Reglas de Instagram en la guardia: todo lo que publica, manda o gasta por Zernio o Meta pide tu aprobación; robots,
  librerías no oficiales y acciones en masa se niegan.
- Subagentes `estratega` (planes y análisis largos) y `editor-de-voz` (dice si un texto suena a ti), más el `revisor`
  que revisa la carpeta del agente antes de entregarla.
- README en español e inglés, imágenes de portada (oscura y clara, animada y fija) e imagen para redes.
