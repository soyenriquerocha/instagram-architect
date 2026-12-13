// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// caption/scripts/revisar-caption.mjs: las 12 revisiones, el veredicto, los límites con fecha y la CLI.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisar, leerLimites } from "../skills/caption/scripts/revisar-caption.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "caption", "scripts", "revisar-caption.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "caption-"));
const guardar = (nombre, texto) => { const r = path.join(dir, nombre); fs.writeFileSync(r, texto); return r; };
const correr = (args, input) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", input: input ?? "" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};
const nivel = (r, id) => r.revisiones.find((x) => x.id === id).nivel;

const BUENO = `Perdí 3 clientes en un mes por no cobrar anticipo.

Desde marzo pido la mitad antes de empezar y lo pongo por escrito. Nadie se fue por eso: se fueron los que nunca iban a pagar.

Comenta ANTICIPO y te paso el mensaje que uso para pedirlo.

#diseñografico #emprendedoras`;

test("un texto bueno sale «listo» con sus 12 revisiones", () => {
  const r = revisar(BUENO, { palabra: "ANTICIPO", temas: ["anticipo"] });
  assert.equal(r.revisiones.length, 12);
  assert.equal(r.veredicto, "listo", JSON.stringify(r.revisiones.filter((x) => x.nivel !== "pasa")));
  assert.equal(r.visible_antes_de_mas, "Perdí 3 clientes en un mes por no cobrar anticipo.");
});

test("primera línea de 140 caracteres da falla en primera-linea", () => {
  const larga = "Perdí tres clientes en un mes por no cobrar anticipo y aprendí que pedir la mitad por adelantado no espanta a nadie que sí piensa pagar";
  assert.ok(larga.length >= 130);
  const r = revisar(`${larga}\n\nComenta ANTICIPO.`);
  assert.equal(nivel(r, "primera-linea"), "falla");
  assert.ok(r.visible_antes_de_mas.endsWith("…"));
});

test("dos pedidos da falla en un-pedido; ninguno da aviso", () => {
  assert.equal(nivel(revisar(BUENO.replace("Comenta ANTICIPO", "Guárdalo y comenta ANTICIPO")), "un-pedido"), "falla");
  assert.equal(nivel(revisar("Perdí 3 clientes en un mes.\n\nAsí lo arreglé."), "un-pedido"), "aviso");
});

test("«comenta MI GUIA» da falla en palabra-clave; con tilde también; otra palabra que la pedida también", () => {
  assert.equal(nivel(revisar("Perdí 3 clientes.\n\nComenta MI GUIA y te la mando."), "palabra-clave"), "falla");
  assert.equal(nivel(revisar("Perdí 3 clientes.\n\nComenta GUÍA y te la mando."), "palabra-clave"), "falla");
  assert.equal(nivel(revisar("Perdí 3 clientes.\n\nComenta GUIA y te la mando.", { palabra: "PRECIOS" }), "palabra-clave"), "falla");
  assert.equal(nivel(revisar("Perdí 3 clientes.\n\nComenta qué opinas."), "palabra-clave"), "pasa");
});

test("una URL da falla en enlaces", () => {
  assert.equal(nivel(revisar(BUENO + "\n\nMás en https://mitienda.com/curso"), "enlaces"), "falla");
  assert.equal(nivel(revisar(BUENO + "\n\nEntra a mitienda.com"), "enlaces"), "falla");
});

test("5 etiquetas da aviso; relleno y etiquetas en medio también; más que el máximo verificado es falla", () => {
  const cinco = BUENO.replace("#diseñografico #emprendedoras", "#diseño #logos #precios #freelance #clientes");
  assert.equal(nivel(revisar(cinco), "etiquetas"), "aviso");
  assert.equal(nivel(revisar(BUENO + " #viral"), "etiquetas"), "aviso");
  for (const r of ["#reelsmexico", "#sigueme", "#tendencias2026", "#fotodeldia", "#Instagram"]) {
    assert.equal(nivel(revisar(BUENO + " " + r), "etiquetas"), "aviso", r);
  }
  assert.equal(nivel(revisar("Perdí 3 #clientes en un mes.\n\nComenta ANTICIPO.\n\n#diseño"), "etiquetas"), "aviso");
  assert.equal(nivel(revisar(cinco, { limites: { etiquetas_max: 4 } }), "etiquetas"), "falla");
});

