// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La guardia del agente generado (plantilla-agente/.claude/hooks/) es copia byte a byte de la del plugin (scripts/):
// así la carpeta de la persona sigue protegida aunque use su agente sin el plugin (después de «exportar»).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const RAIZ = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");
const huella = (ruta) => crypto.createHash("sha256").update(fs.readFileSync(ruta)).digest("hex");

for (const nombre of ["guardia.mjs", "guardia-reglas.json"]) {
  test(`plantilla-agente/.claude/hooks/${nombre} es copia exacta de scripts/${nombre}`, () => {
    const canon = path.join(RAIZ, "scripts", nombre);
    const copia = path.join(RAIZ, "plantilla-agente", ".claude", "hooks", nombre);
    assert.ok(fs.existsSync(copia), `falta ${copia}`);
    assert.equal(huella(copia), huella(canon), `${nombre} difiere: vuelve a copiarlo desde scripts/`);
  });
}

test("plantilla-agente/.claude/settings.json registra la guardia con $CLAUDE_PROJECT_DIR", () => {
  const s = JSON.parse(fs.readFileSync(path.join(RAIZ, "plantilla-agente", ".claude", "settings.json"), "utf8"));
  const cmds = s.hooks.PreToolUse.flatMap((h) => h.hooks.map((x) => x.command));
  assert.ok(cmds.some((c) => c.includes("$CLAUDE_PROJECT_DIR/.claude/hooks/guardia.mjs")));
});

// scripts/guardia.mjs es la del molde de la serie, sin bifurcar (CONVENCIONES §2): lo propio de Instagram vive solo en
// guardia-reglas.json. Si el repo se publica sin la carpeta del molde al lado, esta comparación se salta.
test("scripts/guardia.mjs es copia exacta de la del molde (si el molde está al lado)", (t) => {
  const molde = path.join(RAIZ, "..", "_molde", "scripts", "guardia.mjs");
  if (!fs.existsSync(molde)) { t.skip("no hay _molde junto al repo"); return; }
  assert.equal(huella(path.join(RAIZ, "scripts", "guardia.mjs")), huella(molde), "scripts/guardia.mjs se bifurcó: sube el cambio al molde y vuelve a copiarla");
});
