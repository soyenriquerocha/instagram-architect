#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// preclasificar.mjs: lee los comentarios de una publicación propia (CSV o líneas «@usuario: texto») y hace solo lo
// que es seguro hacer por código: separa quien pidió la palabra clave, el ruido y los aplausos, marca candidatos a
// duda y deja el resto sin clasificar para que lo lea el modelo. Con --etiquetas recuenta todo.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinAcentos, palabras } from './_texto.mjs';

const AYUDA = `preclasificar.mjs: ordena comentarios en montones y los cuenta.

Uso:
  node preclasificar.mjs --archivo entrada.csv [--palabra CLAVE] [--etiquetas etiquetas.json] [--json]

Entrada:
  - CSV con columnas «usuario» y «texto» (opcionales «fecha» e «id»); acepta comillas y comas dentro del texto. Si
    una coma va sin comillas, la última columna se queda con el resto de la fila (pon «texto» al final).
  - O líneas «@usuario: texto», una por comentario.

Montones, en orden de atención:
  palabra-clave · interesado · duda · critica · aporte · aplauso · ruido   (y «sin_clasificar» mientras falte leerlos)

Por código solo se decide: palabra-clave (comentarios de hasta 6 palabras; uno más largo que la menciona
queda sin clasificar con sugerencia «palabra-clave»), ruido (enlaces, plantillas repetidas) y aplauso (solo emojis
positivos o agradecimientos de una lista cerrada). Lo demás queda sin clasificar, con una sugerencia cuando hay señal clara:
«interesado» (precio, info, costo, quiero, me interesa…), «critica» (asco, estafa, 👎…) o «duda» (trae «?»).

Opciones:
  --palabra CLAVE          La palabra que se pidió comentar (por ejemplo GUIA).
  --etiquetas <json>       {"<id>": "<montón>"} con la clasificación del modelo; recuenta todo con eso.
  --json                   Imprime el resultado como JSON.
  --help                   Muestra esta ayuda.

Salida: 0 = listo · 1 = el archivo no trae columnas que reconozca · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

const MONTONES = ['palabra-clave', 'interesado', 'duda', 'critica', 'aporte', 'aplauso', 'ruido'];
// El mismo texto de 3 usuarios distintos o más es plantilla o bot: dos personas pueden coincidir en una frase corta;
// tres ya no.
const REPETIDO_MIN = 3;
// Corto = 4 palabras o menos. Solo sirve para dos cosas: la repetición entre cuentas no delata plantilla en algo tan
// corto (tres «gracias» no son un bot), y lo corto sin pregunta ni señal clara se deja sin clasificar para leerlo.
const CORTO_MAX_PALABRAS = 4;
// La palabra clave se decide por código solo en comentarios de hasta 6 palabras («GUIA porfa», «quiero la GUIA,
// gracias»). Uno más largo que solo la menciona («la guia de ayer no me sirvió para nada…») puede ser una crítica o una
// duda: queda sin clasificar con la sugerencia «palabra-clave» para que alguien lo lea antes de mandar el privado.
const CLAVE_MAX_PALABRAS = 6;
// Aplauso por código SOLO con una lista cerrada: agradecimientos y elogios que no piden nada, y emojis positivos.
// Cualquier palabra fuera de la lista (aunque el comentario sea corto) lo manda a leer: «precio» o «qué asco» también
// son cortos y no son aplausos.
const APLAUSO_PALABRAS = new Set(['gracias', 'mil', 'muchas', 'muchisimas', 'que', 'bueno', 'buenisimo', 'buenisima',
  'excelente', 'genial', 'me', 'encanta', 'encanto', 'encantan', 'lindo', 'linda', 'hermoso', 'hermosa', 'precioso',
  'preciosa', 'bello', 'bella', 'wow', 'guau', 'bravo', 'felicidades', 'felicitaciones', 'amo', 'lo', 'la', 'los',
  'top', 'crack', 'idola', 'idolo', 'maestra', 'maestro', 'gran', 'trabajo', 'contenido', 'info', 'super', 'muy',
  'bien', 'tal', 'cual', 'asi', 'es', 'totalmente', 'cierto', 'verdad', 'amen', 'sii', 'si', 'ole', 'uff', 'uf']);
// «info» está en la lista solo como parte de «gracias por la info»: sola es señal de compra (ver abajo).
const APLAUSO_SOLO_NO = new Set(['info', 'si', 'sii', 'lo', 'la', 'los', 'me', 'que', 'muy', 'es', 'tal', 'cual', 'asi', 'mil', 'gran']);
// Emojis positivos de aplauso: corazones, fuego, manos, caras felices, estrellas y brillos.
const EMOJI_POSITIVO = /[\u{2764}\u{2763}\u{1F493}-\u{1F49F}\u{1F9E1}\u{1F90D}\u{1F90E}\u{1F499}-\u{1F49C}\u{1F5A4}\u{1F525}\u{1F44F}\u{1F64C}\u{1F44D}\u{1F4AA}\u{1F600}-\u{1F60D}\u{1F617}-\u{1F61D}\u{1F970}\u{1F929}\u{1F973}\u{2728}\u{2B50}\u{1F31F}\u{1F389}\u{1F38A}\u{1F4AF}\u{1F64F}\u{263A}]/u;
// Señal de compra: precio, información, costo, ganas de comprarlo o interés explícito. Va a candidato «interesado»
// (lo primero que se contesta, después de la palabra clave), tenga o no signo de pregunta.
const SENAL_COMPRA = /\b(precio|precios|costo|costos|cuesta|cuestan|cuanto|cuantos|info|informes|informacion|quiero|quisiera|interesa|interesada|interesado|cotiza|cotizacion|disponible|disponibles|envios?|envias|mandan|vendes|venden|comprar|compro|agendar|agenda|reservar|apartar)\b/;
// Señal de crítica o rechazo en algo corto: no se contesta con un «me gusta». Va a candidato «critica».
const SENAL_CRITICA = /\b(asco|estafa|estafador|fraude|mentira|mentiroso|robo|ratero|pesimo|horrible|malisimo|basura|feo|fea|no sirve|no funciona|no me gusto|caro)\b/;
const EMOJI_NEGATIVO = /[\u{1F44E}\u{1F92E}\u{1F922}\u{1F621}\u{1F620}\u{1F92C}\u{1F612}\u{1F644}\u{1F4A9}]/u;
// Una duda que aparece 3 veces o más es una idea de reel: ya la tiene más gente de la que la escribió.
const DUDA_REPETIDA_MIN = 3;
const URL = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|mx|net|org|co|io|shop|store|link|ly|me|app)\b/i;

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`preclasificar.mjs: ${msg}\nPrueba: node preclasificar.mjs --help\n`);
  process.exit(2);
}

/** Parte un CSV respetando comillas dobles (con "" como comilla escapada) y saltos de línea dentro del texto. */
export function leerCsv(texto) {
  const filas = [];
  let fila = [];
  let campo = '';
  let enComillas = false;
  const t = String(texto).replace(/^﻿/, '');
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (enComillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') enComillas = false;
      else campo += c;
    } else if (c === '"') enComillas = true;
    else if (c === ',') { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(campo); campo = '';
      if (fila.some((x) => x.trim())) filas.push(fila);
      fila = [];
    } else campo += c;
  }
  fila.push(campo);
  if (fila.some((x) => x.trim())) filas.push(fila);
  return filas;
}

/** Lee la entrada: devuelve [{id, usuario, texto, fecha}] o null si no reconoce el formato. En el formato pegado, una
 * línea sin «@usuario:» se suma al comentario anterior (un comentario de varias líneas); si va antes del primero, se
 * ignora. Lo que pasó queda en la propiedad «avisos» del arreglo. */
export function leerComentarios(texto) {
  const lineas = String(texto).split(/\r?\n/).filter((l) => l.trim());
  const conArroba = lineas.filter((l) => /^\s*@[\w.]+\s*:/.test(l)).length;
  // Formato pegado si al menos la mitad de las líneas traen «@usuario:» (las demás son continuaciones).
  if (lineas.length && conArroba && conArroba * 2 >= lineas.length) {
    const out = [];
    const avisos = [];
    for (const l of lineas) {
      const m = l.match(/^\s*(@[\w.]+)\s*:\s*(.*)$/);
      if (m) out.push({ id: `c${out.length + 1}`, usuario: m[1], texto: m[2].trim(), fecha: null });
      else if (out.length) { out[out.length - 1].texto += ' ' + l.trim(); avisos.push(`Sumé «${l.trim().slice(0, 40)}» al comentario de ${out[out.length - 1].usuario} (no traía «@usuario:»).`); }
      else avisos.push(`Ignoré «${l.trim().slice(0, 40)}»: va antes del primer «@usuario:».`);
    }
    Object.defineProperty(out, 'avisos', { value: avisos, enumerable: false });
    return out;
  }
  const filas = leerCsv(texto);
  if (!filas.length) return null;
  const cab = filas[0].map((x) => sinAcentos(x).trim());
  const iU = cab.findIndex((x) => ['usuario', 'username', 'user', 'cuenta', 'autor'].includes(x));
  const iT = cab.findIndex((x) => ['texto', 'text', 'comentario', 'comment', 'mensaje'].includes(x));
  if (iU < 0 || iT < 0) return null;
  const iF = cab.findIndex((x) => ['fecha', 'date', 'timestamp'].includes(x));
  const iI = cab.findIndex((x) => x === 'id');
  const avisos = [];
  const out = filas.slice(1).map((filaCruda, k) => {
    // Una coma sin comillas dentro del texto parte la fila en más campos que el encabezado. La última columna se
    // queda con todo lo que sobra (así «sin comillas, con coma» no se corta en «sin comillas»).
    let f = filaCruda;
    if (f.length > cab.length) {
      f = [...f.slice(0, cab.length - 1), f.slice(cab.length - 1).join(',')];
      if (iT !== cab.length - 1) avisos.push(`La fila ${k + 1} trae más campos que el encabezado y «texto» no es la última columna: revisa que el texto vaya entre comillas.`);
    }
    return f;
  }).map((f, k) => ({
    id: iI >= 0 && f[iI]?.trim() ? f[iI].trim() : `c${k + 1}`,
    usuario: (f[iU] || '').trim(),
    texto: (f[iT] || '').trim(),
    fecha: iF >= 0 ? (f[iF] || '').trim() || null : null,
  }));
  Object.defineProperty(out, 'avisos', { value: avisos, enumerable: false });
  return out;
}

/** Aplauso seguro: solo emojis positivos, o solo palabras de la lista cerrada (con o sin emojis positivos). */
export function esAplauso(texto, ps = palabras(texto)) {
  const resto = String(texto).replace(/[\p{L}\p{N}\s.,;:!¡'"«»-]/gu, '').replace(/[\u{FE0F}\u{200D}\u{1F3FB}-\u{1F3FF}]/gu, '');
  // Lo que no es letra ni puntuación tiene que ser emoji positivo, uno por uno.
  for (const ch of resto) if (!EMOJI_POSITIVO.test(ch)) return false;
  if (!ps.length) return resto.length > 0;
  const ws = ps.map((w) => sinAcentos(w).replace(/(.)\1{2,}/g, '$1'));
  if (ws.length === 1 && APLAUSO_SOLO_NO.has(ws[0])) return false;
  return ws.every((w) => APLAUSO_PALABRAS.has(w) || w === 'por');
}

const normalizar = (s) => sinAcentos(s).replace(/[^\p{L}\p{N}\s]/gu, ' ').replace(/\s+/g, ' ').trim();

/** Clasifica lo que es seguro por código. */
export function preclasificar(comentarios, { palabra = null } = {}) {
  // Duplicados unidos: mismo usuario y mismo texto normalizado cuentan una vez.
  const unidos = [];
  const vistos = new Map();
  for (const c of comentarios) {
    const k = `${c.usuario.toLowerCase()}|${normalizar(c.texto)}`;
    if (vistos.has(k)) { vistos.get(k).veces++; continue; }
    const x = { ...c, veces: 1 };
    vistos.set(k, x);
    unidos.push(x);
  }
  // Textos que repiten usuarios distintos (plantilla o bot).
  const porTexto = new Map();
  for (const c of unidos) {
    const k = normalizar(c.texto);
    if (!k) continue;
    if (!porTexto.has(k)) porTexto.set(k, new Set());
    porTexto.get(k).add(c.usuario.toLowerCase());
  }
  const clave = palabra ? sinAcentos(palabra).toUpperCase() : null;
  for (const c of unidos) {
    const n = normalizar(c.texto);
    const ps = palabras(c.texto);
    const conPregunta = /[?¿]/.test(c.texto);
    const corto = ps.length <= CORTO_MAX_PALABRAS;
    const sinLetras = !ps.length;
    if (clave && sinAcentos(c.texto).toUpperCase().split(/[^\p{L}\p{N}ñÑ]+/u).includes(clave)) {
      if (ps.length <= CLAVE_MAX_PALABRAS) c.monton = 'palabra-clave';
      else { c.monton = null; c.sugerencia = 'palabra-clave'; }
      continue;
    }
    // La repetición solo delata plantilla en textos con contenido: tres «gracias» o tres emojis iguales no son bots.
    if (URL.test(c.texto) || (!corto && porTexto.get(n).size >= REPETIDO_MIN)) { c.monton = 'ruido'; continue; }
    c.monton = null;
    // El aplauso va antes de la señal de compra solo porque su lista es cerrada: «gracias por la info» es aplauso,
    // pero «info» sola no lo es (y cae en interesado).
    if (!conPregunta && esAplauso(c.texto, ps)) { c.monton = 'aplauso'; continue; }
    if (SENAL_COMPRA.test(n)) { c.sugerencia = 'interesado'; continue; }
    if (SENAL_CRITICA.test(n) || EMOJI_NEGATIVO.test(c.texto)) { c.sugerencia = 'critica'; continue; }
    if (conPregunta) c.sugerencia = 'duda';
    // Lo demás (corto o largo) queda sin clasificar: lo lee el modelo.
  }
  return unidos;
}

/** Aplica las etiquetas del modelo y arma el resumen con conteos. */
export function resumir(unidos, etiquetas = {}) {
  const problemas = [];
  for (const [id, m] of Object.entries(etiquetas)) {
    const c = unidos.find((x) => x.id === id);
    if (!c) { problemas.push(`La etiqueta de «${id}» no corresponde a ningún comentario.`); continue; }
    if (!MONTONES.includes(m)) { problemas.push(`«${m}» no es un montón (${MONTONES.join(', ')}).`); continue; }
    c.monton = m;
  }
  const conteos = Object.fromEntries([...MONTONES, 'sin_clasificar'].map((m) => [m, 0]));
  const montones = Object.fromEntries(MONTONES.map((m) => [m, []]));
  const sin = [];
  for (const c of unidos) {
    const item = { id: c.id, usuario: c.usuario, texto: c.texto, veces: c.veces, ...(c.sugerencia ? { sugerencia: c.sugerencia } : {}) };
    if (c.monton) { conteos[c.monton]++; montones[c.monton].push(item); } else { conteos.sin_clasificar++; sin.push(item); }
  }
  const preguntas = new Map();
  for (const c of unidos) {
    if (!(c.monton === 'duda' || (!c.monton && c.sugerencia === 'duda'))) continue;
    const k = normalizar(c.texto);
    if (!preguntas.has(k)) preguntas.set(k, { pregunta: c.texto, veces: 0, usuarios: [] });
    const p = preguntas.get(k);
    p.veces++;
    p.usuarios.push(c.usuario);
  }
  const dudasRepetidas = [...preguntas.values()].filter((p) => p.veces >= DUDA_REPETIDA_MIN);
  const duplicados = unidos.filter((c) => c.veces > 1).map((c) => ({ id: c.id, usuario: c.usuario, veces: c.veces }));
  return { total: unidos.length, conteos, montones, sin_clasificar: sin, duplicados_unidos: duplicados, dudas_repetidas: dudasRepetidas, problemas };
}

function main(argv) {
  const args = { archivo: null, palabra: null, etiquetas: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--palabra') args.palabra = valor().trim();
    else if (a === '--etiquetas') args.etiquetas = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.archivo) salirUso('falta --archivo <entrada.csv>');
  let texto;
  try { texto = fs.readFileSync(args.archivo, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  let etiquetas = {};
  if (args.etiquetas) {
    try { etiquetas = JSON.parse(fs.readFileSync(args.etiquetas, 'utf8')); } catch (e) { salirUso(`no pude leer ${args.etiquetas}: ${e.message}`); }
  }
  const comentarios = leerComentarios(texto);
  if (!comentarios) {
    const msg = 'No reconozco el archivo: necesito un CSV con columnas «usuario» y «texto», o líneas «@usuario: texto».';
    if (args.json) process.stdout.write(JSON.stringify({ ok: false, problemas: [msg] }, null, 2) + '\n');
    else process.stdout.write(msg + '\n');
    process.exit(1);
  }
  const r = resumir(preclasificar(comentarios, { palabra: args.palabra }), etiquetas);
  r.ok = true;
  r.problemas.unshift(...(comentarios.avisos || []));
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    process.stdout.write(`${r.total} comentarios (${comentarios.length - r.total} duplicados unidos).\n`);
    for (const [m, n] of Object.entries(r.conteos)) process.stdout.write(`  ${m.padEnd(15)} ${n}\n`);
    for (const d of r.dudas_repetidas) process.stdout.write(`Duda repetida ${d.veces} veces: «${d.pregunta}» (idea de reel, patrón pregunta-de-cliente)\n`);
    for (const p of r.problemas) process.stdout.write(`Aviso: ${p}\n`);
  }
  process.exit(0);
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
