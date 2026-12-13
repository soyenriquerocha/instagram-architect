// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// _texto.mjs: vectores de sílabas, números dichos, frases, marcadores concretos y pedidos; y que cada copia del
// archivo en las skills que lo usan sea idéntica byte a byte a la canónica (skills/reel/scripts/_texto.mjs).
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import {
  sinAcentos, palabras, frases, silabas, numeroEnPalabras, silabasDe, marcadoresConcretos, pedidos,
} from "../skills/reel/scripts/_texto.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const CANONICO = path.join(RAIZ, "skills", "reel", "scripts", "_texto.mjs");
// Las cinco skills que usan _texto.mjs. humanizar la arma otro grupo: se compara cuando su copia ya existe.
const COPIAS = ["reel", "caption", "responder", "mensajes", "humanizar"];
const DEL_GRUPO_A = ["reel", "caption", "responder", "mensajes"];

test("silabas: vectores del español (diptongos, hiatos, qu/gu mudas, y final, préstamos)", () => {
  const v = { perdí: 2, clientes: 2, anticipo: 4, día: 2, país: 2, aéreo: 4, queso: 2, guitarra: 3, pingüino: 3,
    muy: 1, ciudad: 2, leer: 2, poeta: 3, búho: 2, ahora: 3, prohíbe: 3, construir: 2, baúl: 2, reel: 1 };
  for (const [w, n] of Object.entries(v)) assert.equal(silabas(w), n, `«${w}» debería tener ${n} sílabas`);
});

test("silabasDe lee los números como se dicen", () => {
  assert.equal(silabasDe("Perdí 3 clientes por no cobrar anticipo"), 13);
  assert.equal(silabasDe("12,500 pesos"), silabasDe("doce mil quinientos pesos"));
  assert.equal(silabasDe("40%"), silabasDe("cuarenta por ciento"));
});

test("numeroEnPalabras", () => {
  assert.equal(numeroEnPalabras(12500), "doce mil quinientos");
  assert.equal(numeroEnPalabras(21000), "veintiún mil");
  assert.equal(numeroEnPalabras(100), "cien");
  assert.equal(numeroEnPalabras(1500000), "un millón quinientos mil");
  assert.equal(numeroEnPalabras(1e9), null);
});

test("sinAcentos conserva la ñ; palabras y frases", () => {
  assert.equal(sinAcentos("Ñandú PINGÜINO Acción"), "ñandu pinguino accion");
  assert.deepEqual(palabras("Cobré 12,500 pesos."), ["Cobré", "12,500", "pesos"]);
  assert.deepEqual(frases("¿Por qué? Cobré 12,500 pesos. Yo crecí con 3.\nOtra"), ["Por qué", "Cobré 12,500 pesos", "Yo crecí con 3", "Otra"]);
});

test("marcadoresConcretos distingue cifra, dinero, tiempo, porcentaje, nombre propio y cita", () => {
  const tipos = marcadoresConcretos('Cobré 12,500 pesos en 3 días con Ana. Subí 40% y "funcionó" 7 veces').map((m) => m.tipo);
  assert.deepEqual(tipos, ["dinero", "tiempo", "nombre-propio", "porcentaje", "cifra", "cita"]);
  assert.deepEqual(marcadoresConcretos("Así organizo mi semana."), []);
});

test("pedidos: familias; una promesa de mandar por privado no es pedir un mensaje", () => {
  assert.deepEqual(pedidos("Comenta GUIA y te la mando por privado.").map((p) => p.familia), ["comentar"]);
  assert.deepEqual(pedidos("Guárdalo y compártelo con tu socia").map((p) => p.familia), ["guardar", "compartir"]);
  assert.deepEqual(pedidos("Escríbeme por DM").map((p) => p.familia), ["mensaje"]);
  assert.deepEqual(pedidos("Link en la bio").map((p) => p.familia), ["enlace"]);
  assert.deepEqual(pedidos("Hoy hablamos de precios."), []);
});

test("las copias de _texto.mjs son idénticas a la canónica", () => {
  const canon = fs.readFileSync(CANONICO);
  for (const s of COPIAS) {
    const ruta = path.join(RAIZ, "skills", s, "scripts", "_texto.mjs");
    if (!fs.existsSync(ruta)) {
      assert.ok(!DEL_GRUPO_A.includes(s), `falta la copia de _texto.mjs en skills/${s}/scripts/`);
      continue;
    }
    assert.ok(canon.equals(fs.readFileSync(ruta)), `skills/${s}/scripts/_texto.mjs no es igual a la de reel`);
  }
});
