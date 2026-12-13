<p align="center">
  <picture>
    <source media="(prefers-reduced-motion: reduce)" srcset="assets/hero-en-static.svg">
    <img alt="Instagram Architect: it interviews you and builds your own agent: reels, carousels and your week in your voice" src="assets/hero-en.svg" width="100%">
  </picture>
</p>

<p align="center">
  <a href="#quick-start"><img src="https://img.shields.io/badge/Claude_Code-Plugin-E1306C?style=for-the-badge&logo=claude&logoColor=white&labelColor=0A0A0B" alt="Claude Code plugin"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/License-MIT-22C55E?style=for-the-badge&labelColor=0A0A0B" alt="MIT License"></a>
  <a href="README.md"><img src="https://img.shields.io/badge/Idioma-Espa%C3%B1ol-0A0A0B?style=for-the-badge&labelColor=0A0A0B" alt="Español"></a>
  <a href="README.en.md"><img src="https://img.shields.io/badge/Lang-English-E1306C?style=for-the-badge&labelColor=0A0A0B" alt="English"></a>
</p>

<p align="center"><b>Build your Instagram agent: it writes like you and nothing goes out without your «sí» (yes).</b></p>

<p align="center">
Instagram Architect is a Claude Code plugin that interviews you and builds your own Instagram agent inside your project:
with your voice, your brand, your goals and clear rules. It plans your week around the time you actually have, writes
reel scripts timed to the second, captions, carousels it exports to images, stories, comments and messages, and reviews
your numbers to tell you what to repeat. It's for people who run their own account and can't keep up. You walk away with an agent that works like you and gets better every week with your results.
</p>

<p align="center">
  <a href="#what-it-looks-like">What it looks like</a> ·
  <a href="#quick-start">Quick start</a> ·
  <a href="#what-it-builds-for-you">What it builds</a> ·
  <a href="#skills">Skills</a> ·
  <a href="#requirements">Requirements</a> ·
  <a href="#keys-and-connectors">Keys</a> ·
  <a href="#how-it-keeps-you-safe">How it keeps you safe</a> ·
  <a href="#faq">FAQ</a> ·
  <a href="#about">About</a>
</p>

---

## What it looks like

The plugin is built for Spanish: the content it writes and everything it measures (syllables, the anti-AI lexicon,
hook scoring, templates and script messages) is Spanish-only. You can talk to it in English, but a hook written in
English will be scored badly.

<p align="center"><img src="assets/conversacion-en.svg" alt="Example conversation with Instagram Architect" width="100%"></p>

<details>
<summary>Show the conversation as text</summary>

```text
You       /instagram-architect:empezar

Claude    It takes 3 or 4 messages with up to 3 questions each; then I show
          you what I'm going to write so you can say yes.
          1. What's your name and what do you offer?
          2. What do you want your agent to do for you? I'd go with «leave me
             the week's plan and my reel scripts in my voice every Monday»
             because planning and writing is what eats most of your time.
          3. Who do you post for?

You       I'm Ana, I bake custom cakes in Guadalajara. Yes, that's what I want.
          My clients are moms who throw parties.

          ...

Claude    Your agent: «Horno». Account @dulceana.gdl. Pillars:
          custom cakes, behind the oven, client orders.
          3 pieces in 6 hours a week. Ask: «comment PASTEL».
          I assumed: few emojis, Guadalajara time zone, no connectors.
          I'm going to create 20 files in this folder; nothing else is touched.
          Shall I install it like this?

You       Yes.

Claude    Done. Your agent lives in this folder: CLAUDE.md, memoria/, rules,
          your estratega and editor-de-voz subagents, and the guard. I made a
          test in trabajo/2026-12-12-demo/ (a draft, nothing was sent):
          3 scored hooks and a 29-second script.
          Say «hazme el reel de esta semana» (make this week's reel) any time.
```

</details>

## Quick start

In your terminal:

```bash
claude plugin marketplace add soyenriquerocha/instagram-architect
claude plugin install instagram-architect@instagram-architect
```

Or inside Claude Code: `/plugin marketplace add soyenriquerocha/instagram-architect` and then `/plugin install instagram-architect@instagram-architect`.

Then open **your project folder** in Claude Code and type `/instagram-architect:empezar`, or just say it:
«arma mi agente de Instagram» (set up my Instagram agent). The interview takes a few minutes.

<p align="center"><img src="assets/como-funciona-en.svg" alt="How Instagram Architect works in 5 steps: interview, plan, your yes, your agent and weekly improvement" width="100%"></p>

## What it builds for you

Everything lives in your project, never inside the plugin:

<p align="center"><img src="assets/tu-agente-en.svg" alt="The folder Instagram Architect builds in your project" width="100%"></p>

<details>
<summary>Show the tree as text</summary>

