#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-comentarios.mjs: revisa los comentarios propuestos para publicaciones de otras cuentas (tres opciones de
// jugadas distintas, cortos, sin vender, sin elogio vacío) y avisa si una cuenta ya se comentó hace poco según la
// bitácora. Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AYUDA = `revisar-comentarios.mjs: revisa comentarios para publicaciones ajenas.

Uso:
  node revisar-comentarios.mjs --archivo comentarios.json [--bitacora memoria/bitacora.md] [--hoy AAAA-MM-DD] [--json]

comentarios.json:
  { "publicaciones": [
      { "cuenta": "@colega", "afirma": "qué dice la publicación, en una línea",
        "opciones": [ { "jugada": "dato", "texto": "…" }, { "jugada": "caso", "texto": "…" }, { "jugada": "pregunta", "texto": "…" } ],
        "recomendada": 2, "porque": "…" } ] }

Jugadas: dato · caso · matiz · pregunta · puente · remate.

Opciones:
  --bitacora <md>  Bitácora del agente: avisa si a esa cuenta ya se le comentó hace menos de 5 días.
  --hoy <fecha>    Fecha de hoy para esa cuenta de días (por defecto, la de la computadora).
  --json           Imprime el resultado como JSON.
  --help           Muestra esta ayuda.

Salida: 0 = sin fallas (puede haber avisos) · 1 = alguna falla · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Seis jugadas propias: cada una suma algo distinto a la conversación del otro.
const JUGADAS = ['dato', 'caso', 'matiz', 'pregunta', 'puente', 'remate'];
// Tres opciones por publicación: con dos casi siempre son variaciones de lo mismo; con tres hay de dónde elegir.
const OPCIONES = 3;
// 35 palabras: lo que se lee completo sin tocar «más» en los comentarios; más largo parece un sermón en casa ajena.
const PALABRAS_MAX = 35;
// Una o dos frases: un comentario es una intervención, no un artículo.
const FRASES_MAX = 2;
// Hasta 8 publicaciones por ronda: más que eso y los comentarios empiezan a salir en serie, sin leer de verdad.
const PUBLICACIONES_MAX = 8;
// No repetir la misma cuenta en menos de 5 días: comentar a diario a la misma persona se siente como acoso o bot.
const REPETIR_DIAS = 5;
// Lo que queda después de quitar el elogio: con menos de 4 palabras, el comentario no dice nada propio.
const MINIMO_PROPIO = 4;

// Elogios genéricos (lista propia). Como apertura son aviso; como único contenido, falla.
const ELOGIOS = ['gran contenido', 'excelente post', 'excelente contenido', 'me encanto', 'me encanta', 'totalmente de acuerdo',
  'muy buen post', 'buenisimo', 'que buen contenido', 'super util', 'muy util', 'gracias por compartir', 'tal cual', 'amo esto', 'increible'];
// Señales de venta o de invitar a tu perfil (lista propia): en casa ajena no se vende.
const VENTA = /\b(mi perfil|pasa(te)? por mi|te invito a|sigueme|seguime|siguenos|mi curso|mi taller|mi tienda|mi servicio|link|enlace|dm|privado|inbox|precio|descuento|promo|te dejo mi|escribeme|agenda)\b/;

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`revisar-comentarios.mjs: ${msg}\nPrueba: node revisar-comentarios.mjs --help\n`);
  process.exit(2);
}

const sinAcentos = (s) => String(s ?? '').toLowerCase().replace(/ñ/g, '\u0000').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/\u0000/g, 'ñ');
const palabras = (s) => String(s ?? '').match(/[\p{L}\p{N}]+/gu) || [];
const frases = (s) => String(s ?? '').split(/[.?!…]+|\n+/).filter((f) => /[\p{L}\p{N}]/u.test(f));

/** Revisa un comentario. Devuelve sus problemas con nivel. */
export function revisarComentario(texto) {
  const out = [];
  const t = String(texto ?? '').trim();
  const n = sinAcentos(t);
  const ps = palabras(t);
  if (!ps.length) { out.push({ nivel: 'falla', id: 'vacio', detalle: 'Solo emojis o vacío: no aporta nada.' }); return out; }
  if (ps.length > PALABRAS_MAX) out.push({ nivel: 'falla', id: 'largo', detalle: `${ps.length} palabras (máximo ${PALABRAS_MAX}).` });
  if (frases(t).length > FRASES_MAX) out.push({ nivel: 'falla', id: 'frases', detalle: `${frases(t).length} frases (máximo ${FRASES_MAX}).` });
  const venta = n.match(VENTA);
  if (venta) out.push({ nivel: 'falla', id: 'vende', detalle: `Vende o invita a tu perfil («${venta[0]}»).` });
  let resto = n;
  for (const e of ELOGIOS) resto = resto.replace(new RegExp(`\\b${e}\\b`, 'g'), ' ');
  if (palabras(resto).length < MINIMO_PROPIO) out.push({ nivel: 'falla', id: 'elogio-vacio', detalle: 'Es solo un elogio: agrega un dato, un caso o una pregunta.' });
  else if (ELOGIOS.some((e) => n.replace(/^[^\p{L}]+/u, '').startsWith(e))) out.push({ nivel: 'aviso', id: 'abre-con-elogio', detalle: 'Abre con un elogio genérico; empieza por lo que aportas.' });
  return out;
}

