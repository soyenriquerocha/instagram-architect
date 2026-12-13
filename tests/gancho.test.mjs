// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// reel/scripts/gancho.mjs: los 13 ganchos de referencia caen en su veredicto, los 18 ejemplos del catálogo salen «listo», los frenos se nombran, la memoria
// cambia pesos y umbral, el catálogo trae los 18 patrones y cada ejemplo se clasifica en su id.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { puntuar, cargarTension, cargarPatrones, clasificar, normalizarPesos } from "../skills/reel/scripts/gancho.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SCRIPT = path.join(RAIZ, "skills", "reel", "scripts", "gancho.mjs");
const correr = (args, input) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: "utf8", input: input ?? "" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};
const esTension = cargarTension();
const cat = cargarPatrones();
const p = (g, extra = {}) => puntuar(g, { esTension, detectores: cat.detectores, ...extra });

const IDS = ["cifra-al-frente", "antes-despues", "cuenta-corta", "error-propio", "error-ajeno", "por-poco",
  "contra-consejo", "mito", "postura", "en-medio", "dialogo", "objeto", "pregunta-directa", "pregunta-de-cliente",
  "adivina", "atajo", "plantilla", "advertencia"];

const CASOS = [
  ["listo", "Perdí tres clientes en un mes por no cobrar anticipo."],
  ["listo", "¿Por qué tu reel se muere a los 3 segundos?"],
  ["listo", "Deja de publicar diario: yo crecí con 3 reels a la semana."],
  ["listo", "Cobré 12,500 pesos por un logo y casi quiebro."],
  ["listo", "Subí mis precios 40% y no perdí ni un cliente."],
  ["pulir", "Tres errores que cometes al cobrar."],
  ["pulir", "Mi semana de contenido en 4 horas."],
  ["pulir", "Cómo cobrar más sin perder clientes."],
  ["rehacer", "Así organizo mi semana de contenido."],
  ["rehacer", "Tips para emprendedores."],
  ["rehacer", "Hola a todos, en este video les voy a hablar de marketing."],
  ["rehacer", "No vas a creer este truco increíble, sígueme para más."],
  ["rehacer", "El marketing digital es muy importante para las empresas."],
];

test("los 13 ganchos de referencia caen en su veredicto", () => {
  for (const [esperado, g] of CASOS) {
    const r = p(g);
    assert.equal(r.veredicto, esperado, `«${g}» dio ${r.veredicto} (${r.puntaje}) ${JSON.stringify(r.senales)}`);
  }
});

test("los 18 ejemplos del catálogo salen «listo» (el puntuador no contradice su catálogo)", () => {
  assert.equal(cat.patrones.length, 18);
  for (const x of cat.patrones) {
    const r = p(x.ejemplo);
    assert.equal(r.veredicto, "listo", `ejemplo de ${x.id} «${x.ejemplo}» dio ${r.veredicto} (${r.puntaje}) ${JSON.stringify(r.senales)}`);
  }
});

test("el tope solo llega con dos señales rotas; una sola rota bloquea «listo» sin hundir el puntaje", () => {
  const unaRota = p("Perdí tres clientes en un mes por no cobrar anticipo porque sí.");
  assert.ok(unaRota.rotas.length <= 1);
  const dosRotas = p("Hola.");
  assert.ok(dosRotas.rotas.length >= 2, JSON.stringify(dosRotas.senales));
  assert.ok(dosRotas.puntaje <= 52);
  assert.equal(dosRotas.veredicto, "rehacer");
});

test("frases del léxico de tensión («a punto de») cuentan y mueven el arranque", () => {
  const r = p("Estuve a punto de cerrar la pastelería.");
  assert.ok(r.senales.tension >= 8, JSON.stringify(r.senales));
  assert.ok(r.senales.arranque >= 9, JSON.stringify(r.senales));
});

test("los frenos se detectan por nombre y bloquean «listo»", () => {
  assert.deepEqual(p("Hola a todos, en este video les voy a hablar de marketing.").frenos.map((f) => f.id), ["saludo", "preambulo"]);
  assert.deepEqual(p("No vas a creer este truco increíble, sígueme para más.").frenos.map((f) => f.id).sort(), ["anzuelo-vacio", "pide-antes-de-dar"]);
  assert.ok(p("Gana 50,000 pesos sin esfuerzo en 30 días.").frenos.some((f) => f.id === "promesa-garantizada"));
  assert.ok(p("PERDÍ TRES CLIENTES EN UN MES").frenos.some((f) => f.id === "todo-mayusculas"));
  const conArroba = p("Perdí tres clientes en un mes por no cobrar anticipo @ana");
  assert.ok(conArroba.frenos.some((f) => f.id === "etiqueta-o-arroba"));
  assert.notEqual(conArroba.veredicto, "listo");
});

