// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// historias/scripts/revisar-secuencia.mjs: arcos, papeles, un solo sticker de participación antes de la mitad,
// texto corto, enlace al final y la tabla en Markdown.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisar, tabla } from "../skills/historias/scripts/revisar-secuencia.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "historias", "scripts", "revisar-secuencia.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "historias-"));
const guardar = (n, d) => { const r = path.join(dir, n); fs.writeFileSync(r, JSON.stringify(d)); return r; };
const correr = (args) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" }); return { codigo: r.status, stdout: r.stdout }; };

const dia = () => ({
  arco: "dia", tema: "tela para la colección",
  historias: [
    { papel: "abre", se_ve: "Video del mercado de telas", texto: "Hoy toca comprar tela" },
    { papel: "muestra", se_ve: "Detalle de la textura", texto: "Lino lavado, 180 el metro" },
    { papel: "participa", se_ve: "Tres rollos sobre el mostrador", texto: "¿Cuál va para el vestido?", sticker: "encuesta" },
    { papel: "cierra", se_ve: "Selfie en el taller", texto: "El viernes enseño el corte" },
  ],
});
const venta = () => ({
  arco: "venta", tema: "taller del sábado",
  historias: [
    { papel: "problema", se_ve: "Foto de una acuarela con manchas", texto: "¿Te pasa que se te corre?" },
    { papel: "solucion", se_ve: "Video de la técnica", texto: "Es el agua, no el pincel" },
    { papel: "prueba", se_ve: "Trabajos de alumnas", texto: "Así quedaron en noviembre", sticker: "deslizador" },
    { papel: "oferta", se_ve: "Mesa lista con materiales", texto: "Sábado 10 a 1\nQuedan 4 lugares", sticker: "cuenta-regresiva" },
    { papel: "como-pedir", se_ve: "Pantalla con los datos", texto: "Escríbeme TALLER", sticker: "enlace" },
  ],
});

test("un día normal y una venta bien armados pasan", () => {
  assert.deepEqual(revisar(dia()), []);
  assert.deepEqual(revisar(venta()), []);
});

test("sticker de participación tarde o repetido no pasa", () => {
  const tarde = dia(); delete tarde.historias[2].sticker; tarde.historias[3].sticker = "preguntas";
  assert.ok(revisar(tarde).some((p) => /va en la 2 o la 3/.test(p)));
  const dos = dia(); dos.historias[1].sticker = "cuestionario";
  assert.ok(revisar(dos).some((p) => /exactamente un sticker/.test(p)));
  const ninguno = dia(); delete ninguno.historias[2].sticker;
  assert.ok(revisar(ninguno).some((p) => /hay 0/.test(p)));
  const ventaMal = venta(); delete ventaMal.historias[2].sticker; ventaMal.historias[0].sticker = "encuesta";
  assert.ok(revisar(ventaMal).some((p) => /prueba o en la oferta/.test(p)));
});

test("cantidad, papeles, orden, texto largo y enlace a destiempo", () => {
  const corta = dia(); corta.historias.splice(2, 1);
  assert.ok(revisar(corta).some((p) => /Hay 3 historias/.test(p)));
  const sinCierre = dia(); sinCierre.historias[3].papel = "muestra";
  assert.ok(revisar(sinCierre).some((p) => /cierra/.test(p)));
  const larga = dia(); larga.historias[0].texto = "Línea uno\nLínea dos\nLínea tres";
  assert.ok(revisar(larga).some((p) => /3 líneas/.test(p)));
  const ancha = dia(); ancha.historias[0].texto = "Hoy fui al centro a comprar la tela de toda la colección";
  assert.ok(revisar(ancha).some((p) => /caracteres/.test(p)));
  const enlace = dia(); enlace.historias[0].sticker = "enlace";
  assert.ok(revisar(enlace).some((p) => /enlace/.test(p)));
  const desorden = venta(); [desorden.historias[0], desorden.historias[1]] = [desorden.historias[1], desorden.historias[0]];
  assert.ok(revisar(desorden).some((p) => /en orden/.test(p)));
  assert.ok(revisar({ arco: "semana", historias: [] })[0].includes("arco"));
});

test("CLI: --md escribe la tabla; salida 1 si no pasa; 2 de uso; --help 0", () => {
  const md = path.join(dir, "secuencia.md");
  const r = correr(["--archivo", guardar("ok.json", dia()), "--md", md, "--json"]);
  assert.equal(r.codigo, 0);
  const texto = fs.readFileSync(md, "utf8");
  assert.match(texto, /\| 3 \| participa \|/);
  assert.equal(texto, tabla(dia()));
  const mal = dia(); mal.historias.pop();
  assert.equal(correr(["--archivo", guardar("mal.json", mal)]).codigo, 1);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--rara"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});