/** Cuentas comentadas en la bitácora con su fecha más reciente. */
export function cuentasRecientes(bitacora) {
  const m = new Map();
  for (const l of String(bitacora ?? '').split('\n')) {
    const r = l.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*·\s*comentar\s*·(.*)$/);
    if (!r) continue;
    for (const c of r[2].match(/@[\w.]+/g) || []) {
      const k = c.toLowerCase().replace(/\.$/, '');
      if (!m.has(k) || m.get(k) < r[1]) m.set(k, r[1]);
    }
  }
  return m;
}

/** Revisa el archivo completo. */
export function revisar(datos, { recientes = new Map(), hoy = new Date() } = {}) {
  const problemas = [];
  const pubs = Array.isArray(datos?.publicaciones) ? datos.publicaciones : null;
  if (!pubs || !pubs.length) return { problemas: [{ nivel: 'falla', donde: 'archivo', detalle: 'Falta la lista «publicaciones».' }], fallas: 1, avisos: 0 };
  const add = (nivel, donde, detalle) => problemas.push({ nivel, donde, detalle });
  if (pubs.length > PUBLICACIONES_MAX) add('falla', 'archivo', `${pubs.length} publicaciones en una ronda (máximo ${PUBLICACIONES_MAX}).`);
  pubs.forEach((p, i) => {
    const donde = `${p.cuenta || `publicación ${i + 1}`}`;
    if (!/^@[\w.]+$/.test(String(p.cuenta ?? ''))) add('falla', donde, '«cuenta» debe ser un @usuario.');
    if (!String(p.afirma ?? '').trim()) add('aviso', donde, 'Falta «afirma»: escribe en una línea qué dice la publicación, para comprobar que la leíste.');
    const ops = Array.isArray(p.opciones) ? p.opciones : [];
    if (ops.length !== OPCIONES) add('falla', donde, `Trae ${ops.length} opciones; deben ser ${OPCIONES}.`);
    const jug = ops.map((o) => sinAcentos(o.jugada));
    jug.forEach((j, k) => { if (!JUGADAS.includes(j)) add('falla', donde, `Opción ${k + 1}: jugada «${ops[k].jugada}» no existe (${JUGADAS.join(', ')}).`); });
    if (new Set(jug).size !== jug.length) add('falla', donde, 'Dos opciones usan la misma jugada; deben ser distintas.');
    ops.forEach((o, k) => { for (const x of revisarComentario(o.texto)) add(x.nivel, `${donde} · opción ${k + 1}`, x.detalle); });
    const rec = Number(p.recomendada);
    if (!(rec >= 1 && rec <= ops.length)) add('falla', donde, '«recomendada» debe ser el número de una de las opciones.');
    if (!String(p.porque ?? '').trim()) add('aviso', donde, 'Falta «porque»: di en una línea por qué recomiendas esa opción.');
    const ultima = recientes.get(String(p.cuenta ?? '').toLowerCase());
    if (ultima) {
      const dias = Math.floor((hoy - new Date(ultima)) / 86400000);
      if (dias >= 0 && dias < REPETIR_DIAS) add('aviso', donde, `Ya le comentaste el ${ultima} (hace ${dias} día(s)); espera a que pasen ${REPETIR_DIAS}.`);
    }
  });
  return { problemas, fallas: problemas.filter((x) => x.nivel === 'falla').length, avisos: problemas.filter((x) => x.nivel === 'aviso').length };
}

function main(argv) {
  const args = { archivo: null, bitacora: null, hoy: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--bitacora') args.bitacora = valor();
    else if (a === '--hoy') args.hoy = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.archivo) salirUso('falta --archivo <comentarios.json>');
  let datos;
  try { datos = JSON.parse(fs.readFileSync(args.archivo, 'utf8')); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  // Solo AAAA-MM-DD y una fecha que exista: «12/12/2026» o «2026-02-30» Date los acepta o los corre, y la cuenta de
  // días saldría con la fecha equivocada sin avisar.
  if (args.hoy !== null) {
    const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(args.hoy);
    const f = m ? new Date(Date.UTC(+m[1], +m[2] - 1, +m[3])) : null;
    if (!f || f.getUTCFullYear() !== +m[1] || f.getUTCMonth() !== +m[2] - 1 || f.getUTCDate() !== +m[3]) {
      salirUso(`--hoy debe ser una fecha AAAA-MM-DD que exista (llegó «${args.hoy}»)`);
    }
  }
  const hoy = args.hoy ? new Date(args.hoy) : new Date();
  let recientes = new Map();
  if (args.bitacora && fs.existsSync(args.bitacora)) recientes = cuentasRecientes(fs.readFileSync(args.bitacora, 'utf8'));
  const r = revisar(datos, { recientes, hoy });
  r.veredicto = r.fallas ? 'corregir' : r.avisos ? 'revisar' : 'listo';
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const x of r.problemas) process.stdout.write(`${x.nivel === 'falla' ? 'FALLA' : 'aviso'} · ${x.donde} · ${x.detalle}\n`);
    process.stdout.write(`Veredicto: ${r.veredicto} (${r.fallas} falla(s), ${r.avisos} aviso(s)).\n`);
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
