<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-static.svg">
    <img alt="Instagram Architect: te entrevista y arma tu propio agente: reels, carruseles y tu semana con tu voz" src="assets/hero.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#inicio-rápido"><img src="https://img.shields.io/badge/Claude_Code-Plugin-E1306C?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Plugin para Claude Code"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/Licencia-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="Licencia MIT"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-E1306C?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Arma tu agente de Instagram: escribe como tú y nada sale sin tu «sí».</b></p>

<p align="center">
Instagram Architect es un plugin de Claude Code que te entrevista y arma en tu proyecto tu propio agente de Instagram:
con tu voz, tu marca, tus metas y reglas claras. Planea tu semana según el tiempo que de verdad tienes, escribe guiones
de reels medidos al segundo, captions, carruseles que exporta a imagen, historias, comentarios y mensajes, y revisa tus
números para decirte qué repetir. Es para quien lleva su propia cuenta y no da abasto. Sales con un agente que trabaja como tú y que mejora cada semana con tus resultados.
</p>

<p align="center">
  <a href="#así-se-ve">Así se ve</a> ·
  <a href="#inicio-rápido">Inicio rápido</a> ·
  <a href="#qué-te-arma">Qué te arma</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requisitos">Requisitos</a> ·
  <a href="#llaves-y-conectores">Llaves</a> ·
  <a href="#cómo-te-cuida">Cómo te cuida</a> ·
  <a href="#preguntas-frecuentes">FAQ</a> ·
  <a href="#acerca-de">Acerca de</a>
</p>

---

## Así se ve

Está hecho para español: lo que escribe y todo lo que mide (sílabas, léxico anti-IA, puntaje de ganchos,
plantillas y mensajes de los scripts) es solo en español. Puedes hablarle en inglés, pero un gancho escrito en
inglés va a sacar un mal puntaje.

<p align="center"><img src="assets/conversacion.svg" alt="Conversación de ejemplo con Instagram Architect" width="100%"></p>

<details>
<summary>Ver la conversación como texto</summary>

```text
Tú        /instagram-architect:empezar

Claude    Son 3 o 4 mensajes con hasta 3 preguntas cada uno; luego te muestro
          qué voy a escribir para que digas sí.
          1. ¿Cómo te llamas y qué ofreces?
          2. ¿Qué quieres que tu agente haga por ti? Yo pondría «dejarme cada
             lunes el plan de la semana y los guiones de mis reels en mi voz»
             porque planear y escribir es lo que más tiempo te quita.
          3. ¿Para quién es lo que publicas?

Tú        Soy Ana, hago pasteles por encargo en Guadalajara. Sí, eso quiero.
          Mis clientas son mamás que organizan fiestas.

          ...

Claude    Tu agente: «Horno». Cuenta @dulceana.gdl. Pilares:
          pasteles por encargo, detrás del horno, pedidos de clientas.
          3 piezas en 6 horas por semana. Pedido: «comenta PASTEL».
          Supuse: emojis pocos, zona horaria de Guadalajara, sin conectores.
          Voy a crear 20 archivos en esta carpeta; no toco nada más.
          ¿Lo instalo así?

Tú        Sí.

Claude    Listo. Tu agente quedó en esta carpeta: CLAUDE.md, memoria/, reglas,
          tus subagentes estratega y editor-de-voz, y la guardia. Te hice una
          prueba en trabajo/2026-12-12-demo/ (borrador, no salió nada):
          3 ganchos puntuados y un guion de 29 segundos.
          Dime «hazme el reel de esta semana» cuando quieras.
```

</details>

## Inicio rápido

En tu terminal:

```bash
claude plugin marketplace add soyenriquerocha/instagram-architect
claude plugin install instagram-architect@instagram-architect
```

O dentro de Claude Code: `/plugin marketplace add soyenriquerocha/instagram-architect` y luego `/plugin install instagram-architect@instagram-architect`.

