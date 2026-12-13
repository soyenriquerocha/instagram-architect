#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// puntuar-perfil.mjs: suma la rúbrica del perfil de Instagram (10 ítems, 100 puntos) a partir de la evaluación que
// hizo el modelo con evidencia, y opcionalmente revisa que la propuesta quepa en los largos de assets/limites.json.
// Solo librería estándar.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const RUBRICA = path.join(AQUI, '..', 'assets', 'rubrica.json');
const LIMITES = path.join(AQUI, '..', 'assets', 'limites.json');

// Ítems visibles mínimos para dar un total: con menos de 7 de 10, el total se rehace sobre tan pocos puntos que
// engaña (un perfil con 3 ítems buenos parecería «claro»).
export const VISIBLES_MIN = 7;
// La rúbrica debe sumar exactamente esto; si no, las franjas pierden sentido.
const TOTAL_RUBRICA = 100;
// Días que se confía en un límite verificado: Instagram cambia largos varias veces al año; medio año es lo más que
// conviene confiar sin volver a mirar.
export const CADUCA_DIAS = 180;
const NIVELES = new Set([0, 0.5, 1, 'no visible']);

const AYUDA = `puntuar-perfil.mjs: suma la rúbrica del perfil de Instagram

Uso:
  node puntuar-perfil.mjs --evaluacion <evaluacion.json> [--rubrica <json>] [--json]
  node puntuar-perfil.mjs --propuesta <propuesta.json> [--limites <json>] [--json]

--evaluacion  { "<id>": { "nivel": 0 | 0.5 | 1 | "no visible", "evidencia": "la bio dice: …" }, … } con los 10 ids.
--propuesta   { "nombre": ["…"], "bio": ["…"], "usuario": ["…"] }: revisa que cada opción quepa en su límite.
--rubrica     Otra rúbrica (por defecto, assets/rubrica.json). Debe sumar 100.
--limites     Otros límites (por defecto, assets/limites.json).
--json        Salida en JSON.

Calcula puntos = suma de puntos × nivel. Si hay ítems «no visible», el total se rehace sobre los puntos visibles y lo
dice. Pide al menos ${VISIBLES_MIN} ítems visibles. Devuelve total, franja y lo perdido de mayor a menor.

Salida: 0 = ok · 1 = no pasa (faltan ids, evidencia vacía, pocos visibles o una propuesta no cabe) · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function leerJson(ruta, que) {
  try {
    return JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch (e) {
    throw new Error(`no pude leer ${que} (${ruta}): ${e.message}`);
  }
}

/** Valida la rúbrica: ids únicos y suma 100. Lanza Error si no. */
export function validarRubrica(rub) {
  if (!rub || !Array.isArray(rub.items) || !rub.items.length) throw new Error('la rúbrica no trae «items»');
  const suma = rub.items.reduce((a, it) => a + Number(it.puntos || 0), 0);
  if (suma !== TOTAL_RUBRICA) throw new Error(`la rúbrica suma ${suma}, debe sumar ${TOTAL_RUBRICA}`);
  if (new Set(rub.items.map((i) => i.id)).size !== rub.items.length) throw new Error('la rúbrica repite ids');
  return rub;
}

const franjaDe = (rub, total) => [...rub.franjas].sort((a, b) => b.desde - a.desde).find((f) => total >= f.desde).nombre;

/** Suma la evaluación. Devuelve { ok, problemas, total, franja, perdidos, no_visibles, … }. */
export function puntuar(evaluacion, rub) {
  const problemas = [];
  const perdidos = [];
  const noVisibles = [];
  let puntos = 0;
  let visibles = 0;
  for (const it of rub.items) {
    const e = evaluacion?.[it.id];
    if (!e) { problemas.push(`falta el ítem «${it.id}»`); continue; }
    if (!NIVELES.has(e.nivel)) { problemas.push(`«${it.id}»: nivel inválido (${JSON.stringify(e.nivel)}); usa 0, 0.5, 1 o "no visible"`); continue; }
    if (e.nivel === 'no visible') { noVisibles.push(it.id); continue; }
    if (!String(e.evidencia ?? '').trim()) { problemas.push(`«${it.id}»: la evidencia está vacía`); continue; }
    visibles += it.puntos;
    puntos += it.puntos * e.nivel;
    if (e.nivel < 1) perdidos.push({ id: it.id, perdidos: it.puntos * (1 - e.nivel), nivel: e.nivel });
  }
  const extra = Object.keys(evaluacion || {}).filter((k) => !rub.items.some((i) => i.id === k));
  for (const k of extra) problemas.push(`ítem desconocido «${k}»`);
  const nVisibles = rub.items.length - noVisibles.length;
  if (!problemas.length && nVisibles < VISIBLES_MIN) {
    problemas.push(`solo ${nVisibles} ítems visibles; hacen falta ${VISIBLES_MIN} para que el total no engañe`);
  }
  if (problemas.length) return { ok: false, problemas };
  const total = Math.round(visibles ? (puntos / visibles) * TOTAL_RUBRICA : 0);
  perdidos.sort((a, b) => b.perdidos - a.perdidos);
  return {
    ok: true, problemas: [], total, franja: franjaDe(rub, total), puntos: Math.round(puntos * 10) / 10,
    puntos_visibles: visibles, perdidos, no_visibles: noVisibles,
    nota: noVisibles.length ? `El total se rehízo sobre ${visibles} puntos visibles (sin ${noVisibles.join(', ')}).` : null,
  };
}

const USUARIO_VALIDO = /^[a-z0-9._]+$/i;

/** Revisa que cada opción de la propuesta quepa en su límite. Devuelve { ok, avisos, fallas }. */
export function revisarPropuesta(prop, lim, hoy = new Date()) {
  const avisos = [];
  const fallas = [];
  const v = lim?.valores || {};
  if (!lim?.verificado) avisos.push('límite sin verificar: los largos no se revisaron contra una fuente oficial');
  else {
    const dias = (hoy - new Date(lim.verificado)) / 86_400_000;
    if (dias > CADUCA_DIAS) avisos.push(`límites verificados hace ${Math.round(dias)} días: vuelve a mirarlos`);
  }
  for (const [campo, clave] of [['nombre', 'nombre_max'], ['bio', 'bio_max'], ['usuario', 'usuario_max']]) {
    const opciones = [].concat(prop?.[campo] ?? []);
    for (const op of opciones) {
      const largo = [...String(op)].length; // cuenta caracteres visibles, no unidades UTF-16 (un emoji = 1)
      if (typeof v[clave] === 'number' && largo > v[clave]) fallas.push(`${campo}: «${op}» mide ${largo}; el máximo es ${v[clave]}`);
      else if (typeof v[clave] !== 'number' && opciones.length) avisos.push(`${campo}: «${String(op).slice(0, 30)}» mide ${largo} (sin límite verificado)`);
    }
  }
  // El formato del usuario no depende de ningún límite publicado: Instagram solo acepta letras sin tilde, números,
  // punto y guion bajo, sin espacios. Se revisa siempre, haya o no límites verificados. La arroba inicial se tolera.
  for (const op of [].concat(prop?.usuario ?? [])) {
    const u = String(op).trim().replace(/^@/, '');
    if (!USUARIO_VALIDO.test(u)) fallas.push(`usuario: «${op}» no es un usuario posible (solo letras sin tilde, números, punto y guion bajo, sin espacios)`);
    else if (/^\.|\.$|\.\./.test(u)) fallas.push(`usuario: «${op}» no puede empezar ni terminar con punto ni llevar dos puntos seguidos`);
  }
  return { ok: !fallas.length, avisos, fallas };
}

// realpath de los dos lados: si el script se corre por un enlace simbólico (/tmp en macOS, ~/.claude enlazado,
// Dropbox), argv[1] trae el enlace y import.meta.url la ruta real; sin esto el script no haría nada y saldría 0.
const esPrincipal = (() => {
  try {
    return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (esPrincipal) {
  const o = { json: false };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) salirUso(`a ${a} le falta el valor`);
      return v;
    };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') o.json = true;
    else if (a === '--evaluacion') o.evaluacion = valor();
    else if (a === '--rubrica') o.rubrica = valor();
    else if (a === '--propuesta') o.propuesta = valor();
    else if (a === '--limites') o.limites = valor();
    else salirUso(`no conozco la opción «${a}»`);
  }
  if (!o.evaluacion && !o.propuesta) salirUso('falta --evaluacion o --propuesta');
  const salida = {};
  let ok = true;
  try {
    if (o.evaluacion) {
      const rub = validarRubrica(leerJson(o.rubrica || RUBRICA, 'la rúbrica'));
      salida.puntaje = puntuar(leerJson(o.evaluacion, 'la evaluación'), rub);
      ok = ok && salida.puntaje.ok;
    }
    if (o.propuesta) {
      salida.propuesta = revisarPropuesta(leerJson(o.propuesta, 'la propuesta'), leerJson(o.limites || LIMITES, 'los límites'));
      ok = ok && salida.propuesta.ok;
    }
  } catch (e) {
    salirUso(e.message);
  }
  if (o.json) process.stdout.write(JSON.stringify(salida.propuesta && !salida.puntaje ? salida.propuesta : salida.puntaje && !salida.propuesta ? salida.puntaje : salida, null, 2) + '\n');
  else {
    const l = [];
    const p = salida.puntaje;
    if (p && !p.ok) l.push('No pasa:', ...p.problemas.map((x) => `  - ${x}`));
    if (p && p.ok) {
      l.push(`Perfil: ${p.total}/100 · ${p.franja}`);
      if (p.nota) l.push(p.nota);
      l.push('Lo que más puntos pierde (reescribe en este orden):');
      for (const x of p.perdidos) l.push(`  - ${x.id}: −${x.perdidos}`);
    }
    const r = salida.propuesta;
    if (r) {
      l.push(r.ok ? 'Propuesta: cabe en los límites conocidos.' : 'Propuesta: no cabe.');
      for (const f of r.fallas) l.push(`  - ${f}`);
      for (const av of r.avisos) l.push(`  · aviso: ${av}`);
    }
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(ok ? 0 : 1);
}
