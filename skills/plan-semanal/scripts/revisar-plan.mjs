#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-plan.mjs: revisa el plan.json de la semana: que quepa en la capacidad real de la persona (piezas y minutos),
// que la mezcla de intenciones tenga variedad y que cada casilla sea un ángulo y no un tema. Solo librería estándar.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Los 18 patrones de gancho del plugin (mismos ids que reel/assets/patrones.json) más «otro».
export const PATRONES = [
  'cifra-al-frente', 'antes-despues', 'cuenta-corta',
  'error-propio', 'error-ajeno', 'por-poco',
  'contra-consejo', 'mito', 'postura',
  'en-medio', 'dialogo', 'objeto',
  'pregunta-directa', 'pregunta-de-cliente', 'adivina',
  'atajo', 'plantilla', 'advertencia',
];
export const INTENCIONES = ['ensena', 'demuestra', 'opina', 'cuenta', 'ofrece'];
export const DIAS = ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'];
// Minutos por defecto si la pieza no los trae: guion, grabar o diseñar, editar y subir. Son estimados de partida;
// evolucionar los cambia por los tiempos reales de la persona.
export const MINUTOS = { reel: 90, carrusel: 75, foto: 30 };
// Minutos por cada día con historias: pensar, grabar 3 o 4 y subirlas.
export const MINUTOS_HISTORIAS = 20;
// Colchón: el plan solo puede llenar el 85 % de las horas. Siempre algo sale más lento; sin colchón el plan se rompe
// el miércoles.
export const COLCHON = 0.15;
// Vender en más de un cuarto de las piezas cansa a quien te sigue.
export const OFRECE_MAX = 0.25;
// Con menos de 6 palabras, «ángulo» es un tema («tips de precios»), no una idea concreta que se pueda grabar.
export const ANGULO_MIN = 6;
// Desde cuántas piezas se vigila que una intención no se coma la semana (con 3 o menos, la mitad es una sola pieza).
const PIEZAS_PARA_MEZCLA = 4;
// Desde cuántas piezas se pide al menos una que demuestre (la prueba es lo que más cuesta y lo que más se olvida).
const PIEZAS_PARA_DEMUESTRA = 3;

