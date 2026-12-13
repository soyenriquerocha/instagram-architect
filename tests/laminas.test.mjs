// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// carrusel/scripts/armar-laminas.mjs y exportar-laminas.mjs: validación de estructura, largos, pedido y contraste;
// texto escapado; negativa a recursos de internet; lector de cabecera PNG; captura real solo si hay Chrome.
import { test } from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import { validar, contraste, escapar } from "../skills/carrusel/scripts/armar-laminas.mjs";
import { medidasPng, recursosRemotos, idsDeLaminas, buscarChrome, chromeDelEnv, etiquetasPeligrosas } from "../skills/carrusel/scripts/exportar-laminas.mjs";

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ARMAR = path.join(RAIZ, "skills", "carrusel", "scripts", "armar-laminas.mjs");
const EXPORTAR = path.join(RAIZ, "skills", "carrusel", "scripts", "exportar-laminas.mjs");
const dir = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-"));
const guardar = (nombre, contenido) => { const r = path.join(dir, nombre); fs.writeFileSync(r, typeof contenido === "string" ? contenido : JSON.stringify(contenido)); return r; };
const correr = (script, args) => {
  const r = spawnSync(process.execPath, [script, ...args], { encoding: "utf8" });
  return { codigo: r.status, stdout: r.stdout, stderr: r.stderr };
};

const siete = () => ({
  usuario: "@vivero.lunes",
  colores: { fondo: "#FAFAF7", texto: "#141414", acento: "#2F6B3A" },
  fuente: "sistema",
  laminas: [
    { tipo: "portada", titular: "Plantas de interior en invierno", bajada: "Lo que cambio en mi vivero cuando baja la luz" },
    { tipo: "porque", texto: "En invierno se mueren más plantas por exceso de agua que por frío." },
    { tipo: "paso", titular: "Riega la mitad", cuerpo: "Con menos luz la tierra tarda el doble en secarse. Mete un dedo: si está húmeda a 2 cm, espera." },
    { tipo: "paso", titular: "Acércalas a la ventana", cuerpo: "A un metro de la ventana reciben la mitad de luz que pegadas al vidrio." },
    { tipo: "paso", titular: "Nada de abono", cuerpo: "La planta casi no crece en estos meses; el abono se queda en la tierra y quema raíces." },
    { tipo: "resumen", lista: ["Riega la mitad", "Más cerca de la ventana", "Sin abono hasta marzo"] },
    { tipo: "cierre", titular: "¿Cuál vas a cambiar hoy?", pedido: "Comenta PLANTA y te paso mi calendario de riego" },
  ],
});

