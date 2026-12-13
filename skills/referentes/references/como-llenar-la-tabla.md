# Cómo llenar la tabla de referentes

Quince minutos con el teléfono. Nada se baja con robots: miras, anotas, listo.

## Qué cuentas

De 5 a 9 cuentas, en tres tamaños respecto a tus seguidores:
- **par**: de 0,3 a 3 veces tus seguidores. Las más útiles para comparar.
- **aspiracional**: de 3 a 20 veces. Muestran hacia dónde crecer.
- **gigante**: más de 20 veces. Solo para ideas de formato; el script las aparta.

## Qué anotar (las últimas 10 publicaciones de cada cuenta)

| Columna | Qué va | Ejemplo |
|---|---|---|
| `cuenta` | El usuario | `@pan.de.lu` |
| `seguidores` | Lo que dice el perfil | `12 mil` |
| `fecha` | Cuándo se publicó (aproximada sirve) | `2026-11-20` |
| `formato` | reel, carrusel o foto | `reel` |
| `reproducciones` | El número bajo el reel (o alcance si lo tienes) | `14 mil` |
| `gancho` | Lo primero que se dice o se lee, tal cual | `Se me quemaron 40 conchas` |
| `duracion_s` | Segundos del reel | `22` |
| `pedido` | Qué pide al final (comentar, guardar, enlace…) | `comentar` |
| `patron` | Lo llena Claude en el paso 2 | `error-propio` |
| `enlace` | El enlace de la publicación (opcional) | |
| `mediana_declarada` | Solo si la herramienta que usas te da la mediana de la cuenta | |

Números como los escribes: «12 mil», «1,2 M» o «12K» se leen bien. Separador coma, punto y coma o tabulador:
cualquiera sirve, también si lo pegas desde una hoja de cálculo (esa copia sale con tabulador). Un número con coma
de miles («12,000») en un archivo separado por comas va entre comillas («"12,000"»), o guarda la tabla con punto y
coma o tabulador; si no, la coma corre las columnas y el script para y te dice qué fila revisar.

## Por qué 8 filas o más por cuenta

La comparación usa la mediana de cada cuenta (el valor del medio). Con menos de 8 publicaciones, una sola pieza muy
alta la mueve. Si tienes menos, anota `mediana_declarada` si la sabes; si no, esa cuenta queda fuera y se dice.

## Lo que no se hace

No se usan extensiones, bots ni descargadores. No se entra con la cuenta de nadie. Si una herramienta tuya exporta
estos datos de forma oficial, sirve: pega el export.