const AYUDA = `revisar-plan.mjs: revisa el plan de contenido de la semana

Uso:
  node revisar-plan.mjs --plan <plan.json> [--anterior <plan.json>] [--json]

plan.json:
  { "semana": "AAAA-MM-DD", "capacidad": { "piezas": 3, "minutos": 240 }, "pilares": ["…"],
    "piezas": [ { "dia": "lun", "formato": "reel", "pilar": "…", "intencion": "demuestra",
                  "angulo": "…", "patron": "error-propio", "minutos": 90, "pedido": "comentar" } ],
    "historias": ["lun", "mie"], "horarios": "[FALTA: …]" }

Fallas (salida 1): más piezas que la capacidad · minutos (piezas + ${MINUTOS_HISTORIAS} por día de historias) por
encima del ${Math.round((1 - COLCHON) * 100)} % de la capacidad · dos piezas seguidas con la misma intención · ángulo de menos de
${ANGULO_MIN} palabras · día, formato, intención o patrón desconocidos · minutos o capacidad en cero, negativos o
no numéricos · día de historias desconocido o repetido · pilar de una pieza que no está en «pilares».
Avisos: una intención en más de la mitad de la semana · «ofrece» en más de 1 de cada 4 piezas (o en ninguna de dos
semanas, con --anterior) · sin «demuestra» con 3 piezas o más · un pilar ausente dos semanas (con --anterior) ·
patrón repetido · pieza sin pedido.
Minutos por defecto si la pieza no los trae: reel ${MINUTOS.reel}, carrusel ${MINUTOS.carrusel}, foto ${MINUTOS.foto}.

Salida: 0 = sin fallas (puede haber avisos) · 1 = con fallas · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

const contarPalabras = (s) => (String(s ?? '').match(/[\p{L}\p{N}]+/gu) || []).length;
const ordenDia = (d) => DIAS.indexOf(d);

/** Revisa un plan. Devuelve { ok, fallas, avisos, minutos, capacidad }. */
export function revisar(plan, anterior = null) {
  const fallas = [];
  const avisos = [];
  const piezas = Array.isArray(plan?.piezas) ? plan.piezas : [];
  const cap = plan?.capacidad || {};
  if (!Number.isFinite(cap.piezas) || !Number.isFinite(cap.minutos)) {
    fallas.push('falta «capacidad» con «piezas» y «minutos» (números)');
  } else if (cap.piezas <= 0 || cap.minutos <= 0) {
    fallas.push('«capacidad» necesita «piezas» y «minutos» mayores que cero');
  }
  const pilares = Array.isArray(plan?.pilares) ? plan.pilares : null;
  if (!piezas.length) fallas.push('el plan no trae piezas');

  piezas.forEach((p, i) => {
    const q = `pieza ${i + 1} (${p.dia ?? '¿día?'})`;
    if (!DIAS.includes(p.dia)) fallas.push(`${q}: día «${p.dia}» no válido; usa ${DIAS.join(', ')}`);
    if (!(p.formato in MINUTOS)) fallas.push(`${q}: formato «${p.formato}» desconocido; usa ${Object.keys(MINUTOS).join(', ')}`);
    if (!INTENCIONES.includes(p.intencion)) fallas.push(`${q}: intención «${p.intencion}» no válida; usa ${INTENCIONES.join(', ')}`);
    if (!PATRONES.includes(p.patron) && p.patron !== 'otro') fallas.push(`${q}: patrón «${p.patron}» no existe; usa uno de los 18 ids u «otro»`);
    const n = contarPalabras(p.angulo);
    if (n < ANGULO_MIN) fallas.push(`${q}: el ángulo «${p.angulo ?? ''}» tiene ${n} palabras; con menos de ${ANGULO_MIN} es un tema, no un ángulo`);
    if (!String(p.pedido ?? '').trim()) avisos.push(`${q}: no tiene pedido (qué le pides a quien la ve)`);
    // Minutos negativos, cero o texto restarían horas y harían caber cualquier semana.
    if (p.minutos !== undefined && p.minutos !== null && !(Number.isFinite(p.minutos) && p.minutos > 0)) {
      fallas.push(`${q}: «minutos» tiene que ser un número mayor que cero (trae «${p.minutos}»)`);
    }
    if (pilares && !pilares.includes(p.pilar)) fallas.push(`${q}: el pilar «${p.pilar ?? ''}» no está en «pilares» (${pilares.join(', ')})`);
  });
  if (plan?.historias !== undefined) {
    if (!Array.isArray(plan.historias)) fallas.push('«historias» tiene que ser una lista de días');
    else {
      const vistosH = new Set();
      for (const dia of plan.historias) {
        if (!DIAS.includes(dia)) fallas.push(`historias: día «${dia}» no válido; usa ${DIAS.join(', ')}`);
        else if (vistosH.has(dia)) fallas.push(`historias: el día «${dia}» está repetido`);
        vistosH.add(dia);
      }
    }
  }

  // Capacidad: piezas y minutos.
  if (Number.isFinite(cap.piezas) && piezas.length > cap.piezas) {
    fallas.push(`${piezas.length} piezas con capacidad de ${cap.piezas}: mejor ${cap.piezas} cumplidas que ${piezas.length} prometidas`);
  }
  const diasHistorias = Array.isArray(plan?.historias) ? new Set(plan.historias.filter((d) => DIAS.includes(d))).size : 0;
  const minutos = piezas.reduce((a, p) => a + (Number.isFinite(p.minutos) && p.minutos > 0 ? p.minutos : MINUTOS[p.formato] ?? 0), 0) +
    diasHistorias * MINUTOS_HISTORIAS;
  const tope = Number.isFinite(cap.minutos) ? Math.floor(cap.minutos * (1 - COLCHON)) : null;
  if (tope !== null && minutos > tope) {
    fallas.push(`${minutos} minutos de trabajo con ${cap.minutos} disponibles: con el colchón del ${COLCHON * 100} % caben ${tope}`);
  }

  // Mezcla de intenciones (en orden de la semana).
  const ordenadas = [...piezas].sort((a, b) => ordenDia(a.dia) - ordenDia(b.dia));
  for (let i = 1; i < ordenadas.length; i++) {
    if (ordenadas[i].intencion && ordenadas[i].intencion === ordenadas[i - 1].intencion) {
      fallas.push(`dos piezas seguidas con la intención «${ordenadas[i].intencion}» (${ordenadas[i - 1].dia} y ${ordenadas[i].dia})`);
    }
  }
  const cuenta = {};
  for (const p of piezas) cuenta[p.intencion] = (cuenta[p.intencion] || 0) + 1;
  if (piezas.length >= PIEZAS_PARA_MEZCLA) {
    for (const [k, v] of Object.entries(cuenta)) if (v > piezas.length / 2) avisos.push(`«${k}» ocupa ${v} de ${piezas.length} piezas: más de la mitad de la semana`);
  }
  const ofrece = cuenta.ofrece || 0;
  if (piezas.length && ofrece / piezas.length > OFRECE_MAX) avisos.push(`«ofrece» en ${ofrece} de ${piezas.length} piezas: vender en más de 1 de cada 4 cansa`);
  if (anterior && !ofrece && !(anterior.piezas || []).some((p) => p.intencion === 'ofrece')) {
    avisos.push('dos semanas sin ninguna pieza que «ofrece»: si nunca pides, nadie compra');
  }
  if (piezas.length >= PIEZAS_PARA_DEMUESTRA && !cuenta.demuestra) avisos.push('no hay ninguna pieza que «demuestra» (un caso, un antes y después, una prueba)');

  // Pilares entre esta semana y la anterior.
  if (anterior && Array.isArray(plan?.pilares)) {
    const usados = new Set([...piezas, ...(anterior.piezas || [])].map((p) => p.pilar));
    for (const pilar of plan.pilares) if (!usados.has(pilar)) avisos.push(`el pilar «${pilar}» no aparece ni esta semana ni la anterior`);
  }

  // Patrones repetidos.
  const vistos = {};
  for (const p of piezas) if (p.patron && p.patron !== 'otro') vistos[p.patron] = (vistos[p.patron] || 0) + 1;
  for (const [k, v] of Object.entries(vistos)) if (v > 1) avisos.push(`el patrón «${k}» se repite ${v} veces en la semana`);

  return { ok: !fallas.length, fallas, avisos, minutos, tope_minutos: tope, piezas: piezas.length, capacidad: cap };
}

function leerJson(r) {
  try {
    return JSON.parse(fs.readFileSync(r, 'utf8'));
  } catch (e) {
    salirUso(`no pude leer ${r}: ${e.message}`);
  }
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
    else if (a === '--plan') o.plan = valor();
    else if (a === '--anterior') o.anterior = valor();
    else salirUso(`no conozco la opción «${a}»`);
  }
  if (!o.plan) salirUso('falta --plan');
  const r = revisar(leerJson(o.plan), o.anterior ? leerJson(o.anterior) : null);
  if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    const l = [`Plan: ${r.piezas} piezas · ${r.minutos} minutos (caben ${r.tope_minutos ?? '¿?'})`];
    l.push(r.ok ? 'Sin fallas.' : `Fallas (${r.fallas.length}):`);
    for (const f of r.fallas) l.push(`  - ${f}`);
    if (r.avisos.length) l.push(`Avisos (${r.avisos.length}): justifícalos o corrígelos`);
    for (const a of r.avisos) l.push(`  · ${a}`);
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(r.ok ? 0 : 1);
}
