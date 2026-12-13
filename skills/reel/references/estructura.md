# Estructura de un reel

Cómo se arma un reel en esta skill. Duración por defecto: 30 s. Rango de trabajo: de 12 a 60 s (`ritmo.mjs` no
acepta objetivos fuera de ahí).

## Las seis partes

| Parte | Qué hace | Cuánto dura |
|---|---|---|
| `GANCHO` | Dice la idea con su dato más fuerte. | Cabe en 3,5 s (unas 18 sílabas). |
| `PORQUE` | Qué está en juego para quien ve: qué gana o qué pierde. | Termina antes del segundo 8. |
| `DESARROLLO` | Una idea por toma. Cada toma cambia algo que se ve (plano, objeto, texto). | Hasta 5 s por toma. |
| `REMATE` | La conclusión en una sola frase. | Una toma. |
| `PEDIDO` | Una sola cosa que le pides a quien vio el reel. | Una toma. |
| `ECO` (opcional) | La última línea retoma una palabra del gancho. Al repetirse el reel, el final enlaza con el inicio. | Puede ir dentro del pedido. |

## Formato de `guion.md`

`ritmo.mjs` lee este archivo. Una toma por línea:

```text
# Notas: esta línea no cuenta.
GANCHO: Con esta llave de 80 pesos ya no pierdo horas.
> 80 pesos = 1 hora menos
PORQUE: En un día normal arreglo cuatro coches, o sea medio turno perdido.
DESARROLLO: Antes desarmaba la rueda completa para llegar al tornillo de atrás.
DESARROLLO: Eran 20 minutos por coche, con las manos llenas de grasa.
DESARROLLO: Con la llave de codo entro por el costado y lo saco en 3 minutos.
REMATE: La herramienta más barata del taller es la que más horas me regresa.
PEDIDO: Guarda este reel para cuando vayas a comprar tu llave.
```

- Las líneas con `#` son notas. Las que empiezan con `>` son el texto en pantalla de la toma anterior y no cuentan
  como voz.
- Las etiquetas son opcionales y da igual cómo las escribas (`GANCHO:`, `Gancho:`, `**Gancho:**`). Sin etiquetas, la
  primera toma es el gancho y la última es el cierre. Si una línea parece etiqueta pero no es ninguna de estas (por
  ejemplo `INTRO:`), cuenta como voz y `ritmo.mjs` avisa `etiqueta-desconocida`.
- Este ejemplo dura 29 s con el ritmo de fábrica y sale sin alertas en `ritmo.mjs --objetivo 30` (lo comprueba
  `tests/ritmo.test.mjs`).

## Reglas de una toma

1. Una idea. Si dices «y además», probablemente son dos tomas.
2. Cifras en vez de adjetivos: «3 minutos», no «rapidísimo».
3. Sin saludo ni «en este video»: el gancho es la primera palabra.
4. Un solo pedido en todo el guion (`ritmo.mjs` marca `dos-pedidos`).
5. Si una toma pasa de 5 s, pártela o cambia algo que se vea a la mitad.

## Qué miden los scripts

- `gancho.mjs`: seis señales del gancho (claridad, concreto, tensión, arranque, destinatario, curiosidad), frenos y
  patrón. El puntaje ordena tus borradores; no predice alcance.
- `ritmo.mjs`: tiempos por toma en sílabas (los números se leen como se dicen: «12,500» son «doce mil quinientos»), pausas
  de coma, de punto y de corte, y ocho alertas. Las de nivel `falla` se arreglan siempre; las de `aviso`, se arreglan
  o se dice por qué se quedan.

## Calibrar el ritmo

El ritmo de fábrica es 5,2 sílabas por segundo. Para calibrarlo: la persona lee en voz alta un guion medido y dice
cuánto tardó. Ritmo = sílabas totales ÷ segundos. Ese número va en `silabas_por_segundo` de `memoria/ganchos.json`
(con su «sí», vía la skill `evolucionar`).
