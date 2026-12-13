# El léxico de humanizar

El léxico vive en `assets/lexico.json`. Está armado a mano para el español de LATAM. Se compara sin tildes y sin
mayúsculas, así que «Potenciar» y «potenciar» son lo mismo.

## Contenido
- [Muletillas: 7 familias](#muletillas-7-familias)
- [Palabras infladas](#palabras-infladas)
- [Estructuras de plantilla](#estructuras-de-plantilla)
- [Tipografía e invisibles](#tipografía-e-invisibles)
- [Marcas coloquiales](#marcas-coloquiales)
- [Cómo crece con la memoria](#cómo-crece-con-la-memoria)

## Muletillas: 7 familias

Una muletilla es una frase hecha que ocupa lugar y no dice nada. Algunas tienen «cambio automático» (`auto: true`):
el script las quita o las cambia solo porque el cambio no altera el sentido. Las demás solo se marcan.

| Familia | Qué delata | Ejemplos |
|---|---|---|
| `apertura-inflada` | Arranques de ensayo escolar. Las que terminan en «de» casan también con «del», «de la», «de los» | «en el vertiginoso mundo de(l)», «hoy más que nunca» |
| `enfasis-vacio` | Subrayar sin dar el dato | «sin lugar a dudas», «cabe destacar que» |
| `conector-de-ensayo` | Transiciones de redacción formal | «en definitiva», «dicho esto», «asimismo» |
| `promesa-de-folleto` | Promesas de anuncio genérico | «al siguiente nivel», «desbloquea tu potencial» |
| `cierre-de-asistente` | Restos de una conversación con un asistente | «espero que esto te sirva», «aquí tienes» |
| `anzuelo-gastado` | Ganchos que todo el mundo ya leyó | «lo que nadie te dice», «quédate hasta el final» |
| `relleno-de-reunion` | Lenguaje de junta de oficina | «aportar valor», «de cara a», «al final del día» |

Cuando una muletilla abre la frase y se borra, la palabra que sigue hereda la mayúscula. La coma que la seguía
también se va.

## Palabras infladas

Unas 60 raíces (el principio de la palabra), por ejemplo `potenci` (potenciar, potencia tu), `optimiz`, `sinergi`,
`disrupt`. Casi todas solo se marcan con una sugerencia más llana, porque cambiar una palabra por raíz rompe la
conjugación. Se cambian solas solo las que traen ejemplo y cambio en pareja (por ejemplo «optimizar» → «mejorar»).
Una raíz puede traer `excepto`: palabras que empiezan igual pero son otra cosa y no se marcan (`potenci` no marca
«potencial», que es un sustantivo normal).

## Estructuras de plantilla

Se marcan con su línea y un consejo; nunca se reescriben solas.

| id | Cómo se ve | Qué hacer |
|---|---|---|
| `no-solo-sino` | «No se trata solo de X, sino de Y», «no es solo X, sino Y», «no solo X, también Y» | Di Y y ya |
| `no-es-x-es-y` | «No es X, es Y» | Afirma lo que sí es |
| `mas-que-un` | «Más que un curso, es…» | Nombra la cosa |
| `triada` | Tres palabras en fila, con o sin artículo («la estrategia, el contenido y la comunidad»), dos veces o más | Deja la más precisa |
| `titular-dos-puntos` | «Palabra: frase» en tres líneas o más | Escríbelo de corrido |
| `pregunta-y-respuesta` | «¿El resultado? Más ventas.» | Dilo sin la pregunta armada |
| `lista-de-emojis` | Tres líneas o más que empiezan con emoji | Frases cortas sin viñeta |
| `muro-de-etiquetas` | Seis etiquetas o más seguidas | Deja de 3 a 5 que alguien buscaría |
| `moraleja-final` | Última frase con «Recuerda…», «La verdad es que…» | Termina en el dato o la pregunta |
| `recuerda-sermon` | «Recuerda:» en cualquier parte, o una frase que arranca con «Recuerda que…» | Quítalo: si el dato es bueno, se recuerda solo |
| `gerundio-de-cierre` | «…, logrando resultados» | Parte la frase en dos |
| `adverbios-en-mente` | 3 o más «-mente» por cada 100 palabras | Quita la mitad |
| `mayusculas-gritadas` | Tres palabras o más en mayúsculas | Deja solo la palabra clave |
| `anzuelo-de-interaccion` | «Comenta si…», «etiqueta a alguien que…» | Un pedido concreto (skill caption) |
| `raya-de-inciso` | Dos rayas largas o más en medio de frases | Comas u otra frase |

Además, `limpiar.mjs` marca **frases parejas**: con 5 frases o más, si todas miden casi lo mismo en sílabas.

## Tipografía e invisibles

- **Invisibles**: se quita todo carácter de formato (categoría Unicode `Cf`: espacios de ancho cero, marcas de
  dirección, guiones blandos). Se respeta la unión dentro de un emoji compuesto, que es lo que lo arma.
- **Tipografía** (7 cambios): raya larga de inciso → coma (salvo en líneas que empiezan con raya: diálogo) · comillas curvas → rectas (o angulares, o sin tocar,
  según `comillas` de la memoria) · carácter de suspensivos → tres puntos · espacios dobles → uno · espacio antes
  de signo → nada · espacios raros → espacio normal · viñetas tipográficas → guion.

## Marcas coloquiales

25 marcas de habla de distintos países («o sea», «la neta», «ni modo», «che», «chévere», «al toque»…). No se quitan:
suman en la señal `oralidad` de `detectar.mjs`.

## Cómo crece con la memoria

`memoria/lexico.json` de la persona tiene dos listas:
- `permitidas`: palabras o frases del léxico que ella sí usa. Ya no se marcan ni cuentan como muletilla.
- `vetadas`: palabras que no quiere ver nunca. Se marcan siempre y cuentan doble en `detectar.mjs`.

Se agregan solo con su «sí»: cuando rechaza la misma marca por segunda vez, o cuando pide vetar algo.
