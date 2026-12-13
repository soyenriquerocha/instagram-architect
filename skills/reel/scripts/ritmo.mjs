#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// ritmo.mjs: convierte un guion de reel en una tabla de tiempos contando sílabas (con los números leídos en voz
// alta) y pausas, y avisa lo que no cabe: gancho largo, duración fuera del objetivo, dos pedidos, tomas largas.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinAcentos, palabras, frases, silabasDe, marcadoresConcretos, pedidos } from './_texto.mjs';

const AYUDA = `ritmo.mjs: guion de reel → tabla de tiempos por sílabas.

Uso:
  node ritmo.mjs --guion guion.md [--objetivo 30] [--sps 5.2] [--memoria ganchos.json] [--json]

Formato del guion (una toma por línea):
  - Las líneas que empiezan con # son notas y no cuentan.
  - Las que empiezan con > son texto en pantalla de la toma anterior y no cuentan como voz.
  - Etiquetas opcionales al inicio: GANCHO:, PORQUE:, DESARROLLO:, REMATE:, PEDIDO:, ECO:, CIERRE:.
    Da igual la mayúscula y el formato (**Gancho:**, ## GANCHO:). Si una línea parece etiqueta pero no es
    ninguna de esas (p. ej. «INTRO:»), se cuenta como voz y sale el aviso etiqueta-desconocida.
    Sin etiquetas, la primera toma es el gancho y la última el cierre.

Opciones:
  --objetivo <s>   Duración buscada en segundos (de 12 a 60; por defecto 30).
  --sps <n>        Sílabas por segundo de quien habla (por defecto 5.2, o el de la memoria).
  --memoria <json> memoria/ganchos.json del agente: usa su «silabas_por_segundo» si lo tiene.
  --json           Imprime el resultado como JSON.
  --help           Muestra esta ayuda.

Alertas de nivel «falla»: gancho-largo, fuera-de-duracion, dos-pedidos.
Alertas de nivel «aviso»: toma-larga, frase-interminable, sin-dato, sin-eco, etiqueta-desconocida.

Salida: 0 = sin fallas · 1 = alguna falla · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Ritmo de habla frente a cámara en español: entre pausado (4,5) y rápido (6). Se cambia con --sps o con el
// «silabas_por_segundo» de la memoria, que es el ritmo medido de la persona.
const SILABAS_POR_SEGUNDO = 5.2;
// Ritmos que aceptamos de la memoria o de --sps: fuera de esto casi seguro es un error de captura.
const SPS_MIN = 3.5;
const SPS_MAX = 7;
// Respiraciones. Sin ellas el total sale corto: nadie dice 30 segundos de texto sin tomar aire.
const PAUSA_COMA_S = 0.12;   // una coma es un respiro mínimo
const PAUSA_FRASE_S = 0.3;   // un punto dentro de la misma toma
const PAUSA_TOMA_S = 0.2;    // el corte entre una toma y la siguiente
// El gancho tiene que caber en 3,5 s (unas 18 sílabas): una idea completa con su dato en una sola respiración.
const GANCHO_MAX_S = 3.5;
// Más de 5 s sin un cambio visual y la atención se cae: esa toma se parte en dos.
const TOMA_MAX_S = 5;
// Lo que se dice sin tomar aire. Una frase más larga se atropella o se corta en el lugar equivocado.
const FRASE_MAX_SILABAS = 38;
// Dos tomas seguidas del desarrollo sin ningún dato concreto: ahí el reel empieza a sonar a opinión en el aire.
const TOMAS_SIN_CONCRETO = 2;
// El total puede desviarse 8 % del objetivo (en 30 s son ±2,4 s, menos que una toma).
const TOLERANCIA = 0.08;
// Promedio de sílabas por palabra en español hablado: para traducir «sobran 26 sílabas» en «quita unas 12 palabras».
const SILABAS_POR_PALABRA = 2.1;
// Rango de trabajo: menos de 12 s no deja contar nada; más de 60 s ya no es un reel corto y pide otra estructura.
const OBJETIVO_MIN = 12;
const OBJETIVO_MAX = 60;
const OBJETIVO_POR_DEFECTO = 30;

// Etiquetas que se aceptan al inicio de una toma, en cualquier mezcla de mayúsculas y con o sin formato Markdown
// (**GANCHO:**, __Gancho__:, ## Gancho:). Se comparan sin tildes.
const ETIQUETAS = ['GANCHO', 'PORQUE', 'DESARROLLO', 'REMATE', 'PEDIDO', 'ECO', 'CIERRE'];
// Palabras vacías que no cuentan para saber si el cierre retoma algo del gancho.
const VACIAS = new Set(['para', 'pero', 'como', 'cuando', 'porque', 'esto', 'este', 'esta', 'estos', 'estas', 'todo',
  'todos', 'tiene', 'tienes', 'hace', 'haces', 'solo', 'cada', 'desde', 'hasta', 'sobre', 'entre', 'tambien', 'donde',
  'mucho', 'mucha', 'algo', 'nada', 'ellos', 'ellas', 'nuestro', 'nuestra', 'eres', 'estoy', 'estas', 'ahora']);

function salirUso(msg) {
  process.stderr.write(`ritmo.mjs: ${msg}\nPrueba: node ritmo.mjs --help\n`);
  process.exit(2);
}

const r2 = (x) => Math.round(x * 100) / 100;

// Quita el formato Markdown que suele envolver una etiqueta: negritas, cursivas y almohadillas de título.
const sinFormato = (l) => l.replace(/^#+\s*/, '').replace(/\*\*|__/g, '').replace(/^[*_]|[*_](?=\s*:)/g, '');
// Algo con pinta de etiqueta: una o dos palabras antes de «:», escritas en MAYÚSCULAS o envueltas en ** o __.
const PINTA_ETIQUETA = /^(?:\*\*|__)?([\p{L} ]{2,24}?)(?:\*\*|__)?\s*:(?:\*\*|__)?\s/u;

/** Lee el guion: devuelve las tomas con su etiqueta, su voz y su texto en pantalla. */
export function leerGuion(texto) {
  const tomas = [];
  for (const linea of String(texto).split(/\r?\n/)) {
    let l = linea.trim().replace(/^(?:[-*]\s+|\d+[.)]\s+)/, '');
    if (!l) continue;
    if (l.startsWith('>')) {
      if (tomas.length) tomas[tomas.length - 1].pantalla.push(l.replace(/^>\s*/, ''));
      continue;
    }
    const limpia = sinFormato(l);
    const m = limpia.match(/^([\p{L}]+)\s*:\s*(.*)$/u);
    const conocida = m && ETIQUETAS.includes(sinAcentos(m[1]).toUpperCase());
    // Una línea con # es nota, salvo que sea un título con etiqueta conocida («## Gancho: …»).
    if (l.startsWith('#') && !conocida) continue;
    let etiqueta = null;
    let voz = l;
    let rara = null;
    if (conocida) { etiqueta = sinAcentos(m[1]).toUpperCase(); voz = m[2]; }
    else {
      const p = l.match(PINTA_ETIQUETA);
      const nombre = p ? p[1].trim() : '';
      const envuelta = p && /^(\*\*|__)/.test(l);
      if (p && (envuelta || (nombre.length >= 3 && nombre === nombre.toUpperCase()))) rara = nombre;
    }
    if (!voz.trim()) continue;
    tomas.push({ etiqueta, voz: voz.trim(), pantalla: [], ...(rara ? { rara } : {}) });
  }
  if (tomas.length) {
    if (!tomas.some((t) => t.etiqueta === 'GANCHO')) tomas[0].etiqueta = tomas[0].etiqueta || 'GANCHO';
    const ultima = tomas[tomas.length - 1];
    if (!ultima.etiqueta) ultima.etiqueta = 'CIERRE';
    for (const t of tomas) if (!t.etiqueta) t.etiqueta = 'DESARROLLO';
  }
  return tomas;
}

const contenido = (s) => new Set(palabras(sinAcentos(s)).filter((w) => w.length >= 4 && !/^\d/.test(w) && !VACIAS.has(w)));

/** Calcula tiempos y alertas. */
export function medir(tomas, { objetivo = OBJETIVO_POR_DEFECTO, sps = SILABAS_POR_SEGUNDO } = {}) {
  let t = 0;
  const filas = tomas.map((toma, i) => {
    const sil = silabasDe(toma.voz);
    const comas = (toma.voz.match(/[,;]/g) || []).length;
    const nFrases = Math.max(1, frases(toma.voz).length);
    const dur = sil / sps + comas * PAUSA_COMA_S + (nFrases - 1) * PAUSA_FRASE_S;
    const inicio = t;
    t += dur + (i < tomas.length - 1 ? PAUSA_TOMA_S : 0);
    return { n: i + 1, etiqueta: toma.etiqueta, inicio: r2(inicio), fin: r2(inicio + dur), duracion: r2(dur), silabas: sil, texto: toma.voz, pantalla: toma.pantalla };
  });
  const total = r2(t);
  const alertas = [];
  const gancho = filas.find((f) => f.etiqueta === 'GANCHO') || filas[0];

  if (gancho && gancho.duracion > GANCHO_MAX_S) {
    alertas.push({ id: 'gancho-largo', nivel: 'falla', toma: gancho.n, mensaje: `El gancho dura ${gancho.duracion} s (${gancho.silabas} sílabas); debe caber en ${GANCHO_MAX_S} s, unas ${Math.floor(GANCHO_MAX_S * sps)} sílabas.` });
  }
  const desvio = total - objetivo;
  if (Math.abs(desvio) > objetivo * TOLERANCIA) {
    const sil = Math.round(Math.abs(desvio) * sps);
    const pal = Math.round(sil / SILABAS_POR_PALABRA);
    alertas.push({ id: 'fuera-de-duracion', nivel: 'falla', mensaje: desvio > 0
      ? `Dura ${total} s y el objetivo es ${objetivo} s: sobran unas ${sil} sílabas (quita unas ${pal} palabras).`
      : `Dura ${total} s y el objetivo es ${objetivo} s: faltan unas ${sil} sílabas (agrega unas ${pal} palabras o baja el objetivo).` });
  }
  const familias = new Set(filas.flatMap((f) => pedidos(f.texto).map((p) => p.familia)));
  if (familias.size > 1) {
    alertas.push({ id: 'dos-pedidos', nivel: 'falla', mensaje: `El guion pide ${familias.size} cosas distintas (${[...familias].join(', ')}). Deja un solo pedido.` });
  }
  tomas.forEach((toma, i) => {
    if (toma.rara) alertas.push({ id: 'etiqueta-desconocida', nivel: 'aviso', toma: i + 1, mensaje: `La toma ${i + 1} empieza con «${toma.rara}:», que no es una etiqueta conocida (${ETIQUETAS.join(', ')}); la conté como voz hablada. Si era una etiqueta, cámbiala por una de esas.` });
  });
  for (const f of filas) {
    if (f !== gancho && f.duracion > TOMA_MAX_S) alertas.push({ id: 'toma-larga', nivel: 'aviso', toma: f.n, mensaje: `La toma ${f.n} dura ${f.duracion} s: pártela en dos o cambia algo que se vea a la mitad.` });
    for (const fr of frases(f.texto)) {
      const s = silabasDe(fr);
      if (s > FRASE_MAX_SILABAS) alertas.push({ id: 'frase-interminable', nivel: 'aviso', toma: f.n, mensaje: `Una frase de la toma ${f.n} tiene ${s} sílabas; con más de ${FRASE_MAX_SILABAS} no se dice sin tomar aire.` });
    }
  }
  // sin-dato: solo en el desarrollo (entre el gancho y el cierre o pedido).
  let racha = 0;
  for (const f of filas) {
    if (!['DESARROLLO', 'PORQUE'].includes(f.etiqueta)) { racha = 0; continue; }
    racha = marcadoresConcretos(f.texto).length ? 0 : racha + 1;
    if (racha === TOMAS_SIN_CONCRETO) alertas.push({ id: 'sin-dato', nivel: 'aviso', toma: f.n, mensaje: `Las tomas ${f.n - 1} y ${f.n} no traen ningún dato concreto (cifra, nombre, cantidad).` });
  }
  if (filas.length > 1 && gancho) {
    const g = contenido(gancho.texto);
    const ultima = filas[filas.length - 1];
    const comparte = [...contenido(ultima.texto)].some((w) => g.has(w));
    if (!comparte) alertas.push({ id: 'sin-eco', nivel: 'aviso', toma: ultima.n, mensaje: 'La última toma no retoma ninguna palabra del gancho; si la repites, el reel enlaza con su inicio al volver a empezar.' });
  }
  return { objetivo, sps, total_s: total, tomas: filas, alertas, fallas: alertas.filter((a) => a.nivel === 'falla').length };
}

function main(argv) {
  const args = { guion: null, objetivo: OBJETIVO_POR_DEFECTO, sps: null, memoria: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--guion') args.guion = valor();
    else if (a === '--objetivo') args.objetivo = Number(valor().replace(',', '.'));
    else if (a === '--sps') args.sps = Number(valor().replace(',', '.'));
    else if (a === '--memoria') args.memoria = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.guion) salirUso('falta --guion <archivo>');
  if (!Number.isFinite(args.objetivo) || args.objetivo < OBJETIVO_MIN || args.objetivo > OBJETIVO_MAX) {
    salirUso(`--objetivo debe estar entre ${OBJETIVO_MIN} y ${OBJETIVO_MAX} segundos`);
  }
  const avisos = [];
  let sps = SILABAS_POR_SEGUNDO;
  if (args.memoria) {
    try {
      const m = JSON.parse(fs.readFileSync(args.memoria, 'utf8'));
      const v = Number(m.silabas_por_segundo);
      if (m.silabas_por_segundo != null && v >= SPS_MIN && v <= SPS_MAX) sps = v;
      else if (m.silabas_por_segundo != null) avisos.push(`silabas_por_segundo=${m.silabas_por_segundo} fuera de ${SPS_MIN}-${SPS_MAX}; uso ${SILABAS_POR_SEGUNDO}.`);
    } catch (e) { avisos.push(`No pude leer ${args.memoria} (${e.message}); uso ${SILABAS_POR_SEGUNDO} sílabas por segundo.`); }
  }
  if (args.sps != null) {
    if (!(args.sps >= SPS_MIN && args.sps <= SPS_MAX)) salirUso(`--sps debe estar entre ${SPS_MIN} y ${SPS_MAX}`);
    sps = args.sps;
  }
  let texto;
  try { texto = fs.readFileSync(args.guion, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.guion}: ${e.message}`); }
  const tomas = leerGuion(texto);
  if (!tomas.length) salirUso('el guion no trae ninguna toma con voz');
  const r = medir(tomas, { objetivo: args.objetivo, sps });
  r.avisos = avisos;

  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const a of avisos) process.stdout.write(`Aviso: ${a}\n`);
    process.stdout.write(`| Toma | Etiqueta | Tiempo | Sílabas | Texto |\n|---|---|---|---|---|\n`);
    for (const f of r.tomas) {
      process.stdout.write(`| ${f.n} | ${f.etiqueta} | ${f.inicio.toFixed(1)}–${f.fin.toFixed(1)} s | ${f.silabas} | ${f.texto.replace(/\|/g, '/')} |\n`);
    }
    process.stdout.write(`\nTotal: ${r.total_s} s (objetivo ${r.objetivo} s ±${Math.round(TOLERANCIA * 100)} %, ${sps} sílabas por segundo).\n`);
    if (!r.alertas.length) process.stdout.write('Sin alertas.\n');
    for (const a of r.alertas) process.stdout.write(`${a.nivel === 'falla' ? 'FALLA' : 'aviso'} · ${a.id} · ${a.mensaje}\n`);
  }
  process.exit(r.fallas ? 1 : 0);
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
