// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// responder/scripts/preclasificar.mjs: palabra clave como palabra suelta, ruido, aplausos, dudas repetidas,
// duplicados, --etiquetas y CSV con comillas y comas dentro del texto.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { leerCsv, leerComentarios, preclasificar, resumir } from "../skills/responder/scripts/preclasificar.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "responder", "scripts", "preclasificar.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "responder-"));
const guardar = (n, d) => { const r = path.join(dir, n); fs.writeFileSync(r, typeof d === "string" ? d : JSON.stringify(d)); return r; };
const correr = (args) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8" }); return { codigo: r.status, stdout: r.stdout }; };
const monton = (lineas, opciones) => preclasificar(leerComentarios(lineas), opciones);

const PEGADO = [
  "@ana.pinta: quiero la guia!!",
  "@beto: me ayudaria guiarme con esto, cuanto cuesta el taller?",
  "@spam1: gana dinero aqui www.promo-rapida.com",
  "@carla: \u{1F525}\u{1F525}",
  "@dani: que bueno, gracias",
  "@eli: ¿sirve para acuarela?",
  "@fer: ¿sirve para acuarela?",
  "@gabi: sirve para acuarela?",
  "@hugo: no estoy de acuerdo, a mí cobrar anticipo me espantó a dos clientes buenos",
].join("\n");

test("«quiero la guia!!» con --palabra GUIA cae en palabra-clave y «guiarme» no", () => {
  const r = monton(PEGADO, { palabra: "GUIA" });
  assert.equal(r.find((c) => c.usuario === "@ana.pinta").monton, "palabra-clave");
  assert.notEqual(r.find((c) => c.usuario === "@beto").monton, "palabra-clave");
});

test("un texto con enlace cae en ruido; uno de solo emojis y uno corto, en aplauso; con pregunta, candidato a duda", () => {
  const r = monton(PEGADO, { palabra: "GUIA" });
  assert.equal(r.find((c) => c.usuario === "@spam1").monton, "ruido");
  assert.equal(r.find((c) => c.usuario === "@carla").monton, "aplauso");
  assert.equal(r.find((c) => c.usuario === "@dani").monton, "aplauso");
  const beto = r.find((c) => c.usuario === "@beto");
  assert.equal(beto.monton, null);
  assert.equal(beto.sugerencia, "interesado", "pregunta el precio: es señal de compra antes que duda");
  const eli = r.find((c) => c.usuario === "@eli");
  assert.equal(eli.sugerencia, "duda");
  assert.equal(r.find((c) => c.usuario === "@hugo").monton, null);
});

test("el mismo texto largo de 3 usuarios distintos es ruido; tres «gracias» no", () => {
  const bot = ["@a: excelente contenido amigo visita mi perfil ya", "@b: excelente contenido amigo visita mi perfil ya", "@c: excelente contenido amigo visita mi perfil ya", "@d: gracias", "@e: gracias", "@f: gracias"].join("\n");
  const r = monton(bot);
  assert.ok(r.filter((c) => /excelente/.test(c.texto)).every((c) => c.monton === "ruido"));
  assert.ok(r.filter((c) => c.texto === "gracias").every((c) => c.monton === "aplauso"));
});

test("dudas repetidas 3 veces o más y duplicados del mismo usuario unidos", () => {
  const conDup = PEGADO + "\n@eli: ¿sirve para acuarela?";
  const r = resumir(monton(conDup));
  assert.equal(r.dudas_repetidas.length, 1);
  assert.equal(r.dudas_repetidas[0].veces, 3);
  assert.deepEqual(r.duplicados_unidos, [{ id: "c6", usuario: "@eli", veces: 2 }]);
});

test("--etiquetas cambia los conteos y avisa de montones o ids que no existen", () => {
  const antes = resumir(monton(PEGADO, { palabra: "GUIA" }));
  assert.equal(antes.conteos.critica, 0);
  assert.ok(antes.conteos.sin_clasificar >= 2);
  const des = resumir(monton(PEGADO, { palabra: "GUIA" }), { c9: "critica", c2: "interesado", c99: "duda", c6: "chisme" });
  assert.equal(des.conteos.critica, 1);
  assert.equal(des.conteos.interesado, 1);
  assert.equal(des.conteos.sin_clasificar, antes.conteos.sin_clasificar - 2);
  assert.equal(des.problemas.length, 2);
});