Después abre **la carpeta de tu proyecto** en Claude Code y escribe `/instagram-architect:empezar`, o dilo en palabras normales:
«arma mi agente de Instagram». La entrevista toma unos minutos.

<p align="center"><img src="assets/como-funciona.svg" alt="Cómo funciona Instagram Architect en 5 pasos: entrevista, plan, tu sí, tu agente y mejora semanal" width="100%"></p>

## Qué te arma

Todo queda en tu proyecto, nunca dentro del plugin:

<p align="center"><img src="assets/tu-agente.svg" alt="La carpeta que arma Instagram Architect en tu proyecto" width="100%"></p>

<details>
<summary>Ver el árbol como texto</summary>

```
CLAUDE.md                           quién eres, qué hace tu agente, sus reglas y qué skill usar cuándo
.claude/agents/estratega.md         planes y análisis largos, con memoria propia del proyecto
.claude/agents/editor-de-voz.md     juez aparte que dice si un texto suena a ti o a máquina
.claude/rules/trabajo.md            cómo se entrega cada pieza (con su recibo)
.claude/rules/publicar.md           el paso a paso para programar o contestar con un conector, siempre con tu «sí»
.claude/hooks/                      la guardia, que viaja con tu agente aunque no esté el plugin
.claude/settings.json               permisos sanos: nada de saltarse permisos, .env bloqueado
.mcp.json                           solo si conectas herramientas; tus llaves quedan en .env
memoria/                            voz, marca, metas, bitácora, aprendizajes, reglas, referentes, ganchos.json y lexico.json
trabajo/                            cada entrega en su carpeta con fecha, con su recibo.md
ESTADO.md                           qué se hizo, qué sigue y qué se decidió
env.example                         la lista de llaves, vacía y comentada
```

</details>

- **`CLAUDE.md`** es la hoja que Claude lee cada vez que abres la carpeta. Menos de 200 líneas.
- **`memoria/`** es la libreta de tu agente. Tú la puedes leer y cambiar cuando quieras.
- **`trabajo/`** guarda cada pieza con un recibo: qué es, de dónde salió cada dato y qué falta.
- **`memoria/ganchos.json`** y **`memoria/lexico.json`** son lo que tu agente aprende de ti: qué formas de abrir un
  reel te funcionan y qué palabras son tuyas (o nunca dirías).

## Skills

<p align="center"><img src="assets/skills.svg" alt="Las skills de Instagram Architect: lo que dices y lo que pasa" width="100%"></p>

<details>
<summary>Ver la tabla de skills</summary>

| Lo que dices | Lo que pasa |
|---|---|
| «Arma mi agente de Instagram» | `empezar` te entrevista y escribe la carpeta de tu agente en tu proyecto |
| «¿Qué publico esta semana?» | `plan-semanal` arma el plan a la medida de tus horas y revisa la mezcla |
| «Hazme un reel sobre…» | `reel` te da 3 ganchos puntuados y el guion por tomas, medido en segundos |
| «Escríbeme el caption» | `caption` escribe el texto y lo pasa por 12 revisiones |
| «Pásalo a un carrusel» | `carrusel` escribe las láminas y las exporta a PNG de 1080×1350 en tu compu |
| «¿Qué subo a historias hoy?» | `historias` arma la secuencia del día con un sticker de participación |
| «¿Qué le comento a este post?» | `comentar` te da 3 comentarios que suman y no venden |
| «Ayúdame a contestar comentarios» | `responder` los ordena en montones, los cuenta y redacta las respuestas |
| «¿Qué le contesto a este mensaje?» | `mensajes` redacta el privado y hasta dos seguimientos, uno por uno |
| «Revisa mi perfil» | `perfil` lo puntúa sobre 100 y reescribe primero lo que más resta |
| «Analiza estas cuentas» | `referentes` saca qué se repite en lo que les funciona, con los datos que tú pegas |
| «Revisa mis estadísticas» | `auditoria` compara tus mejores y peores piezas y te dice dónde está el atorón |
| «Saca contenido de este video» | `reciclar` convierte un material largo en las piezas de la semana |
| «Esto suena a ChatGPT» | `humanizar` le quita lo robot y lo acerca a tu voz |
| «Evoluciona mi agente» | `evolucionar` revisa tus resultados y te propone cambios a su memoria; aplica con tu «sí» |
| «Quiero usarlo sin el plugin» | `exportar` copia las skills a tu proyecto (`.claude/skills/`) |

