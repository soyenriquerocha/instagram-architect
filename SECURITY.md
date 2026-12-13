# Seguridad

## Cómo reportar un problema
Si encuentras una falla de seguridad (por ejemplo, una forma de que el agente publique, mande mensajes o gaste sin tu
«sí», o de que lea tu `.env`), **no abras un issue público**. Usa el reporte privado de GitHub:
pestaña **Security → Report a vulnerability** en
[github.com/soyenriquerocha/instagram-architect](https://github.com/soyenriquerocha/instagram-architect/security/advisories/new).

Incluye qué escribiste, qué pasó y qué esperabas. Nunca mandes llaves reales: si una se filtró, cámbiala primero en su
servicio. Te respondo en cuanto pueda y te aviso cuando salga el arreglo.

## Qué protege la guardia
La guardia (`scripts/guardia.mjs`) es un hook (un programa que corre antes de cada acción de Claude) que viene con el
plugin. Hace esto:

- **Pide aprobación** antes de cualquier acción con efecto afuera: publicar, mandar mensajes, gastar dinero o
  créditos, desplegar, y en Instagram: programar, publicar, editar o borrar publicaciones, contestar comentarios y mandar
  mensajes por Zernio (también si se llama a su API directo con `curl`, o a la API de Instagram/Meta con `POST`, `-T`, un
  `Method-Override` o `method=POST` en la dirección, incluso por WebFetch), y
  crear, activar o cambiar campañas o promociones por Meta (gastan dinero). Con un ejecutor genérico (como Composio) o
  el conector de anuncios de otro servicio, la regla va al revés: cualquier acción de Instagram, Facebook o anuncios de
  Meta que no sea una lectura (`get`, `list`, `search`, `read`, `fetch`) pide aprobación, y también un proxy por MCP
  hacia la API de Meta o de Zernio que no diga `GET`. También pregunta
  antes de bajar videos de Instagram con un descargador, algo que el plugin nunca hace por su cuenta. Claude Code te
  muestra la pregunta y tú decides.
- **Se niega** a esas acciones cuando Claude corre sin supervisión: en modo `bypassPermissions` o `dontAsk`, o con
  `claude -p`. Ahí no hay nadie para decir «sí», así que la respuesta es no.
- **Niega siempre** lo que va contra las reglas de Instagram: seguir, dar «me gusta», comentar o mandar mensajes en
  masa de forma automática; librerías o direcciones no oficiales (las que piden tu sesión); y abrir Instagram con un
  navegador automático o un scraper (también un actor de Apify o un crawler cuyo nombre o argumentos digan
  «instagram», aunque no traiga la URL); y bajar páginas de instagram.com con WebFetch, `curl`, `wget` o `httpie`
  (la ayuda de Instagram y la API oficial en graph.instagram.com sí pasan).
- **Protege tus llaves**: frena lecturas de `.env` y búsquedas amplias que lo incluirían.

Las reglas exactas de este plugin están en `scripts/guardia-reglas.json`.

## Qué no protege
- Lo que apruebas tú: si dices «sí», la acción pasa.
- Las skills copiadas con `exportar` a un proyecto sin agente: ahí no corre la guardia. Si armaste tu agente con
  `empezar`, la guardia viaja en su carpeta (`.claude/hooks/`) y sigue cuidando sin el plugin.
- Sus propios archivos: la guardia no frena que Claude edite o borre `.claude/hooks/guardia.mjs` o sus reglas, ni que
  escriba en `.claude/settings.json` (por ejemplo para poner `bypassPermissions`). Lo que cuida eso es Claude Code, que
  te pregunta antes de tocar la carpeta `.claude/`, y el `settings.json` que arma `empezar`, que trae
  `disableBypassPermissionsMode`. Si ves una pregunta para cambiar esos archivos y no la pediste, di que no.
- Tu cuenta, tu computadora o los servicios que conectes: cuida tus llaves y usa permisos mínimos en cada servicio.

## Versiones con soporte
Solo la última versión publicada recibe arreglos de seguridad. Actualiza con
`claude plugin update instagram-architect@instagram-architect`.
