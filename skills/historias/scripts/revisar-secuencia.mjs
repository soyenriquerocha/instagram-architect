#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-secuencia.mjs: revisa una secuencia de historias de Instagram escrita en JSON (arco, papeles, un solo
// sticker de participación antes de la mitad, texto corto) y, si se pide, la escribe como tabla en Markdown.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AYUDA = `revisar-secuencia.mjs: revisa una secuencia de historias y la pasa a tabla.

Uso:
  node revisar-secuencia.mjs --archivo secuencia.json [--md secuencia.md] [--json]

secuencia.json:
  { "arco": "dia" | "venta",
    "tema": "…",
    "historias": [ { "papel": "…", "se_ve": "…", "texto": "línea 1\\nlínea 2", "sticker": "encuesta", "voz": "…" } ] }

Papeles del arco «dia»:   abre · muestra · participa · cierra
Papeles del arco «venta»: problema · solucion · prueba · oferta · como-pedir
Stickers de participación: encuesta, preguntas, cuestionario, deslizador, tu-turno (uno solo por secuencia).
Otros stickers: enlace, cuenta-regresiva, mencion, ubicacion, musica.

Opciones:
  --md <archivo>  Escribe la secuencia como tabla en Markdown (solo si pasa la revisión).
  --json          Imprime el resultado como JSON.
  --help          Muestra esta ayuda.

Salida: 0 = pasa · 1 = no pasa (lista de problemas) · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Cuántas historias por arco. Un día normal: 4 a 6 (menos no cuenta nada; más y casi nadie llega al final). Una venta
// necesita sus cinco pasos y puede repetir uno (por ejemplo, dos pruebas): 5 o 6.
const RANGO = { dia: [4, 6], venta: [5, 6] };
const PAPELES = {
  dia: ['abre', 'muestra', 'participa', 'cierra'],
  venta: ['problema', 'solucion', 'prueba', 'oferta', 'como-pedir'],
};
// Cada historia pierde gente: lo que pide una acción va antes de la mitad. En un día normal eso es la 2 o la 3.
const POSICIONES_STICKER_DIA = [2, 3];
// En una venta, el sticker va donde ya hay algo que votar o preguntar: la prueba o la oferta.
const PAPELES_STICKER_VENTA = ['prueba', 'oferta'];
// Texto en pantalla: 2 líneas como mucho, de 34 caracteres. Es lo que se lee con letra grande antes de que pase la
// historia (unos 5 segundos para quien lee rápido).
const LINEAS_MAX = 2;
const CARACTERES_LINEA_MAX = 34;
const PARTICIPACION = new Set(['encuesta', 'preguntas', 'cuestionario', 'deslizador', 'tu-turno']);
const OTROS = new Set(['enlace', 'cuenta-regresiva', 'mencion', 'ubicacion', 'musica']);
// El sticker de enlace saca a la persona de las historias: solo al final de la secuencia.
const PAPELES_ENLACE = new Set(['cierra', 'oferta', 'como-pedir']);

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`revisar-secuencia.mjs: ${msg}\nPrueba: node revisar-secuencia.mjs --help\n`);
  process.exit(2);
}

const norm = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '-');