test("armar con 7 láminas válidas sale 0 y el HTML tiene 7 section", () => {
  const salida = path.join(dir, "ok", "laminas.html");
  const r = correr(ARMAR, ["--datos", guardar("ok.json", siete()), "--salida", salida, "--json"]);
  assert.equal(r.codigo, 0, r.stdout);
  const html = fs.readFileSync(salida, "utf8");
  assert.equal((html.match(/<section class="lamina/g) || []).length, 7);
  assert.deepEqual(idsDeLaminas(html), ["l1", "l2", "l3", "l4", "l5", "l6", "l7"]);
  assert.match(html, /3\/7/);
  assert.equal(recursosRemotos(html).length, 0, "la plantilla no debe pedir nada a internet");
  assert.ok(!/<script/i.test(html), "el HTML no lleva scripts");
});

test("4 láminas, sin resumen, titular de 60 caracteres o gris claro sobre blanco salen 1 nombrando el problema", () => {
  const cuatro = siete(); cuatro.laminas = [cuatro.laminas[0], cuatro.laminas[2], cuatro.laminas[5], cuatro.laminas[6]];
  const sinResumen = siete(); sinResumen.laminas.splice(5, 1);
  const titularLargo = siete(); titularLargo.laminas[2].titular = "Riega la mitad de lo que regabas durante todo el verano ya";
  const gris = siete(); gris.colores = { fondo: "#FFFFFF", texto: "#CCCCCC", acento: "#2F6B3A" };
  const casos = [[cuatro, /4 láminas/], [sinResumen, /resumen/], [titularLargo, /titular.*caracteres/], [gris, /Contraste texto\/fondo/]];
  for (const [datos, re] of casos) {
    const r = correr(ARMAR, ["--datos", guardar("mal.json", datos), "--salida", path.join(dir, "mal.html"), "--json"]);
    assert.equal(r.codigo, 1);
    const j = JSON.parse(r.stdout);
    assert.ok(j.problemas.some((p) => re.test(p)), `esperaba ${re} en ${JSON.stringify(j.problemas)}`);
  }
  assert.ok(!fs.existsSync(path.join(dir, "mal.html")), "con problemas no se escribe nada");
});

test("validar: un pedido fuera del cierre, usuario sin @, color mal escrito, fuente de internet", () => {
  const pide = siete(); pide.laminas[3].cuerpo = "Guárdalo para el invierno.";
  assert.ok(validar(pide).some((p) => /pide algo/.test(p)));
  const sinArroba = siete(); sinArroba.usuario = "vivero lunes";
  assert.ok(validar(sinArroba).some((p) => /usuario/.test(p)));
  const color = siete(); color.colores.acento = "verde";
  assert.ok(validar(color).some((p) => /#RRGGBB/.test(p)));
  const fuente = siete(); fuente.fuente = "https://fonts.example.com/x.woff2";
  assert.ok(validar(fuente).some((p) => /internet/.test(p)));
  assert.ok(validar(siete(), { laminasMax: 6 }).some((p) => /de 5 a 6/.test(p)));
  assert.deepEqual(validar(siete()), []);
});

test("el texto con <script> sale escapado; el contraste sigue la fórmula de WCAG", () => {
  const d = siete(); d.laminas[0].bajada = "<script>alert(1)</script>";
  const salida = path.join(dir, "esc.html");
  assert.equal(correr(ARMAR, ["--datos", guardar("esc.json", d), "--salida", salida]).codigo, 0);
  const html = fs.readFileSync(salida, "utf8");
  assert.ok(html.includes("&lt;script&gt;alert(1)&lt;/script&gt;"));
  assert.ok(!html.includes("<script>alert"));
  assert.equal(escapar(`"a" & 'b'`), "&quot;a&quot; &amp; &#39;b&#39;");
  assert.equal(Math.round(contraste("#000000", "#FFFFFF")), 21);
  assert.ok(contraste("#CCCCCC", "#FFFFFF") < 4.5);
});

test("exportar se niega con un HTML que trae https:// (salida 1) y sin láminas", () => {
  const remoto = guardar("remoto.html", '<link href="https://fonts.example.com/css"><section class="lamina" id="l1"></section>');
  const r = correr(EXPORTAR, ["--html", remoto, "--salida", path.join(dir, "png-remoto"), "--json"]);
  assert.equal(r.codigo, 1);
  assert.match(JSON.parse(r.stdout).problemas[0], /internet/);
  assert.equal(recursosRemotos("<div style=\"background:url('https://x.com/a.png')\"></div>").length, 1);
  const vacio = guardar("vacio.html", "<p>nada</p>");
  assert.equal(correr(EXPORTAR, ["--html", vacio, "--salida", path.join(dir, "png-vacio")]).codigo, 1);
});

test("lector de cabecera PNG con un PNG mínimo hecho aquí", () => {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(1080, 0); ihdr.writeUInt32BE(1350, 4); ihdr[8] = 8; ihdr[9] = 2;
  const png = Buffer.concat([Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]), Buffer.from([0, 0, 0, 13]), Buffer.from("IHDR"), ihdr, Buffer.alloc(4)]);
  assert.deepEqual(medidasPng(png), { ancho: 1080, alto: 1350 });
  assert.equal(medidasPng(Buffer.from("no soy un png, soy texto plano")), null);
});

test("errores de uso: sin argumentos 2, opción rara 2, --escala 3 es 2; --help 0", () => {
  for (const s of [ARMAR, EXPORTAR]) {
    assert.equal(correr(s, []).codigo, 2);
    assert.equal(correr(s, ["--nada"]).codigo, 2);
    assert.equal(correr(s, ["--help"]).codigo, 0);
  }
  const html = guardar("e.html", '<section class="lamina" id="l1"></section>');
  assert.equal(correr(EXPORTAR, ["--html", html, "--salida", dir, "--escala", "3"]).codigo, 2);
});

test("captura real: un PNG de 1080×1350 por lámina (se salta si no hay Chrome)", (t) => {
  if (!buscarChrome()) { t.skip("no hay Chrome en esta computadora"); return; }
  const d = siete();
  d.laminas = [d.laminas[0], d.laminas[2], d.laminas[3], d.laminas[5], d.laminas[6]];
  const html = path.join(dir, "real", "laminas.html");
  assert.equal(correr(ARMAR, ["--datos", guardar("real.json", d), "--salida", html]).codigo, 0);
  const r = correr(EXPORTAR, ["--html", html, "--salida", path.join(dir, "real", "png"), "--json"]);
  assert.equal(r.codigo, 0, r.stdout + r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.archivos.length, 5);
  for (const a of j.archivos) assert.deepEqual(medidasPng(fs.readFileSync(a.archivo)), { ancho: 1080, alto: 1350 });
});

test("exportar-laminas rechaza lo que carga o navega solo: meta refresh, script, iframe, srcset remoto", () => {
  const SCRIPT_EXP = path.join(path.resolve(path.dirname(fileURLToPath(import.meta.url)), ".."), "skills", "carrusel", "scripts", "exportar-laminas.mjs");
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-peligro-"));
  const casos = {
    refresh: '<meta http-equiv="refresh" content="0;url=https://www.instagram.com/">',
    script: "<script>fetch('https://ejemplo.com/x')</script>",
    iframe: '<iframe src="lamina2.html"></iframe>',
    srcset: '<img srcset="https://ejemplo.com/a.png 1x, b.png 2x">',
  };
  for (const [nombre, trozo] of Object.entries(casos)) {
    const html = `<!doctype html><html><head>${trozo}</head><body><section class="lamina" id="l1">x</section></body></html>`;
    assert.ok(etiquetasPeligrosas(html).length > 0, nombre);
    const archivo = path.join(tmp, nombre + ".html");
    fs.writeFileSync(archivo, html);
    for (const extra of [[], ["--permitir-red"]]) {
      const r = spawnSync(process.execPath, [SCRIPT_EXP, "--html", archivo, "--salida", path.join(tmp, "png"), "--json", ...extra], { encoding: "utf8" });
      assert.equal(r.status, 1, `${nombre} ${extra.join(" ")}: ${r.stdout}`);
    }
  }
  assert.ok(recursosRemotos(casos.srcset).includes("https://ejemplo.com/a.png"));
  assert.deepEqual(etiquetasPeligrosas('<section class="lamina" id="l1"><p>hola</p></section>'), []);
});

test("CHROME_PATH del .env del proyecto: se lee solo esa línea y buscarChrome la usa", () => {
  const proy = fs.mkdtempSync(path.join(os.tmpdir(), "laminas-env-"));
  const falso = path.join(proy, "mi chrome");
  fs.writeFileSync(falso, "");
  assert.equal(chromeDelEnv(proy), null, "sin .env no hay ruta");
  fs.writeFileSync(path.join(proy, ".env"), `ZERNIO_API_KEY=secreta\nexport CHROME_PATH="${falso}"\nOTRA=1\n`);
  assert.equal(chromeDelEnv(proy), falso);
  assert.equal(buscarChrome(null, {}, proy), falso);
  fs.writeFileSync(path.join(proy, ".env"), "ZERNIO_API_KEY=secreta\nCHROME_PATH=\n");
  assert.equal(chromeDelEnv(proy), null, "vacía cuenta como no puesta");
});

test("un JSON que es null, [] o un texto se rechaza con mensaje claro, sin traza de Node", () => {
  for (const [nombre, contenido] of [["null.json", "null"], ["lista.json", "[]"], ["texto.json", "\"x\""]]) {
    const r = correr(ARMAR, ["--datos", guardar(nombre, contenido), "--salida", path.join(dir, `${nombre}.html`), "--json"]);
    assert.equal(r.codigo, 1, nombre);
    assert.doesNotMatch(r.stderr, /TypeError|at file:/, nombre);
    const j = JSON.parse(r.stdout);
    assert.equal(j.ok, false, nombre);
    assert.equal(j.laminas, 0, nombre);
    assert.ok(j.problemas.length, nombre);
  }
});