test("CSV con comillas, comas y saltos de línea dentro del texto se lee bien", () => {
  const csv = 'usuario,texto,fecha\n@ana,"Hola, ¿cuánto cuesta? Dijiste ""desde 500""",2026-12-01\n@beto,"línea uno\nlínea dos",2026-12-02\n';
  assert.equal(leerCsv(csv).length, 3);
  const c = leerComentarios(csv);
  assert.equal(c.length, 2);
  assert.equal(c[0].texto, 'Hola, ¿cuánto cuesta? Dijiste "desde 500"');
  assert.equal(c[1].texto, "línea uno\nlínea dos");
  assert.equal(c[0].fecha, "2026-12-01");
});

test("CLI: 0 listo, 1 sin columnas reconocibles, 2 de uso, --help 0", () => {
  const r = correr(["--archivo", guardar("e.txt", PEGADO), "--palabra", "GUIA", "--json"]);
  assert.equal(r.codigo, 0);
  const j = JSON.parse(r.stdout);
  assert.equal(j.conteos["palabra-clave"], 1);
  const et = guardar("et.json", { c9: "critica" });
  assert.equal(JSON.parse(correr(["--archivo", guardar("e2.txt", PEGADO), "--etiquetas", et, "--json"]).stdout).conteos.critica, 1);
  assert.equal(correr(["--archivo", guardar("raro.csv", "nombre,edad\nana,3\n")]).codigo, 1);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--nada"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});

test("lo corto no es aplauso por ser corto: interesados y críticas quedan sin clasificar con su sugerencia", () => {
  const lineas = ["@a: precio", "@b: info", "@c: me interesa", "@d: quiero uno", "@e: qué asco", "@f: pura estafa", "@g: \u{1F44E}", "@h: jaja", "@i: ok"].join("\n");
  const r = monton(lineas);
  const por = (u) => r.find((c) => c.usuario === u);
  for (const u of ["@a", "@b", "@c", "@d"]) { assert.equal(por(u).monton, null, u); assert.equal(por(u).sugerencia, "interesado", u); }
  for (const u of ["@e", "@f", "@g"]) { assert.equal(por(u).monton, null, u); assert.equal(por(u).sugerencia, "critica", u); }
  for (const u of ["@h", "@i"]) { assert.equal(por(u).monton, null, u); assert.equal(por(u).sugerencia, undefined, u); }
  const res = resumir(r);
  assert.equal(res.conteos.aplauso, 0);
  assert.equal(res.conteos.sin_clasificar, 9);
});

test("aplauso solo con emojis positivos o la lista cerrada de agradecimientos", () => {
  const r = monton(["@a: \u{1F525}\u{1F525}", "@b: mil gracias \u{2764}\u{FE0F}", "@c: gracias por la info", "@d: me encantaaa", "@e: \u{1F525}\u{1F44E}"].join("\n"));
  const por = (u) => r.find((c) => c.usuario === u).monton;
  assert.equal(por("@a"), "aplauso");
  assert.equal(por("@b"), "aplauso");
  assert.equal(por("@c"), "aplauso");
  assert.equal(por("@d"), "aplauso");
  assert.equal(por("@e"), null, "un emoji negativo junto a uno positivo ya no es aplauso seguro");
});

test("una línea suelta sin «@usuario:» se suma al comentario anterior y no tumba el archivo", () => {
  const c = leerComentarios("@ana: primera parte\nsigue en otra línea\n@beto: hola");
  assert.equal(c.length, 2);
  assert.equal(c[0].texto, "primera parte sigue en otra línea");
  assert.equal(c.avisos.length, 1);
  const r = correr(["--archivo", guardar("suelta.txt", "@ana: precio\nsuelta\n@beto: gracias"), "--json"]);
  assert.equal(r.codigo, 0);
  assert.equal(JSON.parse(r.stdout).problemas.length, 1);
});

test("CSV: una coma sin comillas en el texto no lo corta (la última columna se queda con el resto)", () => {
  const c = leerComentarios("usuario,texto\n@ana,sin comillas, con coma\n@beto,\"con comillas, bien\"\n");
  assert.equal(c[0].texto, "sin comillas, con coma");
  assert.equal(c[1].texto, "con comillas, bien");
});

test("un comentario largo que solo menciona la palabra clave no se va a palabra-clave por código", () => {
  const r = monton("@ana: GUIA porfa\n@luis: la guia de ayer no me sirvió para nada, puros consejos que ya sabía todo el mundo", { palabra: "GUIA" });
  assert.equal(r.find((c) => c.usuario === "@ana").monton, "palabra-clave");
  const luis = r.find((c) => c.usuario === "@luis");
  assert.equal(luis.monton, null);
  assert.equal(luis.sugerencia, "palabra-clave");
});
