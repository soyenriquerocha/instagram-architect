// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// comentar/scripts/revisar-comentarios.mjs: tres jugadas distintas, largo, venta, elogio vacío, solo emojis y la
// regla de no repetir cuenta en menos de 5 días leyendo la bitácora.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisar, revisarComentario, cuentasRecientes } from "../skills/comentar/scripts/revisar-comentarios.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "comentar", "scripts", "revisar-comentarios.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "comentar-"));
const guardar = (n, d) => { const r = path.join(dir, n); fs.writeFileSync(r, typeof d === "string" ? d : JSON.stringify(d)); return r; };
const correr = (args) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" }); return { codigo: r.status, stdout: r.stdout }; };

const ronda = () => ({
  publicaciones: [{
    cuenta: "@colega.disena",
    afirma: "Subir precios da miedo, pero quedarse igual sale más caro.",
    opciones: [
      { jugada: "caso", texto: "Lo subí 30% en marzo y se fueron dos clientes; los que se quedaron pagan a tiempo." },
      { jugada: "matiz", texto: "De acuerdo, aunque avisar con un mes de anticipación me ahorró casi todas las discusiones." },
      { jugada: "pregunta", texto: "¿A tus clientes de siempre también se los subiste o solo a los nuevos?" },
    ],
    recomendada: 3, porque: "Abre conversación y le da pie a contar su método.",
  }],
});

test("una ronda bien escrita sale sin fallas", () => {
  const r = revisar(ronda());
  assert.equal(r.fallas, 0, JSON.stringify(r.problemas));
});

test("cada comentario: largo, frases, venta, elogio vacío, solo emojis", () => {
  const ids = (t) => revisarComentario(t).map((x) => x.id);
  assert.ok(ids("palabra ".repeat(36)).includes("largo"));
  assert.ok(ids("Una. Dos cosas. Tres frases.").includes("frases"));
  assert.ok(ids("Justo de eso hablo en mi curso, pasa por mi perfil.").includes("vende"));
  assert.ok(ids("¡Gran contenido! Me encantó.").includes("elogio-vacio"));
  assert.ok(ids("\u{1F525}\u{1F525}\u{1F44F}").includes("vacio"));
  assert.ok(ids("Totalmente de acuerdo, a mí me pasó igual con mi primer cliente de bodas.").includes("abre-con-elogio"));
  assert.deepEqual(ids("¿A tus clientes de siempre también se los subiste?"), []);
});

test("tres opciones con jugadas distintas y una recomendada válida", () => {
  const dos = ronda(); dos.publicaciones[0].opciones.pop();
  assert.ok(revisar(dos).problemas.some((p) => /deben ser 3/.test(p.detalle)));
  const repetida = ronda(); repetida.publicaciones[0].opciones[1].jugada = "caso";
  assert.ok(revisar(repetida).problemas.some((p) => /misma jugada/.test(p.detalle)));
  const rara = ronda(); rara.publicaciones[0].opciones[0].jugada = "halago";
  assert.ok(revisar(rara).problemas.some((p) => /no existe/.test(p.detalle)));
  const rec = ronda(); rec.publicaciones[0].recomendada = 5;
  assert.ok(revisar(rec).problemas.some((p) => /recomendada/.test(p.detalle)));
});

test("la bitácora avisa si la cuenta se comentó hace menos de 5 días", () => {
  const bit = "# Bitácora\n- 2026-12-10 · comentar · 3 comentarios en @colega.disena, @otra.cuenta · sin datos · trabajo/2026-12-10-comentarios/\n- 2026-11-01 · comentar · @vieja · sin datos · x\n";
  const m = cuentasRecientes(bit);
  assert.equal(m.get("@colega.disena"), "2026-12-10");
  const r = revisar(ronda(), { recientes: m, hoy: new Date("2026-12-12") });
  assert.ok(r.problemas.some((p) => p.nivel === "aviso" && /hace 2 día/.test(p.detalle)));
  const despues = revisar(ronda(), { recientes: m, hoy: new Date("2026-12-20") });
  assert.ok(!despues.problemas.some((p) => /Ya le comentaste/.test(p.detalle)));
});

test("CLI: 0 sin fallas, 1 con fallas, 2 de uso, --help 0, --bitacora y --hoy", () => {
  const ok = guardar("ok.json", ronda());
  const bit = guardar("bitacora.md", "- 2026-12-11 · comentar · @colega.disena · sin datos · x\n");
  const r = correr(["--archivo", ok, "--bitacora", bit, "--hoy", "2026-12-12", "--json"]);
  assert.equal(r.codigo, 0);
  assert.equal(JSON.parse(r.stdout).veredicto, "revisar");
  const mal = ronda(); mal.publicaciones[0].opciones[0].texto = "Me encantó";
  assert.equal(correr(["--archivo", guardar("mal.json", mal)]).codigo, 1);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--archivo", ok, "--hoy", "ayer"]).codigo, 2);
  for (const mala of ["12/12/2026", "2026-02-30", "2026-12-1"]) assert.equal(correr(["--archivo", ok, "--hoy", mala]).codigo, 2, mala);
  assert.equal(correr(["--help"]).codigo, 0);
});
