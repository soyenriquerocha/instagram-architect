---
paths:
  - "trabajo/**"
---

# Reglas para `trabajo/`

Se cargan cuando tocas algo dentro de `trabajo/`.

## Cada pieza en su carpeta
- Una carpeta por entrega: `trabajo/<AAAA-MM-DD>-<pieza>/` (fecha de hoy y un nombre corto en minúsculas con guiones,
  por ejemplo `trabajo/«FECHA»-primera-pieza/`).
- Adentro: el entregable y un `recibo.md`. Si hay versiones, `v1`, `v2`… en el nombre del archivo; no se pisa la
  anterior.
- Una pieza aprobada no se edita: si cambia, se hace una nueva versión y se dice por qué.

## El recibo (`recibo.md`)
```markdown
# Recibo · <pieza>
Fecha: <AAAA-MM-DD> · Estado: borrador | aprobado (<AAAA-MM-DD>) | descartado
Qué es: <una línea>
Para qué: <la meta de memoria/metas.md que empuja>
Datos que usé: <de dónde salió cada número, con fecha: «lo pegó «NOMBRE»», «export del <fecha>», «conector X»>
Supuestos: <lo que supuse y por qué>
Falta: <cada [FALTA: …] que quedó, o «nada»>
Siguiente paso: <qué hace «NOMBRE» con esto>
Voz: <veredicto y puntaje de humanizar, o «no aplica»>
Medido: <duración o conteos y con qué script, o «no aplica»>
Salida: <no salió | programado para <fecha y hora> (id) | publicado <fecha> (enlace)>
```

## Lo de Instagram
- Reel: guion por tomas en `guion.md`; la duración la da `ritmo.mjs` de la skill `reel`, nunca a ojo; un solo pedido;
  el texto en pantalla, corto (se lee en lo que dura la toma).
- Carrusel: `laminas.json` → `laminas.html` → `png/`; cada lámina de 1080×1350, con su número y «USUARIO_IG».
- Caption: pasa por `revisar-caption.mjs` de la skill `caption`; la primera línea se entiende sola, sin el resto.
- Historias: una secuencia por día con un solo sticker de participación; nada que dependa de verlas todas.
- Comentarios, respuestas y mensajes: uno por uno, cada uno con su destinatario. Guarda solo el usuario y el texto
  necesario; borra de `trabajo/` lo que «NOMBRE» pida.
- Datos de terceros (tablas de referentes, comentarios, mensajes): solo pegados, exportados o del conector. Nada
  bajado con robots.
- Antes de entregar: un solo pedido, sin promesas garantizadas, sin `[FALTA: …]` escondidos (todos dichos en el
  recibo) y el texto pasado por `humanizar`.

## Nunca
- Publicar, mandar o gastar desde aquí sin el «sí» del mismo turno.
- Guardar llaves, contraseñas ni datos personales de terceros que no hagan falta.
