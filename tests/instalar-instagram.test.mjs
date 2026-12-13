// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// La plantilla de Instagram instala completa con el ejemplo real de references/plantilla-agente.md: CLAUDE.md < 200
// líneas y sin campos, los dos subagentes con memory: project, la memoria que aprende como JSON válido, publicar.md,
// y los conectores zernio/meta con las URL oficiales.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { instalar } from "../skills/empezar/scripts/instalar.mjs";
import { validarCarpeta } from "../skills/evolucionar/scripts/validar-memoria.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PLANTILLA = path.join(RAIZ, "plantilla-agente");
const temporal = () => fs.mkdtempSync(path.join(os.tmpdir(), "ig-inst-"));
const leer = (d, rel) => fs.readFileSync(path.join(d, rel), "utf8");

/** El ejemplo de respuestas.json que documenta references/plantilla-agente.md (el mismo que ve Claude). */
function ejemplo() {
  const md = fs.readFileSync(path.join(RAIZ, "skills", "empezar", "references", "plantilla-agente.md"), "utf8");
  const m = md.match(/```json\n(\{\n  "NOMBRE"[\s\S]*?\n\})\n```/);
  assert.ok(m, "el ejemplo de respuestas.json está en plantilla-agente.md");
  return JSON.parse(m[1]);
}

test("el ejemplo documentado trae todos los campos de la plantilla y la instala sin faltantes", () => {
  const d = temporal();
  const plan = instalar({ plantilla: PLANTILLA, destino: d, datos: ejemplo(), hoy: "2026-12-12" });
  assert.deepEqual(plan.faltan, []);
  const claude = leer(d, "CLAUDE.md");
  assert.ok(claude.split("\n").length < 200, "CLAUDE.md < 200 líneas");
  assert.match(claude, /## Tu Instagram\n- Cuenta: @dulceana\.gdl/);
  assert.match(claude, /^- detrás del horno$/m, "los pilares quedan como lista");
  for (const skill of ["plan-semanal", "reel", "caption", "carrusel", "historias", "comentar", "responder", "mensajes", "perfil", "referentes", "auditoria", "reciclar", "humanizar", "evolucionar"]) {
    assert.match(claude, new RegExp("\\| `" + skill + "`|la skill `" + skill + "`"), `CLAUDE.md enruta a ${skill}`);
  }
  // Ningún campo sin rellenar en lo que se escribió (la guardia trae «_» en un comentario: no es un campo).
  const recorrer = (dir) =>
    fs.readdirSync(dir, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? recorrer(path.join(dir, e.name)) : [path.join(dir, e.name)]));
  for (const f of recorrer(d)) assert.doesNotMatch(fs.readFileSync(f, "utf8"), /«[A-ZÁÉÍÓÚÑ][A-ZÁÉÍÓÚÑ0-9_]*»/, f);
});