/** Revisa la secuencia. Devuelve la lista de problemas (vacía si pasa). */
export function revisar(sec) {
  const p = [];
  if (!sec || typeof sec !== 'object') return ['El archivo no es un objeto JSON.'];
  const arco = norm(sec.arco);
  if (!RANGO[arco]) return [`«arco» debe ser «dia» o «venta» (vino «${sec.arco}»).`];
  const hs = Array.isArray(sec.historias) ? sec.historias : [];
  const [min, max] = RANGO[arco];
  if (hs.length < min || hs.length > max) p.push(`Hay ${hs.length} historias; el arco «${arco}» lleva de ${min} a ${max}.`);
  const papeles = hs.map((h) => norm(h.papel));
  papeles.forEach((x, i) => { if (!PAPELES[arco].includes(x)) p.push(`Historia ${i + 1}: papel «${hs[i].papel}» no es del arco «${arco}» (${PAPELES[arco].join(', ')}).`); });
  for (const x of PAPELES[arco]) if (!papeles.includes(x)) p.push(`Falta una historia con papel «${x}».`);
  if (arco === 'dia') {
    if (papeles[0] && papeles[0] !== 'abre') p.push('La primera historia debe ser «abre».');
    if (papeles.length && papeles[papeles.length - 1] !== 'cierra') p.push('La última historia debe ser «cierra».');
  } else {
    const orden = papeles.map((x) => PAPELES.venta.indexOf(x)).filter((x) => x >= 0);
    if (orden.some((v, i) => i > 0 && v < orden[i - 1])) p.push('El arco de venta va en orden: problema, solución, prueba, oferta, cómo pedirlo.');
  }

  const conParticipacion = [];
  hs.forEach((h, i) => {
    const n = i + 1;
    if (!String(h.se_ve ?? '').trim()) p.push(`Historia ${n}: falta «se_ve» (qué se ve: foto, video, pantalla).`);
    const lineas = String(h.texto ?? '').split('\n').map((l) => l.trim()).filter(Boolean);
    if (lineas.length > LINEAS_MAX) p.push(`Historia ${n}: el texto tiene ${lineas.length} líneas (máximo ${LINEAS_MAX}).`);
    lineas.forEach((l, k) => { if ([...l].length > CARACTERES_LINEA_MAX) p.push(`Historia ${n}: la línea ${k + 1} tiene ${[...l].length} caracteres (máximo ${CARACTERES_LINEA_MAX}).`); });
    const stickers = (Array.isArray(h.sticker) ? h.sticker : h.sticker ? [h.sticker] : []).map(norm);
    for (const s of stickers) {
      if (PARTICIPACION.has(s)) conParticipacion.push({ n, papel: papeles[i], s });
      else if (!OTROS.has(s)) p.push(`Historia ${n}: no conozco el sticker «${s}».`);
      if (s === 'enlace' && !PAPELES_ENLACE.has(papeles[i])) p.push(`Historia ${n}: el sticker de enlace saca a la gente de tus historias; ponlo al final (cierre u oferta).`);
    }
  });
  if (conParticipacion.length !== 1) p.push(`Debe haber exactamente un sticker de participación (hay ${conParticipacion.length}).`);
  else {
    const c = conParticipacion[0];
    if (arco === 'dia' && !POSICIONES_STICKER_DIA.includes(c.n)) p.push(`El sticker «${c.s}» está en la historia ${c.n}; va en la 2 o la 3, antes de que se vaya la gente.`);
    if (arco === 'dia' && c.papel !== 'participa') p.push(`El sticker «${c.s}» va en la historia con papel «participa» (está en «${c.papel}»).`);
    if (arco === 'venta' && !PAPELES_STICKER_VENTA.includes(c.papel)) p.push(`En una venta, el sticker «${c.s}» va en la prueba o en la oferta (está en «${c.papel}»).`);
  }
  return p;
}

const celda = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\n/g, '<br>') || '—';

/** La secuencia como tabla en Markdown. */
export function tabla(sec) {
  const filas = sec.historias.map((h, i) => `| ${i + 1} | ${celda(h.papel)} | ${celda(h.se_ve)} | ${celda(h.texto)} | ${celda(Array.isArray(h.sticker) ? h.sticker.join(', ') : h.sticker)} | ${celda(h.voz)} |`);
  return [`# Historias · ${sec.tema || 'secuencia'}`, '', `Arco: ${norm(sec.arco)} · ${sec.historias.length} historias`, '',
    '| # | Papel | Qué se ve | Texto en pantalla | Sticker | Qué se dice |', '|---|---|---|---|---|---|', ...filas, ''].join('\n');
}

function main(argv) {
  const args = { archivo: null, md: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--md') args.md = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.archivo) salirUso('falta --archivo <secuencia.json>');
  let sec;
  try { sec = JSON.parse(fs.readFileSync(args.archivo, 'utf8')); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  const problemas = revisar(sec);
  if (!problemas.length && args.md) fs.writeFileSync(args.md, tabla(sec));
  const r = { ok: !problemas.length, historias: sec?.historias?.length ?? 0, problemas, md: !problemas.length && args.md ? path.resolve(args.md) : null };
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else if (problemas.length) { process.stdout.write('La secuencia no pasa:\n'); for (const x of problemas) process.stdout.write(`- ${x}\n`); }
  else process.stdout.write(`La secuencia pasa (${r.historias} historias).${r.md ? ` Tabla en ${r.md}` : ''}\n`);
  process.exit(problemas.length ? 1 : 0);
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
