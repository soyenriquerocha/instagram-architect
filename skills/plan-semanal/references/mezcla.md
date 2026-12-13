# Mezcla de la semana

## Contenido
- [Las 5 intenciones](#las-5-intenciones)
- [Cómo se mezclan](#cómo-se-mezclan)
- [Los 18 patrones de gancho](#los-18-patrones-de-gancho)
- [Ángulo y no tema](#ángulo-y-no-tema)
- [Lo que revisa el script](#lo-que-revisa-el-script)

## Las 5 intenciones

| id | Para qué sirve | Ejemplo de ángulo |
|---|---|---|
| `ensena` | Que alguien aprenda algo que puede usar hoy | «Los cuatro pasos que sigo antes de cotizar un logo» |
| `demuestra` | Prueba: un caso, un antes y después, un resultado | «Así quedó la cocina de Marta después de 3 semanas» |
| `opina` | Una postura que se puede discutir | «Por qué ya no hago descuentos en diciembre» |
| `cuenta` | Una historia propia, con escena | «El día que un cliente me pagó con un cheque sin fondos» |
| `ofrece` | Una oferta clara: qué es, para quién, cómo pedirla | «Abrí 4 lugares para el taller del sábado» |

## Cómo se mezclan

No hay cuotas fijas: la mezcla depende de cuántas piezas caben.
- Dos piezas seguidas no comparten intención.
- Ninguna intención pasa de la mitad de la semana (desde 4 piezas).
- `ofrece`, como mucho 1 de cada 4 piezas; y al menos una cada dos semanas.
- Con 3 piezas o más, al menos una `demuestra`: la prueba es lo que más cuesta producir y lo que más se olvida.
- Cada pilar aparece al menos una vez entre esta semana y la anterior.

Orden sugerido cuando hay dudas: abre con lo que más engancha (una postura o una prueba), enseña a mitad de semana,
ofrece cuando ya diste algo.

## Los 18 patrones de gancho

Son los mismos ids que usa la skill `reel`. En el plan solo se sugiere uno por pieza; `reel` lo afina.

| Familia | ids |
|---|---|
| número | `cifra-al-frente`, `antes-despues`, `cuenta-corta` |
| tropiezo | `error-propio`, `error-ajeno`, `por-poco` |
| contra | `contra-consejo`, `mito`, `postura` |
| escena | `en-medio`, `dialogo`, `objeto` |
| pregunta | `pregunta-directa`, `pregunta-de-cliente`, `adivina` |
| promesa chica | `atajo`, `plantilla`, `advertencia` |

Lo que no encaja va como `otro`. No se repite patrón en la semana.

## Ángulo y no tema

Un tema es «precios». Un ángulo es «por qué subí mis precios 20 % y no perdí a nadie». El script pide 6 palabras o
más; con menos casi siempre es un tema. Si la persona no tiene el dato que el ángulo necesita, va `[FALTA: …]`.

## Lo que revisa el script

| Regla | Nivel |
|---|---|
| Piezas dentro de la capacidad | falla |
| Minutos (piezas + 20 por día de historias) dentro del 85 % de las horas | falla |
| Dos piezas seguidas con la misma intención | falla |
| Ángulo de menos de 6 palabras | falla |
| Día, formato, intención o patrón desconocidos | falla |
| Una intención en más de la mitad (desde 4 piezas) | aviso |
| `ofrece` en más de 1 de cada 4, o en ninguna de dos semanas | aviso |
| Sin `demuestra` con 3 piezas o más | aviso |
| Pilar ausente dos semanas (con `--anterior`) | aviso |
| Patrón repetido | aviso |
| Pieza sin pedido | aviso |

Minutos por defecto si la pieza no los trae: reel 90, carrusel 75, foto 30. Son estimados de partida;
`evolucionar` los cambia por los tiempos reales de la persona.
