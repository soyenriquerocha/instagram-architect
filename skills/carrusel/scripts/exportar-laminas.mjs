#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// exportar-laminas.mjs: fotografía cada lámina de un HTML local con el Chrome de la computadora (sin ventana) y
// deja un PNG de 1080×1350 por lámina. No abre ninguna página de internet: se niega si el HTML pide algo remoto.
// Solo librería estándar de Node >= 20.

import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const AYUDA = `exportar-laminas.mjs: pasa las láminas de un HTML local a PNG con Chrome sin ventana.

Uso:
  node exportar-laminas.mjs --html laminas.html --salida png/ [--escala 1|2] [--chrome <ruta>] [--permitir-red] [--json]

Opciones:
  --escala 1|2     1 = 1080×1350 (por defecto) · 2 = 2160×2700 para pantallas de alta densidad.
  --chrome <ruta>  Ruta a Chrome o Chromium. Si no, usa la variable CHROME_PATH, luego la línea CHROME_PATH= del .env
                   de la carpeta donde lo corres (solo esa línea; el resto del .env no se lee) y al final lo busca
                   en los lugares de siempre.
  --permitir-red   Deja pasar un HTML que pide fuentes o imágenes de internet (por defecto se niega y Chrome
                   corre sin poder resolver dominios). Nunca deja pasar <script>, <meta http-equiv>, <iframe>,
                   srcset ni direcciones de Instagram.
  --json           Imprime el resultado como JSON.
  --help           Muestra esta ayuda.

Sin Chrome: instala Google Chrome, pon CHROME_PATH=<ruta> en el .env de la carpeta del proyecto o usa --chrome <ruta>. También puedes exportar a mano
(skill carrusel, references/exportar-a-mano.md).

Salida: 0 = todos los PNG miden bien · 1 = no se pudo (sin Chrome, HTML con internet, PNG de otra medida) · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Formato vertical 4:5 del feed de Instagram.
const ANCHO = 1080;
const ALTO = 1350;
// Tiempo virtual que Chrome espera antes de la foto: alcanza para cargar una fuente local y pintar, sin red de por medio.
const ESPERA_MS = 4000;
// Tope por lámina: si Chrome no termina en 60 s, algo está trabado y es mejor avisar que esperar para siempre.
const TOPE_MS = 60000;
// Dónde suele estar Chrome o Chromium en macOS, Windows y Linux, más los nombres que se buscan en el PATH.
const RUTAS_CONOCIDAS = [
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/Applications/Chromium.app/Contents/MacOS/Chromium',
  '/Applications/Google Chrome Canary.app/Contents/MacOS/Google Chrome Canary',
  'C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe',
  'C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe',
  '/usr/bin/google-chrome', '/usr/bin/google-chrome-stable', '/usr/bin/chromium', '/usr/bin/chromium-browser', '/snap/bin/chromium',
];
const NOMBRES_PATH = ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome'];

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`exportar-laminas.mjs: ${msg}\nPrueba: node exportar-laminas.mjs --help\n`);
  process.exit(2);
}

/** Lee SOLO la línea CHROME_PATH= del .env de `dir` (la carpeta del proyecto). Nadie más carga el .env, así que sin
 * esto la instrucción «pon CHROME_PATH en tu .env» no haría nada. No devuelve ni imprime ninguna otra línea: ahí
 * viven las llaves de los conectores. Devuelve la ruta (sin comillas) o null. */
export function chromeDelEnv(dir = process.cwd()) {
  let texto;
  try { texto = fs.readFileSync(path.join(dir, '.env'), 'utf8'); } catch { return null; }
  for (const linea of texto.split(/\r?\n/)) {
    const m = linea.match(/^\s*(?:export\s+)?CHROME_PATH\s*=\s*(.*?)\s*$/);
    if (!m) continue;
    const valor = m[1].replace(/^(["'])(.*)\1$/, '$2').trim();
    return valor || null;
  }
  return null;
}

/** Busca Chrome: --chrome, variable CHROME_PATH, línea CHROME_PATH= del .env, rutas conocidas y el PATH.
 * Devuelve la ruta o null. */
export function buscarChrome(preferida = null, env = process.env, dir = process.cwd()) {
  for (const c of [preferida, env.CHROME_PATH, chromeDelEnv(dir)].filter(Boolean)) if (fs.existsSync(c)) return c;
  for (const c of RUTAS_CONOCIDAS) if (fs.existsSync(c)) return c;
  const buscador = process.platform === 'win32' ? 'where' : 'which';
  for (const n of NOMBRES_PATH) {
    const r = spawnSync(buscador, [n], { encoding: 'utf8' });
    if (r.status === 0 && r.stdout.trim()) return r.stdout.trim().split(/\r?\n/)[0];
  }
  return null;
}

/** Recursos remotos en el HTML (src, href o url() con http/https). */
export function recursosRemotos(html) {
  const out = [];
  for (const m of html.matchAll(/\b(?:src|href)\s*=\s*["']?\s*(https?:\/\/[^"'\s>]+)/gi)) out.push(m[1]);
  for (const m of html.matchAll(/url\(\s*["']?\s*(https?:\/\/[^"')\s]+)/gi)) out.push(m[1]);
  for (const m of html.matchAll(/@import\s+["'](https?:\/\/[^"']+)/gi)) out.push(m[1]);
  // srcset trae varias URL separadas por comas: basta con que una sea remota.
  for (const m of html.matchAll(/\bsrcset\s*=\s*["']([^"']*)["']/gi)) for (const u of m[1].match(/https?:\/\/[^\s,]+/gi) || []) out.push(u);
  // Cualquier URL suelta que no esté en src/href (por ejemplo dentro de un atributo de datos) también cuenta.
  for (const m of html.matchAll(/\b(?:poster|data|action|formaction|background)\s*=\s*["']?\s*(https?:\/\/[^"'\s>]+)/gi)) out.push(m[1]);
  return [...new Set(out)];
}

/** Etiquetas que pueden cargar o navegar a algo sin que se vea en src/href: se rechazan siempre, aun con
 * --permitir-red. Una lámina es dibujo estático: no necesita código, ni redirecciones, ni marcos. */
export function etiquetasPeligrosas(html) {
  const out = [];
  const reglas = [
    ['<script', /<script\b/i], ['<meta http-equiv', /<meta\b[^>]*\bhttp-equiv\b/i], ['<iframe', /<iframe\b/i],
    ['<frame', /<frame\b/i], ['<object', /<object\b/i], ['<embed', /<embed\b/i], ['<base', /<base\b/i],
    ['<link rel=prefetch/preconnect', /<link\b[^>]*\brel\s*=\s*["']?(?:prefetch|preconnect|dns-prefetch|prerender)/i],
    ['srcset', /\bsrcset\s*=/i], ['manejador on…=', /<[^>]+\son[a-z]+\s*=/i], ['javascript:', /javascript\s*:/i],
  ];
  for (const [nombre, re] of reglas) if (re.test(html)) out.push(nombre);
  return out;
}

/** Ids de las láminas, en orden: <section class="lamina…" id="lN">. */
export function idsDeLaminas(html) {
  return [...html.matchAll(/<section\b[^>]*class="[^"]*\blamina\b[^"]*"[^>]*\bid="(l\d+)"/g)].map((m) => m[1]);
}

/** Ancho y alto de un PNG leyendo su cabecera (bytes 16 a 23 del bloque IHDR). */
export function medidasPng(buf) {
  const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  if (!buf || buf.length < 24 || !buf.subarray(0, 8).equals(firma) || buf.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { ancho: buf.readUInt32BE(16), alto: buf.readUInt32BE(20) };
}

// Sin --permitir-red, Chrome no puede resolver ningún nombre de dominio: aunque algo se colara en el HTML, no llega a
// internet (un archivo file:// no necesita resolver nada).
const SIN_RED = '--host-resolver-rules=MAP * ~NOTFOUND';

function capturar(chrome, url, png, escala, perfil, permitirRed = false) {
  execFileSync(chrome, [...(permitirRed ? [] : [SIN_RED]),
    '--headless=new', '--disable-gpu', '--hide-scrollbars', '--no-first-run', '--no-default-browser-check',
    '--disable-extensions', '--disable-background-networking', '--disable-sync', '--metrics-recording-only',
    `--user-data-dir=${perfil}`, `--force-device-scale-factor=${escala}`, `--window-size=${ANCHO},${ALTO}`,
    `--virtual-time-budget=${ESPERA_MS}`, `--screenshot=${png}`, url,
  ], { stdio: 'pipe', timeout: TOPE_MS });
}

function main(argv) {
  const args = { html: null, salida: null, escala: 1, chrome: null, permitirRed: false, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--html') args.html = valor();
    else if (a === '--salida') args.salida = valor();
    else if (a === '--escala') args.escala = Number(valor());
    else if (a === '--chrome') args.chrome = valor();
    else if (a === '--permitir-red') args.permitirRed = true;
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.html || !args.salida) salirUso('faltan --html <archivo> y --salida <carpeta>');
  if (![1, 2].includes(args.escala)) salirUso('--escala debe ser 1 o 2');
  let html;
  try { html = fs.readFileSync(args.html, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.html}: ${e.message}`); }

  const fin = (r, codigo) => {
    if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
    else {
      for (const p of r.problemas) process.stdout.write(`- ${p}\n`);
      for (const a of r.archivos) process.stdout.write(`${a.ok ? 'ok ' : 'MAL'} ${a.archivo} (${a.ancho}×${a.alto})\n`);
      if (codigo === 0) process.stdout.write(`Listo: ${r.archivos.length} PNG en ${path.resolve(args.salida)}\n`);
    }
    process.exit(codigo);
  };
  const base = { ok: false, chrome: null, archivos: [], problemas: [] };

  const peligrosas = etiquetasPeligrosas(html);
  if (peligrosas.length) {
    base.problemas.push(`El HTML trae ${peligrosas.join(', ')}. Una lámina es estática: sin código, sin redirecciones, sin marcos ni srcset. Quítalo (ni con --permitir-red se acepta).`);
    return fin(base, 1);
  }
  if (/instagram\.com|instagr\.am/i.test(html) && /https?:\/\/[^"'\s>]*(?:instagram\.com|instagr\.am)/i.test(html)) {
    base.problemas.push('El HTML apunta a Instagram. Chrome sin ventana nunca abre Instagram (va contra sus reglas): quita esa dirección.');
    return fin(base, 1);
  }
  const remotos = recursosRemotos(html);
  if (remotos.length && !args.permitirRed) {
    base.problemas.push(`El HTML pide ${remotos.length} recurso(s) de internet (${remotos.slice(0, 3).join(', ')}). El render es local: quítalos o usa --permitir-red si de verdad hace falta.`);
    return fin(base, 1);
  }
  const ids = idsDeLaminas(html);
  if (!ids.length) { base.problemas.push('El HTML no trae ninguna <section class="lamina" id="lN">. Ármalo con armar-laminas.mjs.'); return fin(base, 1); }
  const chrome = buscarChrome(args.chrome);
  if (!chrome) {
    base.problemas.push('No encontré Chrome ni Chromium. Dos salidas: instala Google Chrome (o pon CHROME_PATH=<ruta> en el .env de la carpeta del proyecto, o pasa --chrome <ruta>) y vuelve a correr esto, o exporta a mano con references/exportar-a-mano.md.');
    return fin(base, 1);
  }
  base.chrome = chrome;
  fs.mkdirSync(args.salida, { recursive: true });
  const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'laminas-chrome-'));
  const url = pathToFileURL(path.resolve(args.html)).href;
  try {
    ids.forEach((id, i) => {
      const archivo = path.resolve(args.salida, `lamina-${String(i + 1).padStart(2, '0')}.png`);
      try { capturar(chrome, `${url}#${id}`, archivo, args.escala, perfil, args.permitirRed); } catch (e) {
        base.problemas.push(`Chrome falló en la lámina ${i + 1}: ${String(e.message).split('\n')[0]}`);
      }
      let m = null;
      try { m = medidasPng(fs.readFileSync(archivo)); } catch { m = null; }
      const ok = !!m && m.ancho === ANCHO * args.escala && m.alto === ALTO * args.escala;
      base.archivos.push({ archivo, ancho: m?.ancho ?? 0, alto: m?.alto ?? 0, ok });
      if (!ok) base.problemas.push(`lamina-${String(i + 1).padStart(2, '0')}.png no mide ${ANCHO * args.escala}×${ALTO * args.escala}.`);
    });
  } finally { fs.rmSync(perfil, { recursive: true, force: true }); }
  base.ok = base.problemas.length === 0;
  return fin(base, base.ok ? 0 : 1);
}

// realpath de los dos lados: si el script se corre por un enlace simbólico (/tmp en macOS, ~/.claude enlazado,
// Dropbox), argv[1] trae el enlace y import.meta.url la ruta real; sin esto el script no haría nada y saldría 0.
if (esPrincipal()) main(process.argv.slice(2));

function esPrincipal() {
  try {
    return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
