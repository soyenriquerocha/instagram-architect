# Stickers de historias

Un sticker es el elemento que se pega encima de una historia. Algunos piden que la persona haga algo (participación);
otros solo informan o llevan a otro lado. **Por secuencia, un solo sticker de participación**, en la historia 2 o 3:
cada historia pierde gente, y lo que pide una acción va antes de la mitad.

## De participación (uno por secuencia)

| Sticker | Nombre en el JSON | Para qué sirve | Qué hacer con lo que contesten |
|---|---|---|---|
| Encuesta | `encuesta` | Elegir entre 2 a 4 opciones sin pensar mucho. | Enseña el resultado al día siguiente y di qué decidiste por eso. |
| Caja de preguntas | `preguntas` | Juntar dudas reales. | Las dudas que se repiten son ideas de reel (patrón `pregunta-de-cliente` de la skill `reel`). |
| Cuestionario | `cuestionario` | Poner a prueba lo que creen saber. | Si muchos fallan, ahí hay un `mito` para un reel. |
| Deslizador | `deslizador` | Medir qué tanto: antojo, miedo, interés. | Úsalo para decidir si vale la pena una pieza larga del tema. |
| Tu turno | `tu-turno` | Que respondan con su propia foto o historia. | Comparte (con permiso) las mejores al día siguiente. |

Quien responde por privado o contesta la caja de preguntas abre una conversación: se atiende con la skill `mensajes`.
**Nunca se le escribe a quien no respondió.**

## Informativos (no cuentan como participación)

| Sticker | Nombre en el JSON | Cuándo |
|---|---|---|
| Enlace | `enlace` | Solo al final (cierre, oferta o cómo pedirlo): saca a la gente de tus historias. |
| Cuenta regresiva | `cuenta-regresiva` | Algo con fecha: taller, lanzamiento, cierre de inscripciones. |
| Mención | `mencion` | Para nombrar a otra cuenta que participó, con su permiso. |
| Ubicación | `ubicacion` | Negocios con local o eventos en un lugar. |
| Música | `musica` | Ambiente; no sustituye al texto. |

Los nombres y formas de los stickers cambian con la app; si alguno ya no existe, usa el más parecido y dilo.