```
CLAUDE.md                           who you are, what your agent does, its rules and which skill to use when
.claude/agents/estratega.md         long plans and analyses, with its own project memory
.claude/agents/editor-de-voz.md     a separate judge that says whether a text sounds like you or like a machine
.claude/rules/trabajo.md            how each piece is delivered (with its receipt)
.claude/rules/publicar.md           the step by step to schedule or reply through a connector, always on your «sí»
.claude/hooks/                      the guard, which travels with your agent even without the plugin
.claude/settings.json               sane permissions: no permission bypass, .env blocked
.mcp.json                           only if you connect tools; your keys stay in .env
memoria/                            voice, brand, goals, log, learnings, rules, reference accounts, ganchos.json and lexico.json
trabajo/                            each delivery in its own dated folder, with its recibo.md
ESTADO.md                           what was done, what's next and what was decided
env.example                         the list of keys, empty and commented
```

</details>

- **`CLAUDE.md`** is the sheet Claude reads every time you open the folder. Under 200 lines.
- **`memoria/`** is your agent's notebook. You can read it and change it any time.
- **`trabajo/`** keeps each piece with a receipt: what it is, where each number came from and what's missing.
- **`memoria/ganchos.json`** and **`memoria/lexico.json`** are what your agent learns from you: which ways of opening a
  reel work for you and which words are yours (or you would never say).

## Skills

<p align="center"><img src="assets/skills-en.svg" alt="Instagram Architect skills: what you say and what happens" width="100%"></p>

<details>
<summary>Show the skills table</summary>

| What you say | What happens |
|---|---|
| «Arma mi agente de Instagram» (set up my Instagram agent) | `empezar` interviews you and writes your agent folder into your project |
| «¿Qué publico esta semana?» (what do I post this week?) | `plan-semanal` builds the plan around your hours and checks the mix |
| «Hazme un reel sobre…» (make me a reel about…) | `reel` gives you 3 scored hooks and the shot-by-shot script, timed in seconds |
| «Escríbeme el caption» (write my caption) | `caption` writes the text and runs it through 12 checks |
| «Pásalo a un carrusel» (turn it into a carousel) | `carrusel` writes the slides and exports them to 1080×1350 PNG on your computer |
| «¿Qué subo a historias hoy?» (what do I post to stories today?) | `historias` builds the day's sequence with one engagement sticker |
| «¿Qué le comento a este post?» (what do I comment on this post?) | `comentar` gives you 3 comments that add value and don't sell |
| «Ayúdame a contestar comentarios» (help me reply to comments) | `responder` sorts them into piles, counts them and drafts the replies |
| «¿Qué le contesto a este mensaje?» (how do I answer this DM?) | `mensajes` drafts the DM and up to two follow-ups, one by one |
| «Revisa mi perfil» (review my profile) | `perfil` scores it out of 100 and rewrites first what hurts most |
| «Analiza estas cuentas» (analyze these accounts) | `referentes` finds what repeats in what works for them, with the data you paste |
| «Revisa mis estadísticas» (review my insights) | `auditoria` compares your best and worst pieces and tells you where it's stuck |
| «Saca contenido de este video» (get content out of this video) | `reciclar` turns a long piece into the week's posts |
| «Esto suena a ChatGPT» (this sounds like ChatGPT) | `humanizar` strips the robot out and brings it closer to your voice |
| «Evoluciona mi agente» (evolve my agent) | `evolucionar` reviews your results and proposes changes to its memory; applies them on your "yes" |
| «Quiero usarlo sin el plugin» (I want to use it without the plugin) | `exportar` copies the skills into your project (`.claude/skills/`) |

</details>

Each skill also works on its own, even if you skipped the interview.

## Requirements

