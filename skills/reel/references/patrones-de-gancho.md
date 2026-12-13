# Patrones de gancho

Los 18 patrones del catálogo, en 6 familias. Son formas, no temas: el mismo patrón sirve para una pastelería o un taller. El script `gancho.mjs` reconoce el patrón de cada gancho con los detectores de `assets/patrones.json` (si ninguno encaja, dice `otro`). Si el agente tiene `memoria/ganchos.json`, los patrones con `factor` más alto se proponen primero. Cada ejemplo de este catálogo sale «listo» en `gancho.mjs` (lo comprueba `tests/gancho.test.mjs`): si cambias un ejemplo o el puntuador, la prueba te avisa.

## Contenido
- [Familia número](#familia-número)
- [Familia tropiezo](#familia-tropiezo)
- [Familia contra](#familia-contra)
- [Familia escena](#familia-escena)
- [Familia pregunta](#familia-pregunta)
- [Familia promesa chica](#familia-promesa-chica)
- [Cómo elegir tres](#cómo-elegir-tres)

## Familia número

### `cifra-al-frente`
- **Idea:** Abre con el número más fuerte de la historia, antes que cualquier contexto.
- **Esqueleto:** [cifra] [unidad] [qué pasó con eso]
- **Sirve para:** resultados, costos y conteos que sorprenden por sí solos
- **Trampa:** un número sin unidad o sin consecuencia no dice nada («300» a secas)
- **Ejemplo:** «47 pasteles en un día y acabé con una deuda.»

### `antes-despues`
- **Idea:** Dos cifras del mismo indicador, una antes y otra después de un cambio.
- **Esqueleto:** de [cifra antes] a [cifra después] [unidad] cambiando [una sola cosa]
- **Sirve para:** mostrar el efecto de un cambio concreto
- **Trampa:** cambiar tres cosas a la vez y atribuirle todo a una
- **Ejemplo:** «Pasé de 2 a 40 citas al mes cambiando la foto de mi consultorio.»

### `cuenta-corta`
- **Idea:** Anuncia cuántas cosas vas a dar y cumple esa cuenta, ni una más.
- **Esqueleto:** [número chico] [cosas] que [efecto]
- **Sirve para:** listas de señales, pasos o errores que caben en el reel
- **Trampa:** prometer 10 y dar 10 a la carrera; con 3 bien dichas alcanza
- **Ejemplo:** «3 señales de que tu planta se está ahogando en su maceta.»

## Familia tropiezo

### `error-propio`
- **Idea:** Cuentas un error tuyo con su costo; la persona aprende sin pagarlo.
- **Esqueleto:** [perdí / me equivoqué en] [cosa concreta] por [la causa]
- **Sirve para:** ganar confianza mostrando que ya pasaste por ahí
- **Trampa:** un «error» que en realidad es presumir («mi error fue trabajar demasiado»)
- **Ejemplo:** «Perdí dos bodas por contestar los mensajes al día siguiente.»

### `error-ajeno`
- **Idea:** El tropiezo de alguien más, contado con respeto y sin nombre.
- **Esqueleto:** [una clienta / un colega] [perdió / arruinó] [cosa] por [causa]
- **Sirve para:** advertir sin señalar a quien te ve
- **Trampa:** burlarse o exponer a alguien reconocible
- **Ejemplo:** «Una clienta mató tres monsteras por regarlas cada lunes.»

### `por-poco`
- **Idea:** Algo casi sale muy mal; el «casi» deja la puerta abierta.
- **Esqueleto:** estuve a punto de [desastre] cuando [lo que lo evitó]
- **Sirve para:** historias con giro y aprendizaje
- **Trampa:** dramatizar algo que nunca estuvo en riesgo
- **Ejemplo:** «A los 2 años estuve a punto de cerrar la pastelería.»

## Familia contra

### `contra-consejo`
- **Idea:** Le pides a la persona que deje de hacer algo que todos recomiendan.
- **Esqueleto:** deja de [costumbre común]: [qué hacer en su lugar]
- **Sirve para:** romper hábitos con una alternativa concreta
- **Trampa:** llevar la contra sin dar la alternativa
- **Ejemplo:** «Deja de regar tus suculentas cada 7 días: así se pudren.»

### `mito`
- **Idea:** Nombras una creencia común y la desarmas con un dato o una prueba.
- **Esqueleto:** mito: [creencia]. [lo que sí pasa]
- **Sirve para:** temas técnicos donde abunda la información equivocada
- **Trampa:** llamar mito a algo que solo es distinto en tu caso
- **Ejemplo:** «Mito: si subes precios pierdes clientes. Yo gané 4.»

### `postura`
- **Idea:** Una opinión clara tuya, dicha sin rodeos, que alguien podría discutir.
- **Esqueleto:** lo digo claro: [opinión que divide]
- **Sirve para:** abrir conversación y que te ubiquen por lo que piensas
- **Trampa:** polémica por polémica, sin una razón detrás
- **Ejemplo:** «Lo digo claro: los descuentos te están quitando a tus mejores clientes.»

## Familia escena

### `en-medio`
- **Idea:** Entras a la historia ya empezada, en el momento de más movimiento.
- **Esqueleto:** [hora o lugar], [lo que estás haciendo] y [el problema]
- **Sirve para:** detrás de cámaras y días de trabajo reales
- **Trampa:** una escena bonita donde no pasa nada
- **Ejemplo:** «Son las 4 de la mañana y me faltan 60 galletas por decorar.»

### `dialogo`
- **Idea:** Arranca con una frase que alguien te dijo, entre comillas.
- **Esqueleto:** «[frase textual]», me dijo [quién]
- **Sirve para:** objeciones, comentarios de clientes y momentos que te cambiaron algo
- **Trampa:** inventar la frase; si no la dijeron así, no va entre comillas
- **Ejemplo:** ««¿Y si mejor me lo cobras al final?», me dijo mi primer cliente.»

### `objeto`
- **Idea:** Un objeto en mano que resume toda la idea.
- **Esqueleto:** [este objeto] [qué hace por ti o cuánto cuesta]
- **Sirve para:** herramientas, productos y detalles del oficio
- **Trampa:** un objeto que no se ve en el primer cuadro
- **Ejemplo:** «Esta llave de 80 pesos evita que pierdas una hora por coche.»

## Familia pregunta

### `pregunta-directa`
- **Idea:** Una pregunta que la persona ya se hizo y que el reel contesta.
- **Esqueleto:** ¿por qué [problema que le pasa a quien te ve]?
- **Sirve para:** dudas frecuentes de tu nicho
- **Trampa:** preguntas de sí o no que se contestan solas
- **Ejemplo:** «¿Por qué tu pan se desinfla a los 5 minutos?»

### `pregunta-de-cliente`
- **Idea:** Repites, sin nombre, una pregunta real que te hicieron.
- **Esqueleto:** [una clienta] me preguntó [la duda tal cual]
- **Sirve para:** convertir las dudas de comentarios y mensajes en piezas
- **Trampa:** inventar la pregunta; si no te la hicieron, no la atribuyas
- **Ejemplo:** «Me preguntaron 40 veces si el blanqueamiento daña el esmalte.»

### `adivina`
- **Idea:** Invitas a adivinar un número o un resultado antes de decirlo.
- **Esqueleto:** adivina cuánto [cuesta / tarda / pasa] [situación]
- **Sirve para:** precios, tiempos y resultados poco obvios
- **Trampa:** no decir la respuesta o dejarla para el final de un reel largo
- **Ejemplo:** «Adivina cuánto cuesta arreglar un motor si nunca cambias el aceite.»

## Familia promesa chica

### `atajo`
- **Idea:** Una forma más corta de hacer algo que la persona ya hace.
- **Esqueleto:** [tarea] en [tiempo corto] con [herramienta o paso]
- **Sirve para:** tareas repetidas y tediosas
- **Trampa:** un atajo que solo funciona en tu caso
- **Ejemplo:** «Cómo dejar lista tu factura en 2 minutos desde el celular.»

### `plantilla`
- **Idea:** Le das algo que puede copiar tal cual: un mensaje, una lista, un formato.
- **Esqueleto:** copia [este mensaje / esta lista] para [resultado]
- **Sirve para:** piezas que se guardan
- **Trampa:** que la plantilla no quepa en pantalla y nadie la pueda leer
- **Ejemplo:** «Copia este mensaje para cobrar sin que suene a reclamo.»

### `advertencia`
- **Idea:** Un aviso a tiempo antes de una decisión que cuesta.
- **Esqueleto:** antes de [decisión], revisa [una cosa]
- **Sirve para:** compras, contratos y errores caros
- **Trampa:** asustar sin decir qué revisar
- **Ejemplo:** «Antes de pagar 600 pesos por una monstera, revisa esto.»

## Cómo elegir tres

1. Tres familias distintas: si los tres ganchos son de la misma familia, en realidad tienes uno con tres redacciones.
2. Empieza por el dato más fuerte que tengas: si hay cifra, prueba `cifra-al-frente` o `antes-despues`; si hay un error con costo, `error-propio`; si la idea va contra lo común, `contra-consejo` o `mito`.
3. Con memoria: ordena por `factor` (lo que ya te funcionó) pero deja siempre un patrón que no hayas probado, para seguir aprendiendo.
4. Nada inventado: `dialogo` y `pregunta-de-cliente` solo con frases que de verdad te dijeron.
