# Papeles y estructura del caption

El caption (el texto que va debajo de una publicación) cambia según lo que haga el resto de la pieza. Antes de
escribir, decide su papel.

## Los dos papeles

| Papel | Cuándo | Qué hace la primera línea | Largo cómodo |
|---|---|---|---|
| `acompana` | El reel o el carrusel ya dicen la idea. | Agrega algo que el video no dijo: el contexto, el dato extra o la pregunta. No repite el gancho. | Hasta 900 caracteres. |
| `protagonista` | El texto es la pieza (una foto sencilla, una reflexión, una historia). | Hace de gancho: tiene que entenderse sola y dar ganas de tocar «más». | Hasta 1600 caracteres. |

Si dudas: con video o carrusel, casi siempre es `acompana`.

## Estructura

1. **Primera línea** que se entiende sola, con un dato o algo en juego, en 110 caracteres o menos. Es un criterio propio
   de este plugin, no una cifra de Instagram: cuánto se ve antes de «más» cambia con el teléfono, el tamaño de letra y
   la versión de la app, y Instagram no lo publica. 110 deja margen para que la idea quepa entera en pantallas chicas.
2. **Cuerpo** en párrafos cortos (280 caracteres o menos) con una línea en blanco entre uno y otro.
3. **Un pedido.** Si hay memoria, el `PEDIDO_PRINCIPAL` de `memoria/metas.md`. Si es comentar una palabra clave: una
   sola palabra, en mayúsculas, sin tildes, de 3 a 12 letras (`GUIA`, no `MI GUÍA`).
4. **De 0 a 3 etiquetas al final** (#), que digan de qué trata. Nada de etiquetas de relleno como `#viral` o `#parati`.

## Palabras de búsqueda

Instagram también encuentra publicaciones por las palabras del texto. Los temas por los que quieres que te encuentren
van como frase natural en el cuerpo («cómo cotizar un logo»), no solo como etiqueta. `revisar-caption.mjs --temas`
comprueba que estén.

## Sin enlaces

Un enlace en el caption no se puede tocar. Va en la bio, en una historia con sticker de enlace o por mensaje privado
(skill `mensajes`).

## Texto alternativo

Una frase que describe la imagen para quien usa lector de pantalla: qué se ve, no qué opinas. «Mujer frente a una
mesa con tres pasteles de chocolate», no «el mejor pastel de la ciudad».

## Las 12 revisiones del script

| # | Revisión | Qué revisa | Nivel |
|---|---|---|---|
| 1 | `largo` | Máximo de Instagram (si está verificado) y largo cómodo según el papel. | falla / aviso |
| 2 | `primera-linea` | 110 caracteres o menos. | falla |
| 3 | `primera-linea-concreta` | Un dato o algo en juego en la primera línea. | aviso |
| 4 | `parrafos` | Párrafos de 280 caracteres o menos, con aire entre ellos. | aviso |
| 5 | `un-pedido` | Una sola cosa pedida. Cero es aviso; dos o más, falla. | aviso / falla |
| 6 | `palabra-clave` | Una palabra, mayúsculas, sin tildes, 3 a 12 letras; la que se pidió. | falla |
| 7 | `enlaces` | Ninguna dirección web en el texto. | falla |
| 8 | `etiquetas` | Hasta 3, al final, sin relleno; más que el máximo verificado es falla. | aviso / falla |
| 9 | `emojis` | Uno por párrafo como mucho, nunca dos seguidos; con `--sin-emojis`, ninguno. | aviso / falla |
| 10 | `busqueda` | Cada tema de `--temas` aparece como palabras normales. | aviso |
| 11 | `promesas` | Nada de «garantizado», «sin esfuerzo» ni «gana X en N días». | falla |
| 12 | `trato` | No mezcla tú, usted y vos. | aviso |

Veredicto: «listo» sin fallas ni avisos, «revisar» con solo avisos (se corrigen o se justifican en una línea),
«corregir» con alguna falla.
