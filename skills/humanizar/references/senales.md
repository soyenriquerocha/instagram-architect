# Las siete señales de detectar.mjs

Cada señal va de 0 a 10 (10 = suena a persona). El puntaje es el promedio ponderado × 10, de 0 a 100. Las señales sin
dato se quitan y sus pesos se reparten entre las demás.

| Señal | Peso | Qué mide | Cómo subirla |
|---|---|---|---|
| `ritmo` | 15 | Cuánto cambia el largo de las frases, en sílabas. Necesita 5 frases | Mete una frase de tres palabras entre dos largas |
| `concreto` | 20 | Cifras, dinero, tiempo, nombres propios y citas por cada 100 palabras | Cambia «muchos clientes» por «7 clientes en marzo» (si es verdad) |
| `muletillas` | 20 | Frases y palabras del léxico por cada 100 palabras | Quítalas o di lo que de verdad pasó |
| `huella` | 10 | Invisibles, rayas de inciso, comillas curvas y suspensivos de un carácter | Pasa el texto por `limpiar.mjs` |
| `oralidad` | 15 | Frases que arrancan con «Y», «Pero», «O sea», «Es que»; preguntas; yo, te y contigo (el posesivo «tu» no cuenta: es de folleto); diminutivos; marcas coloquiales; frases cortas | Léelo en voz alta y escribe como lo dijiste |
| `estructura` | 15 | Estructuras de plantilla por cada 100 palabras | Reescribe cada marca de corrido |
| `voz` | 5 | Solo con `--voz`: resta por cada «lo que nunca diría»; baja si un texto largo no trae ningún giro suyo | Usa uno de sus giros donde caiga natural |

## Por qué «oralidad» y no «contracciones»

En inglés una persona contrae palabras al escribir rápido. El español casi no contrae. Lo que delata a alguien
hablando es que arranca frases con conjunción, pregunta, usa diminutivos y marcas de su región, y mete frases
cortísimas.

## Textos cortos

Con menos de 30 palabras (un comentario, una respuesta) solo cuentan `muletillas`, `huella` y `estructura`. En dos
frases no hay ritmo ni datos que medir con justicia.

## Veredictos

- **«suena a ti»**: puntaje de 75 o más, ninguna señal por debajo de 5 y ninguna muletilla de frase ni vetada.
- **«casi»**: 58 o más. Se retoca la señal más baja.
- **«suena a máquina»**: menos de 58. Conviene rehacer desde la idea más que retocar.

Estos umbrales son puntos de partida. Si con la persona salen veredictos que no cuadran con lo que ella siente, se
anota en `memoria/aprendizajes.md` y `evolucionar` propone ajustarlos.

## Lo que no es

No es un detector comercial de IA. No dice si un texto lo escribió una persona o una máquina: mide rasgos de estilo
que cualquiera puede corregir. No prometas pasar ningún detector.
