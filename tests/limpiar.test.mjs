// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// humanizar/limpiar.mjs: invisibles y rayas fuera, muletillas que se van con su coma y dejan la mayúscula, enlaces
// intactos, permitidas y vetadas de la memoria, estructuras marcadas con su línea y el léxico que carga entero.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { limpiar } from '../skills/humanizar/scripts/limpiar.mjs';
import { cargarLexico, MINIMOS } from '../skills/humanizar/scripts/_lexico.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'humanizar', 'scripts', 'limpiar.mjs');
const LEXICO = path.join(RAIZ, 'skills', 'humanizar', 'assets', 'lexico.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'limpiar-'));
const archivo = (nombre, texto) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, texto);
  return r;
};
const correr = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input });

test('--help sale con 0; opción rara, texto vacío y sin argumentos salen con 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr(['--rara']).status, 2);
  assert.equal(correr([], '').status, 2);
  assert.equal(correr(['--archivo', path.join(tmp, 'no-existe.txt')]).status, 2);
});

test('espacio de ancho cero y raya de inciso: sale limpio (0) y sin huellas', () => {
  const f = archivo('huella.txt', 'Mi taller​ — el de los sábados — empieza a las 10.');
  const r = correr(['--archivo', f, '--json']);
  assert.equal(r.status, 0, r.stdout);
  const j = JSON.parse(r.stdout);
  assert.equal(j.texto, 'Mi taller, el de los sábados, empieza a las 10.');
  assert.ok(!/[​—]/.test(j.texto));
  assert.deepEqual(j.cambios.filter((c) => c.pasada !== 3).map((c) => c.id).sort(), ['invisibles', 'raya-de-inciso']);
});

test('«Sin lugar a dudas, cabe destacar que…» pierde las dos muletillas y conserva la mayúscula', () => {
  const r = limpiar('Sin lugar a dudas, cabe destacar que el pan de muerto se acaba antes de las 9.');
  assert.equal(r.texto, 'El pan de muerto se acaba antes de las 9.');
  assert.equal(r.cambios.filter((c) => c.pasada === 3).length, 2);
});

test('muletilla con cambio respeta la mayúscula: «Hoy más que nunca» → «Hoy»; «al final del día» → «al final»', () => {
  const r = limpiar('Hoy más que nunca vendemos por mensaje, y al final del día eso cuenta.');
  assert.equal(r.texto, 'Hoy vendemos por mensaje, y al final eso cuenta.');
});

test('una URL, una arroba o una cita con «potenciar» dentro no se tocan ni se marcan', () => {
  const r = limpiar('Mira https://ejemplo.mx/potenciar-ventas y a @potenciar_ya. Ella dijo «sin lugar a dudas».');
  assert.match(r.texto, /https:\/\/ejemplo\.mx\/potenciar-ventas/);
  assert.match(r.texto, /@potenciar_ya/);
  assert.match(r.texto, /«sin lugar a dudas»/);
  assert.equal(r.marcas.length, 0, JSON.stringify(r.marcas));
});

test('memoria: una palabra en «permitidas» no se marca y una en «vetadas» sí', () => {
  const mem = archivo('lexico-persona.json', JSON.stringify({ version: 1, permitidas: ['impulsar'], vetadas: ['emprendedora'], comillas: 'igual' }));
  const sin = limpiar('Quiero impulsar mi taller de cerámica.');
  assert.ok(sin.marcas.some((m) => m.texto === 'impulsar'));
  const con = limpiar('Quiero impulsar mi taller de cerámica. Soy emprendedora.', { memoria: mem });
  assert.ok(!con.marcas.some((m) => m.texto === 'impulsar'));
  assert.ok(con.marcas.some((m) => m.id === 'vetada' && m.texto === 'emprendedora'));
});

