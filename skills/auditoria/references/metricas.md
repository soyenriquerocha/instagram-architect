# Las métricas en llano

## Contenido
- [Las siete métricas](#las-siete-métricas)
- [Cómo se comparan](#cómo-se-comparan)
- [Los 4 cuellos de botella](#los-4-cuellos-de-botella)
- [Qué decir con poca muestra](#qué-decir-con-poca-muestra)

## Las siete métricas

| Métrica | Qué es | Cómo leerla |
|---|---|---|
| `veces_mediana` | Alcance (o reproducciones) de la pieza entre la mediana de su formato | 1 = normal para ti; 2 = el doble de lo típico |
| `guardados_por_mil` | Guardados cada 1000 personas alcanzadas | Alto: el contenido sirve para después |
| `compartidos_por_mil` | Compartidos cada 1000 alcanzadas | Alto: la gente lo quiere mostrar a alguien |
| `comentarios_por_mil` | Comentarios cada 1000 alcanzadas | Alto: abre conversación |
| `seguidores_por_mil` | Seguidores ganados cada 1000 alcanzadas | Alto: el perfil convierte la visita |
| `visto_pct` | Tiempo promedio visto entre la duración | Bajo: la gente se va pronto |
| `alcance_nuevo_pct` | Parte del alcance que no te seguía | Alto: llega a gente nueva |

Por qué «por mil» y no en bruto: una pieza que llegó a 500 personas con 20 guardados dice más que otra con 25
guardados en 20 000. La mediana propia hace lo mismo con el alcance: te compara contigo, no con cuentas de otro
tamaño.

## Cómo se comparan

- 12 piezas o más: el cuarto de arriba contra el cuarto de abajo (por `veces_mediana`).
- 6 a 11 piezas: las 3 de arriba contra las 3 de abajo.
- Menos de 6: solo tabla, «muestra insuficiente».

Rasgos que se comparan, en orden: patrón de gancho · pilar · intención · formato · tramo de duración (hasta 12 s, 13
a 25, 26 a 45, más de 45) · día de la semana · franja horaria. Un rasgo cuenta si aparece en 3 piezas o más del grupo
y la diferencia entre arriba y abajo es de 20 puntos o más.

Patrón, pilar e intención casi nunca vienen en el export: salen de `memoria/bitacora.md` con `--bitacora`, o los
anotas a mano en el CSV.

Confianza (según piezas por grupo): menos de 3 sin patrón · 3 a 5 baja · 6 a 11 media · 12 o más alta.

## Los 4 cuellos de botella

«Alto» y «bajo» son 30 % arriba o abajo de tu propia mediana en esa métrica.

| Señal en los datos | Cuello | A dónde pasa |
|---|---|---|
| `veces_mediana` baja y `visto_pct` bajo | Gancho o arranque | `reel` |
| `veces_mediana` alta y `seguidores_por_mil` bajo | Perfil | `perfil` |
| Guardados o compartidos altos y `veces_mediana` baja | Buen tema, empaque flojo (gancho o portada) | `reciclar` con otro gancho |
| Comentarios altos y `veces_mediana` normal | Falta un pedido claro | `caption`, `mensajes` |

Un cuello «cuenta» cuando lo muestran 3 piezas o más. Si ninguno llega, se dice.

## Qué decir con poca muestra

«Con 5 piezas no hay patrón todavía. Lo que sí se ve: [dato]. Para la próxima auditoría, anota [columna] y publica
[N] piezas más.» Nunca rellenes con generalidades.
