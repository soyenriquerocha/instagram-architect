# Texto en pantalla

Lo que se lee sobre el video. Mucha gente ve los reels sin sonido: el texto tiene que contar la idea solo.

## Reglas

1. **Dos líneas como mucho, 28 caracteres por línea.** Más que eso no se alcanza a leer mientras corre el video.
   (28: es lo que cabe con letra grande en el ancho de un teléfono sin achicar la fuente.)
2. **Visible desde el primer cuadro.** El texto del gancho no entra con animación lenta: si tarda, ya se fueron.
3. **Cifras, no palabras:** «3 clientes», no «tres clientes». Se leen más rápido.
4. **No repite palabra por palabra lo que se dice.** Resume: la voz dice «perdí tres clientes en un mes por no cobrar
   anticipo»; la pantalla dice «3 clientes perdidos · 1 mes».
5. **Contraste alto:** texto claro sobre fondo oscuro o al revés, con caja o sombra si el video es movido.

## Zona segura

La interfaz de Instagram tapa una franja arriba (nombre de la cuenta, audio) y una más grande abajo (texto, botones).
Las medidas exactas cambian con las versiones de la app y viven en `assets/limites.json`
(`zona_segura_superior_px`, `zona_segura_inferior_px`), con la fecha en que se verificaron y la fuente oficial.

Mientras `verificado` sea `null` (sin comprobar), la regla práctica es: **nada importante en el tercio inferior ni
pegado al borde de arriba.** Centra el texto un poco arriba de la mitad.

## Cómo se anota en el guion

Debajo de cada toma, con `>`:

```text
GANCHO: Perdí tres clientes en un mes por no cobrar anticipo.
> 3 clientes perdidos
> en 1 mes
```
