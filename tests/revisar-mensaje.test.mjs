// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// mensajes/scripts/revisar-mensaje.mjs: largo, una pregunta, enlace solo en entrega, motivo obligatorio, huecos,
// venta en el primer contacto y envío en masa.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { revisar, leerMensaje } from "../skills/mensajes/scripts/revisar-mensaje.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "mensajes", "scripts", "revisar-mensaje.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "mensajes-"));
const guardar = (n, d) => { const r = path.join(dir, n); fs.writeFileSync(r, d); return r; };
const correr = (args, input) => { const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", input: input ?? "" }); return { codigo: r.status, stdout: r.stdout }; };
const falla = (r, id) => r.revisiones.find((x) => x.id === id).nivel === "falla";

const BUENO = `Para: @cafe.de.olla
Motivo: respondieron dos de mis historias sobre el taller de latte art

¡Hola! Vi que en su barra ya usan leche de avena para el arte latte. Estoy armando un taller de 2 horas y me encantaría hacerlo en su espacio. ¿Les late platicarlo?`;

const ENTREGA = `Para: @ana.pinta
Motivo: comentó GUIA en el reel del 10 de diciembre

¡Aquí está la guía que pediste! https://ejemplo.com/guia-acuarela
¿Con qué técnica vas a empezar?`;

test("un mensaje bueno sale 0", () => {
  const r = correr(["--archivo", guardar("bueno.md", BUENO), "--situacion", "acercamiento", "--json"]);
  assert.equal(r.codigo, 0, r.stdout);
  assert.equal(JSON.parse(r.stdout).veredicto, "listo");
});

test("60 palabras fallan en el primer mensaje; un seguimiento tiene otro tope", () => {
  const largo = BUENO.replace("¿Les late platicarlo?", "Tengo muchas ideas para el taller, desde la técnica básica de corazón hasta figuras más difíciles que requieren práctica, y también podríamos sumar una cata. ¿Les late platicarlo?");
  assert.ok(falla(revisar(largo, { situacion: "acercamiento" }), "largo"));
  const n = revisar(largo, { situacion: "colaboracion" }).palabras;
  assert.ok(n > 45 && n <= 70, `${n} palabras`);
  assert.ok(!falla(revisar(largo, { situacion: "colaboracion" }), "largo"), "una colaboración admite hasta 70");
  const seg = "Para: @cafe.de.olla\nMotivo: no contestaron el primero\n\n" + "palabra ".repeat(31);
  assert.ok(falla(revisar(seg, { situacion: "acercamiento", seguimiento: 1 }), "largo"));
});

test("dos preguntas fallan", () => {
  assert.ok(falla(revisar(BUENO.replace("¿Les late platicarlo?", "¿Les late? ¿Cuándo pueden?"), { situacion: "acercamiento" }), "una-pregunta"));
});

test("URL en acercamiento falla y en entrega pasa", () => {
  const conUrl = BUENO.replace("¿Les late platicarlo?", "Mira www.mitaller.com ¿Les late?");
  assert.ok(falla(revisar(conUrl, { situacion: "acercamiento" }), "enlace"));
  assert.ok(!falla(revisar(ENTREGA, { situacion: "entrega" }), "enlace"));
  assert.equal(revisar(ENTREGA, { situacion: "entrega" }).fallas, 0);
});

test("sin «Motivo:» falla; «Motivo: nada» también", () => {
  assert.ok(falla(revisar(BUENO.replace(/^Motivo:.*\n/m, ""), { situacion: "acercamiento" }), "motivo"));
  assert.ok(falla(revisar(BUENO.replace(/^Motivo:.*$/m, "Motivo: nada"), { situacion: "acercamiento" }), "motivo"));
});

test("«Para: lista de 200» falla por masa; dos arrobas también; sin Para también", () => {
  assert.ok(falla(revisar(BUENO.replace("Para: @cafe.de.olla", "Para: lista de 200"), { situacion: "acercamiento" }), "masa"));
  assert.ok(falla(revisar(BUENO.replace("Para: @cafe.de.olla", "Para: @uno, @dos"), { situacion: "acercamiento" }), "masa"));
  assert.ok(falla(revisar(BUENO.replace(/^Para:.*\n/m, ""), { situacion: "acercamiento" }), "masa"));
});

test("huecos sin llenar y venta en el primer contacto fallan; en una respuesta el precio sí va", () => {
  assert.ok(falla(revisar(BUENO.replace("¡Hola!", "¡Hola [nombre]!"), { situacion: "acercamiento" }), "plantilla"));
  const venta = BUENO.replace("¿Les late platicarlo?", "Cuesta 3,500 pesos. ¿Agendamos una llamada?");
  assert.ok(falla(revisar(venta, { situacion: "colaboracion" }), "venta-directa"));
  assert.ok(!falla(revisar(venta, { situacion: "respuesta" }), "venta-directa"));
});

test("leerMensaje separa cabecera, notas y cuerpo", () => {
  const m = leerMensaje("Para: @a\nMotivo: me escribió\n# nota interna\n\nHola, gracias por escribir.");
  assert.equal(m.cabecera.para, "@a");
  assert.equal(m.cuerpo, "Hola, gracias por escribir.");
});

test("CLI: stdin, 1 si no pasa, 2 de uso, --help 0", () => {
  assert.equal(correr(["--situacion", "entrega", "--json"], ENTREGA).codigo, 0);
  assert.equal(correr(["--situacion", "acercamiento"], ENTREGA).codigo, 1);
  assert.equal(correr(["--archivo", guardar("x.md", BUENO)]).codigo, 2);
  assert.equal(correr(["--archivo", guardar("y.md", BUENO), "--situacion", "frio"]).codigo, 2);
  assert.equal(correr(["--situacion", "entrega"]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
});

test("venta-directa atrapa la agencia y el paquete; promesas garantizadas fallan en cualquier situación", async () => {
  const { revisar, PROMESAS } = await import("../skills/mensajes/scripts/revisar-mensaje.mjs");
  const cap = await import("../skills/caption/scripts/revisar-caption.mjs");
  const msg = "Para: @lu\nMotivo: vi tu reel del pan\n\nSomos una agencia líder, te garantizo 10,000 seguidores en 30 días.";
  const r = revisar(msg, { situacion: "acercamiento" });
  const por = (id) => r.revisiones.find((x) => x.id === id).nivel;
  assert.equal(por("venta-directa"), "falla");
  assert.equal(por("promesas"), "falla");
  const resp = revisar("Para: @lu\nMotivo: preguntó por el taller\n\nClaro, con el taller tienes resultados garantizados.", { situacion: "respuesta" });
  assert.equal(resp.revisiones.find((x) => x.id === "promesas").nivel, "falla");
  assert.deepEqual(PROMESAS.map(String), cap.PROMESAS.map(String), "la lista de promesas es la misma en mensajes y caption");
});

test("venta-directa atrapa pedir la compra en imperativo; «tu compra» como sustantivo no", async () => {
  const { revisar } = await import("../skills/mensajes/scripts/revisar-mensaje.mjs");
  const conCuerpo = (c) => `Para: @mariana\nMotivo: comentó en mi reel del pan\n\n${c}`;
  const nivel = (c, situacion = "acercamiento") => revisar(conCuerpo(c), { situacion }).revisiones.find((x) => x.id === "venta-directa").nivel;
  for (const c of [
    "Hola, Mariana. Vi tu comentario. Compra mi curso hoy, te va a servir.",
    "Hola, Mariana. Cómprame el taller, te va a encantar.",
    "Hola. Inscríbete al taller del sábado.",
    "Hola. Aparta tu lugar para el taller.",
    "Hola. Adquiere la guía completa.",
    "Hola. Si te gustó, cómpralo.",
  ]) assert.equal(nivel(c), "falla", c);
  assert.equal(nivel("Hola. Inscríbete al taller del sábado.", "colaboracion"), "falla");
  assert.equal(nivel("Hola, Mariana. Vi tu comentario sobre la masa madre. ¿Qué harina usas?"), "pasa");
  assert.equal(nivel("Hola, Mariana. Gracias por tu compra de la semana pasada. ¿Cómo te fue con la receta?"), "pasa");
  assert.equal(nivel("Claro, compra el curso aquí cuando quieras.", "respuesta"), "pasa", "en una respuesta sí se puede vender");
});
