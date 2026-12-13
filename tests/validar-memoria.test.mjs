// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// validar-memoria.mjs: la memoria recién instalada pasa; factor fuera de rango, patrón inventado, señal desconocida,
// listas que chocan y JSON roto no pasan; los ids de patrón son los de la skill reel.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { PATRONES, SENALES, revisarGanchos, revisarLexico } from "../skills/evolucionar/scripts/validar-memoria.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "evolucionar", "scripts", "validar-memoria.mjs");
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });

/** Una carpeta memoria/ como la deja el instalador (la plantilla con «FECHA» rellenada). */
function memoriaInstalada(cambios = {}) {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ig-mem-"));
  for (const f of ["ganchos.json", "lexico.json"]) {
    const t = fs.readFileSync(path.join(RAIZ, "plantilla-agente", "memoria", f), "utf8").replace("«FECHA»", "2026-12-12");
    const j = { ...JSON.parse(t), ...(cambios[f] || {}) };
    fs.writeFileSync(path.join(d, f), cambios[`${f}:crudo`] ?? JSON.stringify(j, null, 2));
  }
  return d;
}

test("--help sale 0; argumentos raros o carpeta inexistente salen 2", () => {
  assert.equal(correr(["--help"]).status, 0);
  assert.equal(correr(["--inventado"]).status, 2);
  assert.equal(correr(["--carpeta", "/no/existe/memoria"]).status, 2);
});

test("la memoria recién instalada pasa (y --json es JSON válido)", () => {
  const r = correr(["--carpeta", memoriaInstalada(), "--json"]);
  assert.equal(r.status, 0, r.stdout);
  assert.equal(JSON.parse(r.stdout).ok, true);
});

test("la plantilla sin instalar no pasa: tiene «FECHA» sin rellenar", () => {
  const r = correr(["--carpeta", path.join(RAIZ, "plantilla-agente", "memoria")]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /CAMPO/);
});

test("factor 2 falla; un patrón inventado falla; arriba mayor que usos falla", () => {
  const r = correr(["--carpeta", memoriaInstalada({ "ganchos.json": { patrones: { "error-propio": { usos: 4, arriba: 2, factor: 2 } } } })]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /factor debe ir de 0\.6 a 1\.6/);
  assert.match(revisarGanchos({ version: 1, actualizado: "2026-12-12", patrones: { "gancho-magico": { usos: 1, arriba: 0, factor: 1 } } }).join(), /no es un patrón conocido/);
  assert.match(revisarGanchos({ version: 1, actualizado: "2026-12-12", patrones: { mito: { usos: 1, arriba: 3, factor: 1 } } }).join(), /no puede pasar de usos/);
});

test("rangos de umbral, ritmo y pesos", () => {
  const base = { version: 1, actualizado: "2026-12-12", patrones: {} };
  assert.deepEqual(revisarGanchos({ ...base, umbral_listo: 72, silabas_por_segundo: 5.2, pesos: { concreto: 30, tension: 20 } }), []);
  assert.match(revisarGanchos({ ...base, umbral_listo: 95 }).join(), /umbral_listo/);
  assert.match(revisarGanchos({ ...base, silabas_por_segundo: 12 }).join(), /silabas_por_segundo/);
  assert.match(revisarGanchos({ ...base, pesos: { carisma: 10 } }).join(), /no es una señal conocida/);
});

test("léxico: palabras en permitidas y vetadas a la vez, repetidos y valores raros fallan", () => {
  const base = { version: 1, actualizado: "2026-12-12", comillas: "igual", signos_apertura: "igual" };
  assert.deepEqual(revisarLexico({ ...base, permitidas: ["neta"], vetadas: ["potenciar"] }), []);
  assert.match(revisarLexico({ ...base, permitidas: ["Potenciar"], vetadas: ["potenciar"] }).join(), /permitidas y en vetadas/);
  assert.match(revisarLexico({ ...base, permitidas: ["neta", "neta"], vetadas: [] }).join(), /repite/);
  assert.match(revisarLexico({ ...base, permitidas: [], vetadas: [], comillas: "curvas" }).join(), /comillas/);
});

test("JSON roto falla con un mensaje claro", () => {
  const r = correr(["--carpeta", memoriaInstalada({ "lexico.json:crudo": "{ \"version\": 1, " })]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /lexico\.json: no es JSON válido/);
});

test("los ids de patrón y las señales coinciden con la skill reel (si ya está)", () => {
  assert.equal(PATRONES.length, 19, "18 patrones más «otro»");
  assert.equal(SENALES.length, 6);
  const catalogo = path.join(RAIZ, "skills", "reel", "assets", "patrones.json");
  if (!fs.existsSync(catalogo)) return;
  const ids = JSON.parse(fs.readFileSync(catalogo, "utf8")).patrones.map((p) => p.id);
  assert.deepEqual([...ids].sort(), PATRONES.filter((p) => p !== "otro").sort());
});