test('comillas: rectas por defecto; «igual» en la memoria no las toca; «angulares» las cambia a « »', () => {
  assert.equal(limpiar('Me dijo “ya voy” y no llegó.').texto, 'Me dijo "ya voy" y no llegó.');
  const igual = archivo('igual.json', JSON.stringify({ comillas: 'igual' }));
  assert.equal(limpiar('Me dijo “ya voy” y no llegó.', { memoria: igual }).texto, 'Me dijo “ya voy” y no llegó.');
  const ang = archivo('ang.json', JSON.stringify({ comillas: 'angulares' }));
  assert.equal(limpiar('Me dijo “ya voy” y no llegó.', { memoria: ang }).texto, 'Me dijo «ya voy» y no llegó.');
});

test('no-solo-sino se marca con su línea, sin reescribir, y la salida es 1', () => {
  const f = archivo('estructura.txt', 'Primera línea normal.\nNo se trata solo de vender, sino de que vuelvan.');
  const r = correr(['--archivo', f, '--json']);
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  const m = j.marcas.find((x) => x.id === 'no-solo-sino');
  assert.ok(m, JSON.stringify(j.marcas));
  assert.equal(m.linea, 2);
  assert.match(j.texto, /No se trata solo de vender, sino de que vuelvan\./);
});

test('emojis compuestos conservan su unión; --salida escribe el archivo; lee de la entrada estándar', () => {
  const familia = '👩‍👩‍👧';
  const salida = path.join(tmp, 'limpio.txt');
  const r = correr(['--salida', salida, '--solo-reporte'], `Hoy vino ${familia} a la tienda.`);
  assert.equal(r.status, 0, r.stdout);
  assert.equal(fs.readFileSync(salida, 'utf8'), `Hoy vino ${familia} a la tienda.`);
  assert.ok(!r.stdout.includes('--- texto limpio ---'));
});

test('el léxico carga, cada regex compila y cumple los tamaños mínimos', () => {
  const lex = cargarLexico(LEXICO);
  assert.ok(lex.muletillas.length >= MINIMOS.muletillas);
  assert.ok(lex.palabras.length >= MINIMOS.palabras);
  assert.ok(lex.estructuras.length >= MINIMOS.estructuras);
  assert.equal(new Set(lex.estructuras.map((e) => e.id)).size, lex.estructuras.length);
  assert.equal(new Set(lex.muletillas.map((m) => m.texto)).size, lex.muletillas.length);
  assert.ok(lex.coloquiales.length >= 20);
  assert.equal(lex.tipografia.length, 7);
  for (const m of lex.muletillas) assert.ok(m.familia && typeof m.cambio === 'string', m.texto);
  const familias = new Set(lex.muletillas.map((m) => m.familia));
  assert.equal(familias.size, 7);
});

test('un léxico recortado o con una regex rota sale con 2', () => {
  const corto = archivo('corto.json', JSON.stringify({ muletillas: [], palabras: [], estructuras: [] }));
  assert.equal(correr(['--lexico', corto], 'hola').status, 2);
  const lex = JSON.parse(fs.readFileSync(LEXICO, 'utf8'));
  lex.estructuras[0].patron = '([';
  const roto = archivo('roto.json', JSON.stringify(lex));
  assert.equal(correr(['--lexico', roto], 'hola').status, 2);
});

test("la raya de diálogo no se toca; la de inciso en prosa sí", async () => {
  const { arreglarTipografia } = await import("../skills/humanizar/scripts/_lexico.mjs");
  const dialogo = "—Hola —dijo Ana—. ¿Vienes?";
  assert.equal(arreglarTipografia(dialogo).texto, dialogo);
  assert.equal(arreglarTipografia("Lo hice —sin querer— ayer.").texto, "Lo hice, sin querer, ayer.");
});

test("la raíz «potenci» no marca «potencial»", async () => {
  const { cargarLexico, buscarLexico } = await import("../skills/humanizar/scripts/_lexico.mjs");
  const lex = cargarLexico();
  const raices = (t) => buscarLexico(t, lex).filter((a) => a.tipo === "palabra").map((a) => a.raiz);
  assert.ok(!raices("Tu negocio tiene potencial de crecer.").includes("potenci"));
  assert.ok(raices("Vamos a potenciar tus ventas.").includes("potenci"));
});
