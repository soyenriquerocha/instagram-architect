#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// validar-memoria.mjs — revisa que memoria/ganchos.json y memoria/lexico.json sigan sanos después de que evolucionar
// los cambie: JSON válido, version 1, valores dentro de rango, ids de patrón conocidos y listas sin choques.
// Solo lee. Salida: 0 pasa · 1 no pasa · 2 error de uso.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

// Los 18 patrones de gancho de la skill reel (assets/patrones.json), más «otro» para lo que no encaja. Si cambian
// allá, cambian aquí: una prueba del repo compara las dos listas.
export const PATRONES = [
  "cifra-al-frente", "antes-despues", "cuenta-corta",
  "error-propio", "error-ajeno", "por-poco",
  "contra-consejo", "mito", "postura",
  "en-medio", "dialogo", "objeto",
  "pregunta-directa", "pregunta-de-cliente", "adivina",
  "atajo", "plantilla", "advertencia",
  "otro",
];
// Las 6 señales que puntúa reel/scripts/gancho.mjs. «pesos» solo puede traer estas.
export const SENALES = ["claridad", "concreto", "tension", "arranque", "destinatario", "curiosidad"];
// factor: multiplica el orden en que se sugiere un patrón. Por debajo de 0,6 un patrón casi desaparece por una mala
// racha; por encima de 1,6 uno solo acapara las sugerencias. evolucionar lo mueve como mucho 0,15 por revisión.
export const FACTOR_MIN = 0.6;
export const FACTOR_MAX = 1.6;
// umbral_listo: puntaje a partir del cual un gancho se da por «listo». Menos de 60 deja pasar ganchos sin dato ni
// tensión; más de 85 casi nada llega y la persona deja de usar el puntaje.
export const UMBRAL_MIN = 60;
export const UMBRAL_MAX = 85;
// silabas_por_segundo: ritmo al hablar. 3,5 es alguien muy pausado; 7 ya es locución acelerada. Fuera de eso casi
// seguro hubo un error al medir (segundos en vez de minutos, o un guion incompleto).
export const SPS_MIN = 3.5;
export const SPS_MAX = 7;
// Un peso de más de 100 no tiene sentido: el script normaliza la suma a 100.
export const PESO_MAX = 100;
const COMILLAS = new Set(["rectas", "angulares", "igual"]);
const SIGNOS = new Set(["siempre", "nunca", "igual"]);
const CAMPO = /«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»/;
const FECHA = /^\d{4}-\d{2}-\d{2}$/;

const AYUDA = `validar-memoria.mjs — revisa memoria/ganchos.json y memoria/lexico.json

Uso:
  node validar-memoria.mjs [--carpeta memoria] [--json]
  node validar-memoria.mjs --help

Comprueba:
  ganchos.json  JSON válido · "version": 1 · "actualizado" con fecha AAAA-MM-DD · silabas_por_segundo null o
                ${SPS_MIN} a ${SPS_MAX} · umbral_listo null o ${UMBRAL_MIN} a ${UMBRAL_MAX} · pesos solo con las 6 señales
                (${SENALES.join(", ")}), números de 0 a ${PESO_MAX} · patrones con ids conocidos, usos y arriba enteros
                (arriba no mayor que usos) y factor de ${FACTOR_MIN} a ${FACTOR_MAX}.
  lexico.json   JSON válido · "version": 1 · permitidas y vetadas listas de texto, sin repetidos ni palabras en las
                dos · comillas: rectas | angulares | igual · signos_apertura: siempre | nunca | igual.
Salida: 0 pasa · 1 no pasa · 2 error de uso.
`;

const esNumero = (v) => typeof v === "number" && Number.isFinite(v);
const esEntero = (v) => Number.isInteger(v) && v >= 0;

function leerJson(ruta, nombre, problemas) {
  if (!fs.existsSync(ruta)) {
    problemas.push(`${nombre}: no existe. Vuelve a correr el instalador de empezar (no pisa tu memoria) para crearlo.`);
    return null;
  }
  const texto = fs.readFileSync(ruta, "utf8");
  if (CAMPO.test(texto)) problemas.push(`${nombre}: tiene un «CAMPO» sin rellenar; el instalador no terminó.`);
  try {
    const j = JSON.parse(texto);
    if (!j || typeof j !== "object" || Array.isArray(j)) {
      problemas.push(`${nombre}: debe ser un objeto JSON { … }.`);
      return null;
    }
    return j;
  } catch (e) {
    problemas.push(`${nombre}: no es JSON válido (${e.message}). Revisa comas y comillas, o recupéralo de .respaldo/.`);
    return null;
  }
}

function comunes(j, nombre, problemas) {
  if (j.version !== 1) problemas.push(`${nombre}: "version" debe ser 1 (trae ${JSON.stringify(j.version)}).`);
  if (typeof j.actualizado !== "string" || !FECHA.test(j.actualizado)) {
    problemas.push(`${nombre}: "actualizado" debe ser una fecha AAAA-MM-DD.`);
  }
}

