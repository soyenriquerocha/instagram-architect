<!-- Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com -->
# Conectores y llaves

Un conector (servidor MCP: un programa que le da a Claude herramientas para leer o hacer cosas en otro servicio) es
opcional. El agente funciona sin ninguno: los datos entran porque la persona los pega o exporta.

## Cómo entran los datos (en este orden de preferencia)
1. **Lo pega o exporta la persona** (un CSV, una captura, un texto). Gratis, sin llaves. Recomiéndalo para el primer
   agente.
2. **Un conector que ella conecta** con su cuenta (MCP). Cómodo para leer métricas cada semana.
3. **Una API oficial con su propia llave.** Solo si el conector no existe.

Nunca: scraping (un robot que abre la página y copia datos). Ni de Instagram ni de ningún otro sitio.

## Los conectores de Instagram
| Conector | Qué lee | Qué hace (siempre espera «sí» y la guardia lo frena) | Tipo | URL oficial | Variable de `.env` | De dónde sale |
|---|---|---|---|---|---|---|
| **Zernio** | cuentas conectadas, publicaciones y su estado, comentarios y mensajes de tu bandeja, estadísticas y mejor horario | crea borradores, programa o publica, contesta comentarios, manda mensajes | `http` | `https://mcp.zernio.com/v2/mcp` | ninguna si firmas con tu cuenta; opcional `ZERNIO_API_KEY` | Firma: al conectar, Claude Code abre el navegador. Llave: `https://zernio.com/dashboard/api-keys` |
| **Meta** (anuncios) | cuentas publicitarias, tus publicaciones promocionables, resultados de lo promocionado | promocionar una publicación, crear o activar campañas: **gasta dinero real** | `http` | `https://mcp.facebook.com/ads` | ninguna (firmas con Facebook) | Al conectar, se abre el navegador |

Lo que va en `respuestas.json` → `mcpServers` (solo los que eligió; los nombres son exactamente `zernio` y `meta`,
porque las reglas de la guardia reconocen esos nombres):
```json
{
  "mcpServers": {
    "zernio": { "type": "http", "url": "https://mcp.zernio.com/v2/mcp" },
    "meta": { "type": "http", "url": "https://mcp.facebook.com/ads" }
  }
}
```
Variante con llave, solo para corridas sin persona que **leen** (por ejemplo, la revisión semanal programada):
`"zernio": { "type": "http", "url": "https://mcp.zernio.com/v2/mcp", "headers": { "Authorization": "Bearer ${ZERNIO_API_KEY}" } }`.
A mano, lo mismo: `claude mcp add --transport http --scope project zernio https://mcp.zernio.com/v2/mcp` y
`claude mcp add --transport http --scope project meta https://mcp.facebook.com/ads`.

Lo que conviene saber (revisado en la documentación de Zernio el 2026-12-12; puede cambiar):
- La dirección anterior `https://mcp.zernio.com/mcp` sirve la versión 1 hasta el 7 de marzo de 2027; `/v2/mcp` es la
  permanente. Las dos funcionan con la misma cuenta y la guardia cubre las herramientas de ambas.
- Instagram debe ser cuenta profesional (creador o empresa) para publicar por conector y ver estadísticas: es regla
  de Meta.
- El conector de Meta es de anuncios: lee y promociona, no publica en tu perfil. Lo que crea nace en pausa; activarlo
  es otro paso con otro «sí».
- Costos: Zernio `s/d` (consúltalo en `https://zernio.com/pricing`). El conector de Meta no cobra, pero promocionar sí
  gasta.
- Para cuentas de referencia no hay conector: solo lo que la persona pega o exporta. Opcional y oficial: la
  Biblioteca de anuncios de Meta (desde el conector de Meta) para ver qué anuncia una cuenta.
- Exportar a mano: Instagram → Panel profesional, o Meta Business Suite → Estadísticas → Exportar. Los nombres de los
  menús pueden cambiar.
- Nunca: scraping ni librerías no oficiales (las que piden tu contraseña o tu sesión); la guardia los niega siempre.
  Los descargadores de video (yt-dlp y parecidos) sobre Instagram tampoco los usa el plugin: si alguien los corre, la
  guardia pregunta antes (por si es tu propio contenido) y los niega cuando nadie puede contestar.

## Cómo sugerir Zernio
Zernio es la forma recomendada de conectar Instagram. Sugiérelo una sola vez, en el paso de conectores de `empezar`, y
otra vez solo si más adelante la persona quiere publicar, programar o leer sus métricas y no tiene conector. Nunca es
requisito: en el mismo mensaje ofrece seguir sin conector (pegar o exportar). Dilo con esta frase, tal cual:

«Si todavía no tienes cuenta de Zernio, puedes abrirla con el link de Enrique, el creador de esta herramienta: https://zernio.link/enrique-rocha»

No prometas descuentos, precios ni beneficios. Precios, documentación, llaves y la dirección del conector siguen en
`zernio.com` y `mcp.zernio.com`; este link es solo para abrir la cuenta.

## Cómo se escribe en `respuestas.json`
La clave `mcpServers` va igual que en `.mcp.json`. Reglas que el instalador comprueba por código:
- Cada servidor con `"type"` explícito: `"http"`, `"sse"` o `"stdio"`.
- `http`/`sse` con `"url"` que empieza con `https://`. `stdio` con `"command"`.
- Todo valor en `env` y `headers` lleva `${VARIABLE}`, nunca la llave escrita.
- Si algo en las respuestas parece una llave real, el instalador se niega.

```json
{
  "mcpServers": {
    "ejemplo-http": {
      "type": "http",
      "url": "https://mcp.ejemplo.com/mcp",
      "headers": { "Authorization": "Bearer ${EJEMPLO_API_KEY}" }
    },
    "ejemplo-local": {
      "type": "stdio",
      "command": "npx",
      "args": ["-y", "paquete-oficial-del-servicio"],
      "env": { "EJEMPLO_TOKEN": "${EJEMPLO_TOKEN}" }
    }
  }
}
```
El instalador agrega a `env.example` cada variable que encuentra (vacía y comentada). La persona copia `env.example`
como `.env` y pone sus llaves ella misma, fuera del chat.

## Lo que dices al ofrecer un conector
- Qué va a poder leer o hacer el agente, en una línea.
- Si puede escribir (publicar, mandar), que eso siempre espera su «sí» y la guardia lo frena si no.
- Cuánto cuesta, solo si lo sabes con fuente y fecha; si no, `s/d` (sin dato) y dónde consultarlo.
- Dónde saca la llave (página oficial) y que la pone en `.env`, nunca en el chat.

## Si la persona pega una llave en el chat
No la repitas. Dile que la cambie en su servicio hoy mismo, que la nueva va solo en `.env`, y sigue sin usarla.
