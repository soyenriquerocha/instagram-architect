# Estructura de láminas

Un carrusel (publicación de varias imágenes que se pasan con el dedo) funciona cuando hay algo que se relee: pasos,
una comparación, una lista que se guarda. Si la idea es una sola afirmación o necesita movimiento, va mejor como reel.

## Las cinco clases de lámina

| Tipo | Cuántas | Qué lleva | Largo máximo |
|---|---|---|---|
| `portada` | 1, la primera | `titular` y `bajada` opcional | titular 42 caracteres · bajada 70 |
| `porque` | 0 o 1 | `texto`: por qué importa, en una frase | 120 caracteres |
| `paso` | de 2 a 6 | `titular` y `cuerpo` | titular 40 · cuerpo 180 |
| `resumen` | exactamente 1 | `lista` con los titulares (la lámina que se guarda) y `titular` opcional | 40 por renglón, 6 renglones |
| `cierre` | 1, la última | `titular` y `pedido` (el único pedido del carrusel) | titular 40 · pedido 70 |

Total: de 5 a 9 láminas. Por defecto, 7 (portada, porque, 3 pasos, resumen, cierre).

## Reglas de cada lámina

1. **Una idea por lámina.** Si el cuerpo necesita «además», son dos pasos.
2. **El titular se entiende sin el cuerpo.** Mucha gente solo lee titulares al pasar.
3. **Nadie pide nada antes del cierre.** Ni «guárdalo» en la portada ni «sígueme» en un paso. `armar-laminas.mjs`
   lo revisa.
4. **El resumen repite los titulares de los pasos**, más cortos si hace falta. Es la lámina que se guarda.
5. **Datos reales.** Si un paso necesita una cifra que no tienes, `[FALTA: …]` y se dice.

## Diseño

- 1080 × 1350 px (vertical 4:5).
- Margen seguro de 10 % por lado: 108 px a los lados, 135 px arriba y abajo. Lo importante va adentro.
- Titulares de 72 px o más; cuerpo de 40 px o más.
- Un solo color de acento. Contraste texto/fondo de 4,5:1 o más y acento/fondo de 3:1 o más (`armar-laminas.mjs` lo
  calcula).
- En todas: número de lámina («3/7») y el usuario.
- Colores: los de «Colores para láminas» en `memoria/marca.md`; si no hay, los neutros de fábrica (fondo `#FAFAF7`,
  texto `#141414`, acento `#C2410C`).
- Fuente: `sistema` (la de la computadora) o un archivo de fuente que la persona tenga en su proyecto. Nunca una
  fuente de internet: el render es local.

## Ejemplo de `laminas.json`

```json
{
  "usuario": "@vivero.lunes",
  "colores": { "fondo": "#FAFAF7", "texto": "#141414", "acento": "#2F6B3A" },
  "fuente": "sistema",
  "laminas": [
    { "tipo": "portada", "titular": "Plantas de interior en invierno", "bajada": "Lo que cambio cuando baja la luz" },
    { "tipo": "porque", "texto": "En invierno se mueren más plantas por exceso de agua que por frío." },
    { "tipo": "paso", "titular": "Riega la mitad", "cuerpo": "Con menos luz la tierra tarda el doble en secarse." },
    { "tipo": "paso", "titular": "Acércalas a la ventana", "cuerpo": "A un metro reciben la mitad de luz." },
    { "tipo": "paso", "titular": "Nada de abono", "cuerpo": "Casi no crecen en estos meses; el abono quema raíces." },
    { "tipo": "resumen", "lista": ["Riega la mitad", "Más cerca de la ventana", "Sin abono hasta marzo"] },
    { "tipo": "cierre", "titular": "¿Cuál vas a cambiar hoy?", "pedido": "Comenta PLANTA y te paso mi calendario" }
  ]
}
```