export function revisarGanchos(j) {
  const p = [];
  const n = "ganchos.json";
  comunes(j, n, p);
  const sps = j.silabas_por_segundo;
  if (sps !== null && sps !== undefined && (!esNumero(sps) || sps < SPS_MIN || sps > SPS_MAX)) {
    p.push(`${n}: silabas_por_segundo debe ser null o un número de ${SPS_MIN} a ${SPS_MAX} (trae ${JSON.stringify(sps)}).`);
  }
  const u = j.umbral_listo;
  if (u !== null && u !== undefined && (!esNumero(u) || u < UMBRAL_MIN || u > UMBRAL_MAX)) {
    p.push(`${n}: umbral_listo debe ser null o un número de ${UMBRAL_MIN} a ${UMBRAL_MAX} (trae ${JSON.stringify(u)}).`);
  }
  const pesos = j.pesos ?? {};
  if (typeof pesos !== "object" || Array.isArray(pesos)) p.push(`${n}: pesos debe ser un objeto { señal: número }.`);
  else {
    for (const [k, v] of Object.entries(pesos)) {
      if (!SENALES.includes(k)) p.push(`${n}: pesos.${k} no es una señal conocida (${SENALES.join(", ")}).`);
      else if (!esNumero(v) || v < 0 || v > PESO_MAX) p.push(`${n}: pesos.${k} debe ser un número de 0 a ${PESO_MAX}.`);
    }
    const suma = Object.values(pesos).filter(esNumero).reduce((a, b) => a + b, 0);
    if (Object.keys(pesos).length && suma <= 0) p.push(`${n}: los pesos suman 0; el script no podría normalizarlos.`);
  }
  const pat = j.patrones ?? {};
  if (typeof pat !== "object" || Array.isArray(pat)) p.push(`${n}: patrones debe ser un objeto { id: { usos, arriba, factor } }.`);
  else {
    for (const [id, v] of Object.entries(pat)) {
      if (!PATRONES.includes(id)) {
        p.push(`${n}: patrones.${id} no es un patrón conocido. Usa uno de los 18 de la skill reel u «otro».`);
        continue;
      }
      if (!v || typeof v !== "object") {
        p.push(`${n}: patrones.${id} debe ser { usos, arriba, factor }.`);
        continue;
      }
      if (!esEntero(v.usos)) p.push(`${n}: patrones.${id}.usos debe ser un entero de 0 en adelante.`);
      if (!esEntero(v.arriba)) p.push(`${n}: patrones.${id}.arriba debe ser un entero de 0 en adelante.`);
      if (esEntero(v.usos) && esEntero(v.arriba) && v.arriba > v.usos) p.push(`${n}: patrones.${id}.arriba (${v.arriba}) no puede pasar de usos (${v.usos}).`);
      if (!esNumero(v.factor) || v.factor < FACTOR_MIN || v.factor > FACTOR_MAX) {
        p.push(`${n}: patrones.${id}.factor debe ir de ${FACTOR_MIN} a ${FACTOR_MAX} (trae ${JSON.stringify(v.factor)}).`);
      }
    }
  }
  return p;
}

export function revisarLexico(j) {
  const p = [];
  const n = "lexico.json";
  comunes(j, n, p);
  const listas = {};
  for (const k of ["permitidas", "vetadas"]) {
    const v = j[k];
    if (!Array.isArray(v) || v.some((x) => typeof x !== "string" || !x.trim())) {
      p.push(`${n}: ${k} debe ser una lista de textos no vacíos.`);
      listas[k] = [];
      continue;
    }
    const norm = v.map((x) => x.trim().toLowerCase());
    const rep = norm.filter((x, i) => norm.indexOf(x) !== i);
    if (rep.length) p.push(`${n}: ${k} repite ${[...new Set(rep)].map((x) => `«${x}»`).join(", ")}.`);
    listas[k] = norm;
  }
  const choque = listas.permitidas.filter((x) => listas.vetadas.includes(x));
  if (choque.length) p.push(`${n}: ${[...new Set(choque)].map((x) => `«${x}»`).join(", ")} está en permitidas y en vetadas a la vez; decide una.`);
  if (!COMILLAS.has(j.comillas)) p.push(`${n}: comillas debe ser rectas, angulares o igual.`);
  if (!SIGNOS.has(j.signos_apertura)) p.push(`${n}: signos_apertura debe ser siempre, nunca o igual.`);
  return p;
}

export function validarCarpeta(carpeta) {
  const problemas = [];
  const g = leerJson(path.join(carpeta, "ganchos.json"), "ganchos.json", problemas);
  if (g) problemas.push(...revisarGanchos(g));
  const l = leerJson(path.join(carpeta, "lexico.json"), "lexico.json", problemas);
  if (l) problemas.push(...revisarLexico(l));
  return { ok: problemas.length === 0, carpeta, problemas };
}

function principal(argv) {
  const op = { carpeta: "memoria", json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === "--help" || a === "-h") return { codigo: 0, salida: AYUDA };
    if (a === "--json") op.json = true;
    else if (a === "--carpeta") {
      const v = argv[++i];
      if (!v || v.startsWith("--")) return { codigo: 2, error: "Falta el valor de --carpeta." };
      op.carpeta = v;
    } else return { codigo: 2, error: `No conozco «${a}». Mira: node validar-memoria.mjs --help` };
  }
  const carpeta = path.resolve(op.carpeta);
  if (!fs.existsSync(carpeta) || !fs.statSync(carpeta).isDirectory()) {
    return { codigo: 2, error: `No encuentro la carpeta ${carpeta}. Corre esto desde el proyecto del agente o usa --carpeta.`, json: op.json };
  }
  const r = validarCarpeta(carpeta);
  const salida = op.json
    ? JSON.stringify(r, null, 2) + "\n"
    : r.ok
      ? `Pasa: ganchos.json y lexico.json están sanos (${carpeta}).\n`
      : `No pasa (${carpeta}):\n${r.problemas.map((x) => `  - ${x}`).join("\n")}\n`;
  return { codigo: r.ok ? 0 : 1, salida };
}

if (process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url))) {
  const r = principal(process.argv.slice(2));
  if (r.salida) process.stdout.write(r.salida);
  if (r.error) {
    if (process.argv.includes("--json")) process.stdout.write(JSON.stringify({ ok: false, error: r.error }, null, 2) + "\n");
    else process.stderr.write(r.error + "\n");
  }
  process.exitCode = r.codigo;
}