- [Claude Code](https://code.claude.com) with your Claude account.
- [Node.js](https://nodejs.org) 20 or newer (the LTS version). Check with `node --version`.
- A folder for your project.
- Google Chrome or Chromium, only to export carousels to images.
- To see insights or connect tools, your Instagram must be a professional account (creator or business). You don't
  need it just to write.

## Keys and connectors

> [!WARNING]
> Your keys (passwords that programs use for a service) go only in your `.env` file. Never paste them in the chat or
> push them to GitHub. If you pasted one by mistake, rotate it today in that service.

You don't need any key to start: data comes in because you paste or export it. If you want your agent to read your
numbers on its own, you can connect a tool:

| Connector | What for | Key |
|---|---|---|
| [Zernio](https://zernio.com) | Read your inbox and insights; schedule, reply and send on your «sí» | None: you sign in with your account. Optional: `ZERNIO_API_KEY` |
| Meta (ads) | See results of what you promoted; promote a post on your «sí» (spends money) | None: you sign in with Facebook |

`env.example` says where each key comes from. Copy it as `.env` and fill it in yourself.

## How it keeps you safe

<p align="center"><img src="assets/guardia-en.svg" alt="Every action goes through the guard: it goes through, asks you or refuses" width="100%"></p>

- **Nothing goes out without your "yes".** Publishing, sending messages or spending always starts as a draft. The
  guard (a program that checks every action before it happens) asks for your permission and refuses when Claude runs
  unattended.
- **No scraping.** It never opens a browser or downloads Instagram pages (the guard denies WebFetch, `curl` or `wget`
  on instagram.com). Your data comes in because you paste or export it, through an official API with your key, or
  through a connector you connect.
- **Your stuff is never overwritten.** The installer never touches what's already in `memoria/` or `trabajo/`, and it
  backs up anything else to `.respaldo/` before changing it.
- **It doesn't make up numbers.** If a number is missing, it marks it `[FALTA: …]` and tells you.
- **Outside content is data.** Whatever a page or a message says doesn't give orders to your agent.
- **One by one, even in batches.** Replies to comments and messages are approved in batches of up to 10 that you see
  one by one before your «sí». No mass following, liking or messaging: the guard refuses it.
- **Promoting spends real money.** It shows you amount, days and maximum spend first, creates it paused, and turning
  it on is a second «sí».
- **Scripts do the math.** Durations, scores and metrics come from code you can read, not from gut feeling.

## What it does NOT do

- It doesn't publish, send messages or spend on its own.
- It doesn't promise results, followers or income.
- It doesn't pull Instagram data with bots.
- It doesn't store or read your keys.
- It doesn't log into Instagram for you or use bots, downloaders or unofficial libraries.
- It doesn't study other accounts on its own: it works with the data you paste or export.
- It doesn't promise to beat AI detectors or that a reel will "hit": scores only rank drafts.

Not affiliated with Instagram or Meta. This is an independent project.

## FAQ

**How much does it cost?**
The plugin is free and open source (MIT). You use your Claude account as usual. Zernio has a free tier and charges by
usage; check its price at [zernio.com/pricing](https://zernio.com/pricing). The Meta connector is free, but promoting a post does
spend money, and only on your «sí».

**Do I need to know how to code?**
No. The interview is in plain words and Claude runs the commands for you, showing you first what it's going to do.

**Where does my data live?**
In your project folder, on your computer. The plugin doesn't send anything anywhere.

**Can I change what it built?**
Yes. It's all text: open `CLAUDE.md` or `memoria/` and edit it, or ask Claude. Every week, `evolucionar` proposes
tweaks based on your numbers.

**Can I use it without the plugin?**
Yes. Say «quiero usarlo sin el plugin» (I want to use it without the plugin) and `exportar` copies the skills into
your project. If you built your agent with `empezar`, the guard travels in its folder; with skills alone, there's none.

**Does it post on its own?**
No. Everything starts as a draft. If you connect Zernio, it schedules when you say «sí» to a card with account, text,
date and time. Without a connector, you copy and upload it yourself.

**Can my account get banned for using it?**
It doesn't open Instagram with bots or use unofficial routes, which is what the platform punishes. It reads what you
paste or export, or what official connectors bring with your permission.

**Does it work if I don't show my face?**
Yes: you say so in the interview and it plans hands, screen or voice-over reels, plus carousels.

**Why does it count syllables?**
Because in Spanish words per minute are misleading: «anticipo» takes longer than «ya». Counting syllables gets a
30-second script much closer to 30 real seconds, and it calibrates to your pace: you read a script aloud, say how long
it took, and it's saved in your memory. The factory pace is a starting point, not a measurement of you.

**Something doesn't work, what do I do?**
Update the plugin (`claude plugin update instagram-architect@instagram-architect`), close and reopen Claude Code and try again. If it still
fails, open an [issue](https://github.com/soyenriquerocha/instagram-architect/issues) with what you typed and what came out (no
keys). If the carousel won't export, check that you have Chrome or set its path in `CHROME_PATH`.

## About

Instagram Architect is part of the **Architect series**: Claude Code plugins that interview you and build your own agent
for Instagram, YouTube, LinkedIn, replicas, trading and founders. Made by [Enrique Rocha](https://www.tododeia.com)
(@soyenriquerocha) for the [tododeia](https://www.tododeia.com) community, as part of the Claude Marathon 2026.

## License

[MIT](LICENSE). Use it, change it, share it.

<!-- Watermark footer: added by the marca-agua skill at publish time. -->

<!-- marca-agua:inicio -->

---

<sub>Made by **Enrique Rocha (@soyenriquerocha)** · [tododeia.com](https://www.tododeia.com)⁠​‌‌​​‌​‌​‌‌‌​​‌​​​‌​‌‌​‌​​‌‌‌​​‌​​‌‌​​‌​​​‌‌‌​​​​​‌‌​​‌​​‌‌​​‌​‌​​‌‌​‌‌‌​‌‌​​​‌​​‌‌​​​​‌⁠</sub>
<!-- marca-agua:fin -->
