// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// Cada script de skills/*/scripts/ tiene que funcionar aunque se corra por un enlace simbólico (en macOS /tmp ya es
// uno; también ~/.claude enlazado por dotfiles o carpetas de Dropbox). Si el script compara rutas sin resolver
// enlaces, no hace nada y sale 0: un pase falso. Aquí se corre cada uno por un enlace con --help (debe imprimir algo)
// y unos cuantos con una entrada que debe fallar (debe salir 1).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SKILLS = path.join(RAIZ, "skills");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "enlace-"));

const scripts = [];
for (const skill of fs.readdirSync(SKILLS)) {
  const carpeta = path.join(SKILLS, skill, "scripts");
  if (!fs.existsSync(carpeta)) continue;
  for (const f of fs.readdirSync(carpeta)) {
    if (f.endsWith(".mjs") && !f.startsWith("_")) scripts.push({ skill, f, real: path.join(carpeta, f) });
  }
}

const enlazar = ({ skill, f, real }) => {
  const enlace = path.join(dir, `${skill}-${f}`);
  if (!fs.existsSync(enlace)) fs.symlinkSync(real, enlace);
  return enlace;
};
const correr = (script, args, input) =>
  spawnSync(process.execPath, [script, ...args], { encoding: "utf8", input, cwd: dir });

test("hay 18 scripts que probar por enlace", () => {
  assert.equal(scripts.length, 18);
});

for (const s of scripts) {
  test(`${s.skill}/${s.f} por enlace simbólico: --help imprime y sale 0`, () => {
    const r = correr(enlazar(s), ["--help"]);
    assert.equal(r.status, 0, r.stderr);
    assert.ok((r.stdout + r.stderr).trim().length > 20, "--help no imprimió nada");
  });
}

const buscar = (skill, f) => scripts.find((s) => s.skill === skill && s.f === f);

test("ritmo.mjs por enlace: un guion sin gancho sale 1", () => {
  const g = path.join(dir, "guion-malo.txt");
  fs.writeFileSync(g, "DESARROLLO: algo.\n");
  const r = correr(enlazar(buscar("reel", "ritmo.mjs")), ["--guion", g]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
});

test("armar-laminas.mjs por enlace: datos inválidos no salen 0", () => {
  const d = path.join(dir, "laminas-malas.json");
  fs.writeFileSync(d, "{}");
  const r = correr(enlazar(buscar("carrusel", "armar-laminas.mjs")), ["--datos", d, "--salida", path.join(dir, "x.html")]);
  assert.notEqual(r.status, 0);
});

test("detectar.mjs por enlace: texto con muletillas de IA sale 1", () => {
  const t = path.join(dir, "ia.txt");
  fs.writeFileSync(t, "En el vertiginoso mundo digital, sin lugar a dudas, cabe destacar que vamos a potenciar y desbloquear tu marca. Sin lugar a dudas es fundamental potenciar.");
  const r = correr(enlazar(buscar("humanizar", "detectar.mjs")), ["--archivo", t]);
  assert.equal(r.status, 1, r.stdout + r.stderr);
});
