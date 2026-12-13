<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Lo que se escribe en el proyecto

## Contenido
- [El árbol](#el-árbol)
- [Cada archivo](#cada-archivo)
- [Respuestas](#respuestas)
- [Qué hace el instalador con lo que ya existe](#qué-hace-el-instalador-con-lo-que-ya-existe)
- [Errores que tumban el agente](#errores-que-tumban-el-agente)

## El árbol
La plantilla está en `plantilla-agente/` del plugin. El instalador la copia al proyecto y rellena los campos
`«CAMPO»` con `.arquitecto/respuestas.json`.
```
CLAUDE.md                          quién es, qué hace, reglas, @memoria/…, qué skills usar y cuándo (< 200 líneas)
.claude/agents/estratega.md        planes y análisis largos: memory: project, tools mínimos, model y effort
.claude/agents/editor-de-voz.md    juez independiente del texto: memory: project, sin herramientas para escribir piezas; solo escribe su memoria
.claude/rules/trabajo.md           reglas que se cargan solo al tocar trabajo/** (paths:): recibo y piezas de Instagram
.claude/rules/publicar.md          protocolo para programar, contestar o promocionar con conector (paths: trabajo/**)
.claude/hooks/guardia.mjs          copia de la guardia del plugin (sigue cuidando aunque no esté el plugin)
.claude/hooks/guardia-reglas.json  sus reglas, copia byte a byte de las del plugin
.claude/settings.json              valores sanos: niega leer .env, pide permiso para push y curl, sin bypass, hook a la guardia
.mcp.json                          solo si eligió conectores; llaves como ${VAR}; type explícito
memoria/voz.md marca.md metas.md bitacora.md aprendizajes.md
memoria/reglas.md                  reglas ganadas con evidencia (las escribe evolucionar; el instalador no las toca)
memoria/referentes.md              banco de cuentas de referencia y patrones que se repiten
memoria/ganchos.json               pesos y resultados por patrón de gancho, ritmo al hablar (lo leen los scripts)
memoria/lexico.json                palabras permitidas y vetadas de la persona (lo lee humanizar)
trabajo/                           cada entrega en trabajo/<AAAA-MM-DD>-<pieza>/ con su recibo.md
ESTADO.md                          Estado · Qué se hizo · Qué sigue · Decisiones
env.example                        vacío y comentado: de dónde sale cada llave
.gitignore                         .env fuera de git
```

## Cada archivo
- **`CLAUDE.md`**: lo lee Claude cada vez que se abre la carpeta. Importa con `@memoria/voz.md`, `@memoria/marca.md`,
  `@memoria/metas.md`, `@memoria/aprendizajes.md` y `@memoria/reglas.md` (un `@ruta` mete ese archivo entero en el
  contexto). La bitácora
  **no** se importa: crece cada semana y llenaría el contexto; se lee cuando hace falta.
- **`.claude/agents/estratega.md`** y **`editor-de-voz.md`**: subagentes con `memory: project` (recuerdan entre
  sesiones dentro de este proyecto), solo las herramientas que necesitan y `model`/`effort` escritos, para que no
  dependan del valor por defecto. `estratega` arma planes y análisis largos; `editor-de-voz` juzga si un texto suena a
  la persona y no tiene herramientas para escribir piezas.
- **`.claude/rules/publicar.md`**: el paso a paso para que algo salga por un conector (Zernio o Meta): solo lo
  aprobado, ficha de salida, «sí» en el mismo turno, una sola vez. Sin conector no se usa.
- **`.claude/rules/trabajo.md`**: con `paths: ["trabajo/**"]` en el encabezado, Claude solo lo carga cuando toca un
  archivo de `trabajo/`. Ahí vive el formato del recibo.
- **`.claude/settings.json`**: registra la copia de la guardia que viaja en `.claude/hooks/` (un hook es un programa
  que revisa cada acción antes de que pase), así la carpeta sigue protegida aunque se use sin el plugin; correr dos
  veces la misma guardia no hace daño. Además pone valores sanos: modo normal, el modo
  «saltarse permisos» apagado, `.env` negado y permiso explícito para `git push` y `curl`. Nunca `allow` amplios
  (`Bash(*)`, `Write(*)`) ni `bypassPermissions`.
- **`.mcp.json`**: solo si eligió conectores. Ver [conectores.md](conectores.md).
- **`memoria/`**: la memoria del agente. `voz` (cómo suena), `marca` (qué es el negocio), `metas` (qué empuja y cómo
  se mide), `bitacora` (qué se hizo y cómo le fue), `aprendizajes` (lo que ya sabemos, con evidencia). Además
  `referentes.md`, `ganchos.json` y `lexico.json`: no se cargan solos, los leen las skills y sus scripts, y los cambia
  `evolucionar` con «sí».
- **`trabajo/`**: las entregas. Empieza vacío (`.gitkeep` es un archivo vacío para que git guarde la carpeta).
- **`ESTADO.md`**: dónde va el proyecto. El instalador le agrega una línea cada vez que corre.
- **`env.example`**: la lista de llaves sin valores. La persona copia el archivo como `.env` y llena las suyas.

## Respuestas
`.arquitecto/respuestas.json` es un objeto JSON. Cada clave en MAYÚSCULAS rellena su `«CAMPO»`. Texto, número o
sí/no se pegan tal cual; una lista se escribe como renglones «- …». `FECHA` la pone el instalador (hoy). La clave
`mcpServers` (en minúsculas) es opcional y escribe `.mcp.json`.

Ejemplo: Ana, pastelera en Guadalajara.
```json
{
  "NOMBRE": "Ana",
  "NEGOCIO": "Dulce Ana",
  "NOMBRE_AGENTE": "Horno",
  "IDIOMA": "español",
  "TRATO": "tú",
  "OBJETIVO": "Dejarme cada lunes el plan de la semana y los guiones de mis reels en mi voz, listos para grabar.",
  "PUBLICO": "Mamás de Guadalajara que organizan fiestas infantiles y quieren un pastel que se vea en las fotos.",
  "OFERTA": "Pasteles por encargo y mesas de postres para fiestas.",
  "MARCA_FRASE": "Pasteles por encargo que se ven tan bien como saben.",
  "DIFERENCIA": "Diseña cada pastel con la clienta por mensaje antes de hornear (supuesto).",
  "MARCA_NO": "No es una pastelería de mostrador; no vende por pieza (supuesto).",
  "VOZ_TONO": "Cercana, directa, con humor ligero.",
  "VOZ_SI": ["«quedó precioso»", "cuenta el detrás del horno con detalles chicos"],
  "VOZ_NO": ["«emprendedora exitosa»", "promesas de dinero rápido"],
  "VOZ_EJEMPLOS": ["[FALTA: 2 o 3 textos de Ana que le gusten]"],
  "REGLAS": ["Cada pieza lleva un solo pedido."],
  "NO_HACER": ["Prometer resultados garantizados.", "Pedir «sígueme» antes de dar algo.", "Mensajes en masa a quien no escribió primero."],
  "METAS": ["Publicar 3 piezas por semana durante 8 semanas."],
  "METRICA_PRINCIPAL": "mensajes privados de gente interesada por semana",
  "FRECUENCIA": "cada lunes",
  "FUENTE_METRICAS": "lo pega Ana de su bandeja de mensajes",
  "PUNTO_DE_PARTIDA": "[FALTA: mensajes de interesadas de la última semana]",
  "CONECTORES": "Ninguno por ahora. Los datos entran porque Ana los pega o exporta.",
  "PRIMERA_PIEZA": "el plan de esta semana y el guion del primer reel",
  "USUARIO_IG": "@dulceana.gdl",
  "TIPO_CUENTA": "profesional (creador) (supuesto)",
  "PILARES": ["pasteles por encargo", "detrás del horno", "pedidos de clientas"],
  "PIEZAS_SEMANA": "3",
  "HORAS_SEMANA": "6",
  "MUESTRA_CARA": "sí",
  "FORMATOS": "2 reels y 1 carrusel por semana, más historias 2 días",
  "PEDIDO_PRINCIPAL": "Comenta PASTEL y te mando el catálogo",
  "PALABRA_CLAVE": "PASTEL",
  "REFERENTES": ["[FALTA: 3 a 8 cuentas de referencia; dímelas cuando quieras o di «analiza mis referentes»]"],
  "VARIANTE": "español de México",
  "EMOJIS": "pocos (uno por párrafo como mucho)",
  "ZONA_HORARIA": "America/Mexico_City",
  "MARCA_COLORES": "fondo #111111 · texto #FFFFFF · acento #FFD166 (supuesto)"
}
```

Si en el plan sale como faltante un campo que no está en la tabla de
[entrevista.md](entrevista.md#de-respuesta-a-campo), la plantilla del plugin quedó a medias: no lo inventes, avísalo
como error del plugin.

## Qué hace el instalador con lo que ya existe
| Caso | Qué hace |
|---|---|
| El archivo no existe | Lo crea |
| Existe y es igual | Nada |
| Existe en `memoria/` o `trabajo/` | **Nada, nunca.** Es de la persona |
| `.gitignore` o `env.example` en la raíz | Agrega solo los renglones que faltan |
| `ESTADO.md` | Lo crea, o le agrega una línea en «Qué se hizo» |
| `.mcp.json` existente | Junta los servidores; los del mismo nombre se reemplazan (con copia) |
| Cualquier otro distinto | Lo pisa, con copia antes en `.respaldo/<fecha-hora>/` |

Se niega si el destino es el plugin, `~`, `~/.claude`, la raíz del disco, hay enlaces simbólicos en el camino, las
respuestas traen algo que parece una llave, o (con `--si`) falta un campo.

## Errores que tumban el agente
Lo mismo que revisa el `revisor`:
1. `CLAUDE.md` de 200 líneas o más, o con un `«CAMPO»` sin rellenar.
2. Un `@memoria/…` que apunta a un archivo que no existe.
3. `settings.json` con `bypassPermissions`, `allow` amplios o sin negar `.env`.
4. `.mcp.json` con una llave escrita en vez de `${VAR}`, o un servidor sin `type`.
5. Falta alguno de los cinco archivos de `memoria/`, o `ganchos.json` / `lexico.json` no son JSON válido.
6. Reglas que contradicen la entrevista (por ejemplo, de usted cuando pidió de tú).