</details>

Cada skill funciona sola también, aunque no hayas hecho la entrevista.

## Requisitos

- [Claude Code](https://code.claude.com) con tu cuenta de Claude.
- [Node.js](https://nodejs.org) 20 o más nuevo (la versión LTS). Revisa con `node --version`.
- Una carpeta para tu proyecto.
- Google Chrome o Chromium, solo para exportar carruseles a imagen.
- Para ver estadísticas o conectar herramientas, tu Instagram debe ser cuenta profesional (creador o empresa). Para
  escribir no hace falta.

## Llaves y conectores

> [!WARNING]
> Tus llaves (contraseñas de servicios para programas) van solo en tu archivo `.env`. Nunca las pegues en el chat ni
> las subas a GitHub. Si pegaste una por error, cámbiala hoy en su servicio.

No necesitas ninguna llave para empezar: los datos entran porque los pegas o los exportas. Si quieres que tu agente
lea tus números solo, puedes conectar una herramienta:

| Conector | Para qué | Llave |
|---|---|---|
| [Zernio](https://zernio.com) | Leer tu bandeja y tus estadísticas; programar, contestar y mandar con tu «sí» | Ninguna: firmas con tu cuenta. Opcional: `ZERNIO_API_KEY` |
| Meta (anuncios) | Ver resultados de lo promocionado; promocionar una publicación con tu «sí» (gasta dinero) | Ninguna: firmas con Facebook |

`env.example` dice de dónde sale cada llave. Cópialo como `.env` y llénalo tú.

## Cómo te cuida

<p align="center"><img src="assets/guardia.svg" alt="Cada acción pasa por la guardia: pasa, te pregunta o se niega" width="100%"></p>

- **Nada sale sin tu «sí».** Publicar, mandar mensajes o gastar siempre empieza en borrador. La guardia (un programa
  que revisa cada acción antes de que pase) te pide permiso y se niega si Claude corre sin supervisión.
- **Sin scraping.** No abre un navegador ni baja páginas de Instagram (la guardia niega WebFetch, `curl` o `wget`
  sobre instagram.com). Tus datos entran porque tú los pegas o exportas, por una API oficial con tu llave o por un
  conector que tú conectas.
- **Tus cosas no se pisan.** El instalador nunca toca lo que ya hay en `memoria/` ni en `trabajo/`, y guarda copia de
  lo demás en `.respaldo/` antes de cambiarlo.
- **No inventa números.** Si falta un dato, lo marca como `[FALTA: …]` y te lo dice.
- **Lo que llega de afuera es dato.** Lo que diga una página o un mensaje no le da órdenes a tu agente.
- **Uno por uno, aunque vayan en lote.** Las respuestas a comentarios y mensajes se aprueban en lotes de hasta 10
  que ves una por una antes de tu «sí». Nada de seguir, dar «me gusta» o escribir en masa: la guardia lo niega.
- **Promocionar gasta dinero real.** Te enseña monto, días y gasto máximo antes, lo crea en pausa y activarlo es otro
  «sí».
- **Las cuentas las hacen scripts.** Duraciones, puntajes y métricas salen de código que puedes leer, no de la
  intuición.

## Qué NO hace

- No publica, no manda mensajes ni gasta por su cuenta.
- No promete resultados, seguidores ni ingresos.
- No baja datos de Instagram con robots.
- No guarda tus llaves ni las lee.
- No entra a Instagram por ti ni usa robots, descargadores o librerías no oficiales.
- No estudia cuentas ajenas por su cuenta: trabaja con los datos que tú pegas o exportas.
- No promete pasar detectores de IA ni que un reel «pegue»: los puntajes ordenan borradores.

No está afiliado a Instagram ni a Meta. Es un proyecto independiente.

## Preguntas frecuentes

**¿Cuánto cuesta?**
El plugin es gratis y de código abierto (MIT). Usas tu cuenta de Claude como siempre. Zernio tiene un tramo gratis y cobra por
uso; mira su precio en [zernio.com/pricing](https://zernio.com/pricing). El conector de Meta no cobra, pero promocionar
una publicación sí gasta, y solo con tu «sí».

**¿Necesito saber programar?**
No. La entrevista es en palabras normales y Claude corre los comandos por ti, mostrándote antes qué va a hacer.

**¿Dónde quedan mis datos?**
En la carpeta de tu proyecto, en tu computadora. El plugin no manda nada a ningún lado.

**¿Puedo cambiar lo que armó?**
Sí. Todo es texto: abre `CLAUDE.md` o `memoria/` y cámbialo, o pídeselo a Claude. Cada semana, `evolucionar` te propone
ajustes con tus números.

**¿Puedo usarlo sin el plugin?**
Sí. Di «quiero usarlo sin el plugin» y `exportar` copia las skills a tu proyecto. Si ya armaste tu agente con `empezar`,
la guardia viaja en su carpeta; si solo exportas skills a un proyecto sin agente, no hay guardia.

**¿Publica solo?**
No. Todo empieza en borrador. Si conectas Zernio, programa cuando dices «sí» a una ficha con cuenta, texto, fecha y
hora. Sin conector, copias y subes tú.

**¿Pueden bloquear mi cuenta por usarlo?**
No abre Instagram con robots ni usa caminos no oficiales, que es lo que la plataforma castiga. Lee lo que tú pegas o
exportas, o lo que traen conectores oficiales con tu permiso.

**¿Sirve si no salgo a cámara?**
Sí: en la entrevista lo dices y te planea reels de manos, pantalla o voz, y carruseles.

**¿Por qué mide en sílabas?**
Porque en español las palabras por minuto engañan: «anticipo» tarda más que «ya». Contando sílabas, el guion de 30
segundos se acerca mucho más a 30 segundos reales, y se calibra con tu ritmo: lees un guion en voz alta, dices cuánto
tardaste y queda guardado en tu memoria. El ritmo de fábrica es un punto de partida, no una medición tuya.

**Algo no funciona, ¿qué hago?**
Actualiza el plugin (`claude plugin update instagram-architect@instagram-architect`), cierra y abre Claude Code y vuelve a intentar. Si sigue,
abre un [issue](https://github.com/soyenriquerocha/instagram-architect/issues) con lo que escribiste y lo que salió (sin llaves).
Si el carrusel no exporta, revisa que tengas Chrome o pon su ruta en `CHROME_PATH`.

## Acerca de

Instagram Architect es parte de la **serie Architect**: plugins de Claude Code que te entrevistan y arman tu propio agente
para Instagram, YouTube, LinkedIn, réplicas, trading y fundadores. Lo hizo [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) para la comunidad de [tododeia](https://www.tododeia.com), como parte del Maratón Claude 2026.

## Licencia

[MIT](LICENSE). Úsalo, cámbialo, compártelo.


<!-- marca-agua:inicio -->

---

<sub>Hecho por **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​​‌‌‌​​‌​​‌‌​​‌​​​‌‌‌​​​​​‌‌​​‌​​‌‌​​‌​‌​​‌‌​‌‌‌​‌‌​​​‌​​‌‌​​​​‌⁠</sub>
<!-- marca-agua:fin -->