test("«resultados garantizados en 7 días» da falla en promesas", () => {
  assert.equal(nivel(revisar(BUENO + "\n\nResultados garantizados en 7 días."), "promesas"), "falla");
  assert.equal(nivel(revisar(BUENO + "\n\nFactura el doble en 30 días."), "promesas"), "falla");
});

test("--sin-emojis con un emoji da falla; dos emojis seguidos dan aviso", () => {
  const conEmoji = BUENO.replace("anticipo.", "anticipo. \u{1F62C}");
  assert.equal(nivel(revisar(conEmoji, { sinEmojis: true }), "emojis"), "falla");
  assert.equal(nivel(revisar(conEmoji), "emojis"), "pasa");
  assert.equal(nivel(revisar(BUENO.replace("anticipo.", "anticipo. \u{1F62C}\u{1F525}")), "emojis"), "aviso");
});

test("párrafo largo, temas que faltan y trato mezclado dan aviso; largo cómodo según el papel", () => {
  const largo = "Perdí 3 clientes. " + "Esto pasa más de lo que crees cuando no hay acuerdo previo. ".repeat(6);
  assert.equal(nivel(revisar(largo), "parrafos"), "aviso");
  assert.equal(nivel(revisar(BUENO, { temas: ["cotizar logo"] }), "busqueda"), "aviso");
  assert.equal(nivel(revisar(BUENO + "\n\nSi usted tiene dudas, escríbame."), "trato"), "aviso");
  assert.equal(nivel(revisar(BUENO + "\n\nSi tenés dudas, contame."), "trato"), "aviso");
  const mil = "Perdí 3 clientes en un mes.\n\n" + ("Texto de relleno que cuenta la historia completa. ".repeat(5) + "\n\n").repeat(5);
  assert.equal(nivel(revisar(mil, { papel: "acompana" }), "largo"), "aviso");
  assert.equal(nivel(revisar(mil, { papel: "protagonista" }), "largo"), "pasa");
});

test("limites.json con verificado null avisa «límite sin verificar» y no falla por largo", () => {
  const lim = guardar("lim-null.json", JSON.stringify({ verificado: null, fuente: "https://help.instagram.com/", valores: { caption_max: 100 } }));
  const r = correr(["--archivo", guardar("c.md", BUENO), "--limites", lim, "--json"]);
  const j = JSON.parse(r.stdout);
  assert.ok(j.avisos_limites.some((a) => /sin verificar/i.test(a)));
  assert.equal(j.revisiones.find((x) => x.id === "largo").nivel, "pasa");
  assert.equal(r.codigo, 0);
  const viejo = leerLimites(guardar("lim-viejo.json", JSON.stringify({ verificado: "2020-01-01", fuente: "x", valores: { caption_max: 100 } })));
  assert.ok(viejo.avisos.some((a) => /días/.test(a)));
  assert.equal(nivel(revisar(BUENO, { limites: viejo.valores }), "largo"), "falla");
});

test("CLI: «Se ve antes de más», salida 1 al corregir, 2 de uso, --help 0, stdin", () => {
  const ok = correr(["--archivo", guardar("b.md", BUENO)]);
  assert.match(ok.stdout, /Se ve antes de "más": Perdí 3 clientes/);
  assert.equal(ok.codigo, 0);
  assert.equal(correr(["--json"], BUENO + "\n\nhttps://x.com").codigo, 1);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--archivo", guardar("p.md", BUENO), "--papel", "otro"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});

test("un título Markdown al inicio («# Caption») no cuenta como primera línea", async () => {
  const { revisar } = await import("../skills/caption/scripts/revisar-caption.mjs");
  const a = revisar("# Caption\n\nPerdí 3 clientes por no cobrar anticipo.\n\nCuéntame si te pasó.");
  const b = revisar("Perdí 3 clientes por no cobrar anticipo.\n\nCuéntame si te pasó.");
  assert.equal(a.visible, b.visible);
  assert.equal(a.revisiones.find((x) => x.id === "primera-linea").detalle, b.revisiones.find((x) => x.id === "primera-linea").detalle);
});