test("el nombre del agente del ejemplo es propio: el CLAUDE.md no repite «agente … agente de Instagram»", () => {
  const datos = ejemplo();
  assert.doesNotMatch(datos.NOMBRE_AGENTE, /\bagente\b/i, "un nombre propio, no «el agente de …»");
  const d = temporal();
  instalar({ plantilla: PLANTILLA, destino: d, datos, hoy: "2026-12-12" });
  const primeras = leer(d, "CLAUDE.md").split("\n").slice(0, 8).join("\n");
  assert.match(primeras, /^# Horno · agente de Instagram de Ana$/m);
  assert.doesNotMatch(primeras, /agente[^\n]*agente de Instagram/i);
});

test("subagentes, reglas y memoria que aprende", () => {
  const d = temporal();
  instalar({ plantilla: PLANTILLA, destino: d, datos: ejemplo(), hoy: "2026-12-12" });
  for (const a of ["estratega", "editor-de-voz"]) {
    const t = leer(d, `.claude/agents/${a}.md`);
    assert.match(t, new RegExp(`^name: ${a}$`, "m"));
    assert.match(t, /^memory: project$/m);
    assert.match(t, /^model: sonnet$/m);
    assert.match(t, /^effort: (high|medium)$/m);
    assert.doesNotMatch(t.split("---")[1], /Bash/, `${a} sin Bash`);
  }
  assert.match(leer(d, ".claude/agents/editor-de-voz.md"), /^tools: Read, Grep, Glob$/m, "el editor solo lee");
  assert.match(leer(d, ".claude/rules/publicar.md"), /^---\npaths:\n\s+- "trabajo\/\*\*"/);
  assert.match(leer(d, ".claude/rules/publicar.md"), /@dulceana\.gdl/);
  const ganchos = JSON.parse(leer(d, "memoria/ganchos.json"));
  assert.equal(ganchos.version, 1);
  assert.equal(ganchos.actualizado, "2026-12-12");
  assert.equal(JSON.parse(leer(d, "memoria/lexico.json")).version, 1);
  assert.ok(fs.existsSync(path.join(d, "memoria", "referentes.md")));
  assert.equal(validarCarpeta(path.join(d, "memoria")).ok, true);
  assert.match(leer(d, "env.example"), /^ZERNIO_API_KEY=$/m);
  assert.ok(fs.existsSync(path.join(d, "memoria", "reglas.md")), "las reglas que gana evolucionar viven en memoria/");
  assert.match(leer(d, "CLAUDE.md"), /^@memoria\/reglas\.md$/m);
});

test("con un conector que usa ZERNIO_API_KEY, env.example no la repite; ESTADO.md cuenta igual que el plan", () => {
  const d = temporal();
  const datos = { ...ejemplo(), mcpServers: { zernio: { type: "http", url: "https://mcp.zernio.com/v2/mcp", headers: { Authorization: "Bearer ${ZERNIO_API_KEY}" } } } };
  const plan = instalar({ plantilla: PLANTILLA, destino: d, datos, hoy: "2026-12-12" });
  assert.equal(leer(d, "env.example").match(/^ZERNIO_API_KEY=/gm).length, 1);
  const nuevos = plan.archivos.filter((a) => a.accion === "crear" && a.rel !== "ESTADO.md").length;
  assert.match(leer(d, "ESTADO.md"), new RegExp(`: ${nuevos} archivos nuevos,`));
});

test("la fecha por defecto es la local, no la UTC", () => {
  const d = temporal();
  const plan = instalar({ plantilla: PLANTILLA, destino: d, datos: ejemplo() });
  const h = new Date();
  const local = `${h.getFullYear()}-${String(h.getMonth() + 1).padStart(2, "0")}-${String(h.getDate()).padStart(2, "0")}`;
  assert.equal(plan.hoy, local);
});

test("conectores de Instagram: .mcp.json con las URL oficiales y nombres zernio/meta", () => {
  const d = temporal();
  const datos = {
    ...ejemplo(),
    mcpServers: {
      zernio: { type: "http", url: "https://mcp.zernio.com/v2/mcp" },
      meta: { type: "http", url: "https://mcp.facebook.com/ads" },
    },
  };
  instalar({ plantilla: PLANTILLA, destino: d, datos, hoy: "2026-12-12" });
  const mcp = JSON.parse(leer(d, ".mcp.json")).mcpServers;
  assert.equal(mcp.zernio.url, "https://mcp.zernio.com/v2/mcp");
  assert.equal(mcp.meta.url, "https://mcp.facebook.com/ads");
  assert.ok(fs.existsSync(path.join(d, ".claude", "hooks", "guardia.mjs")));
});

test("campos con formato fijo se revisan por código y una llave de Zernio se niega", () => {
  const base = ejemplo();
  const malos = [
    { PIEZAS_SEMANA: "muchísimas" }, { PIEZAS_SEMANA: 20 }, { PIEZAS_SEMANA: 0 },
    { USUARIO_IG: "estudio raiz sin arroba" }, { USUARIO_IG: "@estudio raiz" },
    { PALABRA_CLAVE: "quiero la guia ya" }, { PALABRA_CLAVE: "GUÍA" }, { PALABRA_CLAVE: "OK" },
    { MUESTRA_CARA: "a veces" },
  ];
  for (const m of malos) {
    const d = temporal();
    assert.throws(() => instalar({ plantilla: PLANTILLA, destino: d, datos: { ...base, ...m } }), /formato que no sirve/, JSON.stringify(m));
    assert.ok(!fs.existsSync(path.join(d, "CLAUDE.md")), "no escribió nada");
  }
  for (const bueno of [{ USUARIO_IG: "[FALTA: tu usuario]" }, { PALABRA_CLAVE: "ninguna" }, { MUESTRA_CARA: "sí" }, { PIEZAS_SEMANA: 14 }]) {
    assert.doesNotThrow(() => instalar({ plantilla: PLANTILLA, destino: temporal(), datos: { ...base, ...bueno } }), JSON.stringify(bueno));
  }
  const llave = "sk_" + "a1b2c3d4".repeat(8);
  assert.throws(() => instalar({ plantilla: PLANTILLA, destino: temporal(), datos: { ...base, OFERTA: `mi llave ${llave}` } }), /parece una llave/);
});
