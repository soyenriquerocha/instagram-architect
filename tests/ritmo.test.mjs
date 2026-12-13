// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// reel/scripts/ritmo.mjs: un guion de 6 tomas cabe en 30 s ±8 %; gancho largo, dos pedidos, notas y texto en
// pantalla, números leídos en voz alta, --sps y objetivo fuera de rango.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leerGuion, medir } from "../skills/reel/scripts/ritmo.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "reel", "scripts", "ritmo.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "ritmo-"));
const guardar = (nombre, texto) => { const r = path.join(dir, nombre); fs.writeFileSync(r, texto); return r; };
const correr = (args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr, json: () => JSON.parse(r.stdout) };
};

const BUENO = `# Reel: anticipo
GANCHO: Perdí tres clientes en un mes por no cobrar anticipo.
> Perdí 3 clientes en 1 mes
PORQUE: Los tres me dejaron el trabajo a medias y yo ya había pagado 2,400 pesos.
DESARROLLO: Desde marzo pido el 50% antes de empezar, sin excepción y por escrito.
DESARROLLO: Quien no quiere pagar nada al inicio casi siempre es el que no paga al final.
REMATE: En seis meses no he vuelto a perder ni un solo cliente ni un peso.
PEDIDO: Comenta ANTICIPO y te paso el mensaje que uso para cobrarlo sin pelear.
`;

test("un guion de 6 tomas que suma dentro de 30 s ±8 % sale 0", () => {
  const r = correr(["--guion", guardar("bueno.md", BUENO), "--json"]);
  assert.equal(r.codigo, 0, r.stdout);
  const j = r.json();
  assert.equal(j.tomas.length, 6);
  assert.ok(Math.abs(j.total_s - 30) <= 30 * 0.08, `total ${j.total_s}`);
  assert.equal(j.fallas, 0);
});

test("un gancho de 24 sílabas da gancho-largo", () => {
  const largo = BUENO.replace("GANCHO: Perdí tres clientes en un mes por no cobrar anticipo.",
    "GANCHO: Perdí tres clientes en un solo mes porque no les cobraba nada de anticipo.");
  const r = correr(["--guion", guardar("largo.md", largo), "--json"]);
  assert.ok(r.json().tomas[0].silabas >= 22);
  assert.ok(r.json().alertas.some((a) => a.id === "gancho-largo" && a.nivel === "falla"));
  assert.equal(r.codigo, 1);
});

test("dos pedidos da dos-pedidos", () => {
  const dos = BUENO.replace("sin pelear.", "sin pelear. Y guárdalo para después.");
  const r = correr(["--guion", guardar("dos.md", dos), "--json"]);
  assert.ok(r.json().alertas.some((a) => a.id === "dos-pedidos"));
  assert.equal(r.codigo, 1);
});

test("las líneas # y > no suman tiempo", () => {
  const sin = medir(leerGuion(BUENO.replace(/^[#>].*\n/gm, "")));
  const con = medir(leerGuion(BUENO + "> texto en pantalla largo que no se dice en voz alta para nada\n# otra nota\n"));
  assert.equal(sin.total_s, con.total_s);
  assert.equal(leerGuion(BUENO)[0].pantalla[0], "Perdí 3 clientes en 1 mes");
});

test("«12,500 pesos» cuenta como «doce mil quinientos pesos»", () => {
  const a = medir(leerGuion("Cobré 12,500 pesos por un logo."));
  const b = medir(leerGuion("Cobré doce mil quinientos pesos por un logo."));
  assert.equal(a.tomas[0].silabas, b.tomas[0].silabas);
});

test("sin etiquetas: la primera toma es el gancho y la última el cierre", () => {
  const t = leerGuion("Primera toma.\nSegunda toma.\nTercera toma.");
  assert.deepEqual(t.map((x) => x.etiqueta), ["GANCHO", "DESARROLLO", "CIERRE"]);
});

test("--sps 4.5 alarga el total; la memoria aporta su ritmo", () => {
  const ruta = guardar("sps.md", BUENO);
  const normal = correr(["--guion", ruta, "--json"]).json().total_s;
  const lento = correr(["--guion", ruta, "--sps", "4.5", "--json"]).json().total_s;
  assert.ok(lento > normal);
  const mem = guardar("ganchos.json", JSON.stringify({ version: 1, silabas_por_segundo: 4.5 }));
  assert.equal(correr(["--guion", ruta, "--memoria", mem, "--json"]).json().sps, 4.5);
});

test("errores de uso: --objetivo 90, sin --guion, opción rara; --help sale 0", () => {
  const ruta = guardar("uso.md", BUENO);
  assert.equal(correr(["--guion", ruta, "--objetivo", "90"]).codigo, 2);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--guion", ruta, "--nada"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});

test("el guion modelo de references/estructura.md sale sin alertas con --objetivo 30", () => {
  const md = fs.readFileSync(path.join(RAIZ, "skills", "reel", "references", "estructura.md"), "utf8");
  const bloque = md.match(/```text\n([\s\S]*?)```/)[1];
  const r = medir(leerGuion(bloque), { objetivo: 30 });
  assert.equal(r.fallas, 0, JSON.stringify(r.alertas));
  assert.deepEqual(r.alertas, []);
});

test("las etiquetas se reconocen con formato y en cualquier mayúscula; las raras avisan", () => {
  const tomas = leerGuion("**GANCHO:** Perdí tres clientes en un mes.\n__Desarrollo__: Eran 3 por semana.\n## Remate: Cobra anticipo.\n**INTRO:** hola a todos\nMito: esto es voz\nPedido: Guarda este reel.");
  assert.deepEqual(tomas.map((x) => x.etiqueta), ["GANCHO", "DESARROLLO", "REMATE", "DESARROLLO", "DESARROLLO", "PEDIDO"]);
  assert.equal(tomas[0].voz, "Perdí tres clientes en un mes.");
  const r = medir(tomas, { objetivo: 12 });
  const raras = r.alertas.filter((a) => a.id === "etiqueta-desconocida");
  assert.equal(raras.length, 1, "solo «**INTRO:**» tiene pinta de etiqueta; «Mito:» es voz");
  assert.equal(raras[0].toma, 4);
});