test("--memoria con pesos cambia el orden y el umbral cambia el veredicto", () => {
  const a = "Mi semana de contenido en 4 horas.";
  const b = "Tres errores que cometes al cobrar.";
  assert.ok(p(b).puntaje > p(a).puntaje);
  const pesos = normalizarPesos({ concreto: 60, tension: 0, destinatario: 40 });
  assert.equal(Math.round(Object.values(pesos).reduce((x, y) => x + y, 0)), 100);
  assert.ok(p(a, { pesos }).puntaje > p(b, { pesos }).puntaje, "con más peso a concreto y destinatario, «Mi semana… 4 horas» debe pasar adelante");
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gancho-"));
  const mem = path.join(dir, "ganchos.json");
  fs.writeFileSync(mem, JSON.stringify({ version: 1, silabas_por_segundo: null, umbral_listo: 85, pesos: {}, patrones: {} }));
  const r = correr(["--texto", "Subí mis precios 40% y no perdí ni un cliente.", "--memoria", mem, "--json"]);
  const j = JSON.parse(r.stdout);
  assert.equal(j.umbral_listo, 85);
  assert.equal(j.ganchos[0].veredicto, "pulir");
  assert.equal(r.codigo, 1);
});

test("el catálogo trae los 18 patrones y cada ejemplo se clasifica en su id", () => {
  const ids = cat.patrones.map((x) => x.id);
  assert.deepEqual([...ids].sort(), [...IDS].sort());
  for (const x of cat.patrones) {
    for (const campo of ["familia", "idea", "esqueleto", "sirve_para", "trampa", "detector", "ejemplo"]) assert.ok(x[campo], `${x.id} sin ${campo}`);
    assert.equal(clasificar(x.ejemplo, cat.detectores), x.id, `el ejemplo de ${x.id} se clasificó mal`);
  }
  assert.equal(clasificar("Tips para emprendedores.", cat.detectores), "otro");
});

test("CLI: --json válido, salida 0 si el mejor está listo, 1 si no, 2 sin ganchos, --help 0", () => {
  const r = correr(["--texto", "Tips para emprendedores.", "--texto", "Perdí tres clientes en un mes por no cobrar anticipo.", "--json"]);
  assert.equal(r.codigo, 0);
  const j = JSON.parse(r.stdout);
  assert.equal(j.veredicto_mejor, "listo");
  assert.equal(j.ganchos.length, 2);
  assert.equal(correr(["--texto", "Tips para emprendedores."]).codigo, 1);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(["--rara"]).codigo, 2);
  assert.equal(correr(["--texto", ""]).codigo, 2, "un --texto vacío es error de uso, no un gancho que puntuar");
  assert.equal(correr(["--texto", "   "]).codigo, 2);
  assert.equal(correr(["--help"]).codigo, 0);
  const porStdin = correr(["--json"], "# notas\n1. Tips para emprendedores.\n- ¿Por qué tu reel se muere a los 3 segundos?\n");
  assert.equal(JSON.parse(porStdin.stdout).ganchos.length, 2);
});

test("--memoria que no es un objeto (null, [], texto) avisa y usa los valores de fábrica, sin traza de Node", () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), "gancho-mala-"));
  const base = JSON.parse(correr(["--texto", "Subí mis precios 40% y no perdí ni un cliente.", "--json"]).stdout);
  for (const [nombre, contenido] of [["null.json", "null"], ["lista.json", "[]"], ["texto.json", "\"x\""]]) {
    const mem = path.join(dir, nombre);
    fs.writeFileSync(mem, contenido);
    const r = correr(["--texto", "Subí mis precios 40% y no perdí ni un cliente.", "--memoria", mem, "--json"]);
    assert.doesNotMatch(r.stderr, /TypeError|at file:/, nombre);
    assert.ok(r.codigo === 0 || r.codigo === 1, `${nombre}: salió ${r.codigo}`);
    const j = JSON.parse(r.stdout);
    assert.equal(j.umbral_listo, base.umbral_listo, nombre);
    assert.equal(j.ganchos[0].puntaje, base.ganchos[0].puntaje, nombre);
    assert.ok(JSON.stringify(j).includes("no es un objeto JSON"), `${nombre}: falta el aviso`);
  }
});
