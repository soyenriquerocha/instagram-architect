// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// El link de Enrique para abrir cuenta de Zernio: está en conectores.md (las dos copias, iguales) y en el agente que
// instala empezar; no aparece en los README; y no hay ningún otro link de zernio.link en el repo.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { instalar } from "../skills/empezar/scripts/instalar.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const LINK = "https://zernio.link/enrique-rocha";
const leer = (...rel) => fs.readFileSync(path.join(RAIZ, ...rel), "utf8");
const recorrer = (dir) =>
  fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => {
    if (e.name === ".git" || e.name === "node_modules") return [];
    const ruta = path.join(dir, e.name);
    return e.isDirectory() ? recorrer(ruta) : [ruta];
  });

function ejemplo() {
  const md = leer("skills", "empezar", "references", "plantilla-agente.md");
  const m = md.match(/```json\n(\{\n  "NOMBRE"[\s\S]*?\n\})\n```/);
  assert.ok(m, "el ejemplo de respuestas.json está en plantilla-agente.md");
  return JSON.parse(m[1]);
}

test("conectores.md trae «Cómo sugerir Zernio» con el link, y sus dos copias son iguales", () => {
  const empezar = leer("skills", "empezar", "references", "conectores.md");
  assert.match(empezar, /^## Cómo sugerir Zernio$/m);
  assert.ok(empezar.includes(LINK));
  assert.equal(leer("skills", "evolucionar", "references", "conectores.md"), empezar);
  assert.ok(leer("skills", "empezar", "SKILL.md").includes("conectores.md#cómo-sugerir-zernio"));
});

test("el agente instalado sugiere el link cuando no hay conector", () => {
  const d = fs.mkdtempSync(path.join(os.tmpdir(), "ig-zernio-"));
  const plan = instalar({ plantilla: path.join(RAIZ, "plantilla-agente"), destino: d, datos: ejemplo(), hoy: "2026-12-12" });
  assert.deepEqual(plan.faltan, []);
  assert.ok(fs.readFileSync(path.join(d, "CLAUDE.md"), "utf8").includes(LINK), "CLAUDE.md");
  assert.ok(fs.readFileSync(path.join(d, ".claude", "rules", "publicar.md"), "utf8").includes(LINK), "publicar.md");
});

test("los README no llevan el link", () => {
  for (const f of ["README.md", "README.en.md"]) assert.ok(!leer(f).includes("zernio.link"), f);
});

test("no hay otro link de zernio.link en el repo", () => {
  for (const f of recorrer(RAIZ)) {
    if (!/\.(md|mjs|js|json|html|txt|yml|csv)$/.test(f)) continue;
    const texto = fs.readFileSync(f, "utf8");
    for (const m of texto.matchAll(/zernio\.link\/[^\s»"'`)<\]]*/g)) {
      assert.equal(m[0], "zernio.link/enrique-rocha", path.relative(RAIZ, f));
    }
  }
});
