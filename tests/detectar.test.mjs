// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// humanizar/detectar.mjs: un párrafo de folleto da «suena a máquina», uno contado con cifras y preguntas da
// «suena a ti», un texto corto usa solo 3 señales, --antes/--despues muestra la mejora y --voz suma su señal.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { medir, leerVoz, PESOS } from '../skills/humanizar/scripts/detectar.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'humanizar', 'scripts', 'detectar.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'detectar-'));
const archivo = (nombre, texto) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, texto);
  return r;
};
const correr = (args, input) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8', input });

// Escrito para esta prueba: folleto de manual, con muletillas, tríadas y frases parejas.
const FOLLETO = 'En el competitivo mundo de la repostería, es fundamental potenciar tu presencia digital. Sin lugar a ' +
  'dudas, las redes sociales juegan un papel clave en este ecosistema vibrante. No se trata solo de vender pasteles, ' +
  'sino de crear experiencias memorables, auténticas y significativas. Cabe destacar que una estrategia integral te ' +
  'permitirá destacar entre la competencia, logrando resultados excepcionales. En definitiva, la clave del éxito está ' +
  'en conectar con tu audiencia de forma constante, creativa y estratégica.';
// Escrito para esta prueba: alguien contando algo que le pasó, con cifras, un nombre y preguntas.
const CONTADO = 'El sábado se me quemaron 2 charolas de conchas. ¿Y sabes por qué? Porque dejé el horno en 220 en vez ' +
  'de 180. Ni modo. Doña Lupe llegó a las 8 por sus 40 piezas y le tuve que decir que esperara una hora. Pero no se ' +
  'enojó, o sea, hasta se quedó platicando. Desde ahí pego un papelito en el horno con la temperatura. ¿A ti te ha ' +
  'pasado algo así? Cuéntame.';

test('--help sale con 0; sin texto, opción rara o --antes sin --despues salen con 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([], '').status, 2);
  assert.equal(correr(['--rara']).status, 2);
  assert.equal(correr(['--antes', archivo('a.txt', 'hola')]).status, 2);
});

test('los pesos suman 100', () => {
  assert.equal(Object.values(PESOS).reduce((a, b) => a + b, 0), 100);
});

test('un párrafo de folleto da «suena a máquina» (salida 1)', () => {
  const r = correr(['--archivo', archivo('folleto.txt', FOLLETO), '--json']);
  assert.equal(r.status, 1);
  const j = JSON.parse(r.stdout);
  assert.equal(j.veredicto, 'suena a máquina');
  assert.ok(j.detalle.estructuras.includes('no-solo-sino'));
  assert.ok(j.detalle.muletillas.length >= 8);
});

test('un texto contado con cifras y preguntas da «suena a ti» (salida 0)', () => {
  const r = correr(['--archivo', archivo('contado.txt', CONTADO), '--json']);
  assert.equal(r.status, 0, r.stdout);
  const j = JSON.parse(r.stdout);
  assert.equal(j.veredicto, 'suena a ti');
  assert.ok(j.puntaje >= 75);
});

test('un texto de 12 palabras usa solo muletillas, huella y estructura', () => {
  const r = medir('Gracias por compartir esto, me sirvió mucho para mi negocio desde hoy.');
  assert.equal(r.detalle.palabras, 12);
  assert.deepEqual(Object.keys(r.senales).sort(), ['estructura', 'huella', 'muletillas']);
});

test('una muletilla de frase impide «suena a ti» aunque el puntaje sea alto', () => {
  const r = medir(`${CONTADO} Sin lugar a dudas.`);
  assert.notEqual(r.veredicto, 'suena a ti');
});

test('--antes/--despues muestra la mejora por señal y sale según el después', () => {
  const r = correr(['--antes', archivo('antes.txt', FOLLETO), '--despues', archivo('despues.txt', CONTADO), '--json']);
  assert.equal(r.status, 0, r.stdout);
  const j = JSON.parse(r.stdout);
  assert.ok(j.mejora > 30, `mejora ${j.mejora}`);
  assert.ok(j.diferencia.muletillas > 0);
  assert.equal(j.despues.veredicto, 'suena a ti');
});

test('--voz: «lo que nunca diría» resta y la señal voz entra con su peso', () => {
  const voz = archivo('voz.md', '# Voz\n\n## Palabras y giros que sí usa\n- «ni modo», «la neta»\n\n## Lo que nunca diría\n- «papelito»\n');
  const leida = leerVoz(fs.readFileSync(voz, 'utf8'));
  assert.deepEqual(leida.giros, ['ni modo', 'la neta']);
  assert.deepEqual(leida.nunca, ['papelito']);
  const r = correr(['--archivo', archivo('c.txt', CONTADO), '--voz', voz, '--json']);
  const j = JSON.parse(r.stdout);
  assert.equal(j.senales.voz, 7);
  assert.deepEqual(j.detalle.voz.nunca_presentes, ['papelito']);
});

test('voz.md con campos sin llenar no suma la señal', () => {
  const voz = archivo('vacia.md', '## Palabras y giros que sí usa\n«VOZ_SI»\n\n## Lo que nunca diría\n«VOZ_NO»\n');
  const r = correr(['--archivo', archivo('c2.txt', CONTADO), '--voz', voz, '--json']);
  assert.ok(!('voz' in JSON.parse(r.stdout).senales));
});

test('huella: rayas, comillas curvas y suspensivos de un carácter bajan la señal', () => {
  const limpio = medir('Fui al mercado y compré "tela" para tres vestidos... luego volví.');
  const sucio = medir('Fui al mercado — temprano — y compré “tela” para tres vestidos… luego volví.');
  assert.ok(sucio.senales.huella < limpio.senales.huella);
});

test("un párrafo típico de IA en español: marca las muletillas con «del», no-es-solo, «Recuerda:» y tríadas con artículo", () => {
  const ia = "En el vertiginoso mundo del marketing digital, tu marca necesita destacar. Sin lugar a dudas, no es solo publicar, sino conectar con tu audiencia de manera auténtica. Cabe destacar que la estrategia, el contenido y la comunidad son pilares fundamentales para potenciar tu presencia. Recuerda: cada publicación es una oportunidad única para desbloquear todo tu potencial. En el competitivo mundo del café, la constancia, la creatividad y la pasión marcan la diferencia. ¡Tú puedes lograrlo!";
  const r = medir(ia);
  assert.equal(r.veredicto, "suena a máquina");
  const mul = r.detalle.muletillas.map((x) => x.toLowerCase());
  assert.ok(mul.some((x) => x.startsWith("en el vertiginoso mundo del")), JSON.stringify(mul));
  assert.ok(mul.some((x) => x.startsWith("en el competitivo mundo del")), JSON.stringify(mul));
  for (const id of ["no-solo-sino", "triada", "recuerda-sermon"]) assert.ok(r.detalle.estructuras.includes(id), id);
  assert.ok(r.senales.oralidad < 5, `un folleto no suena a habla: oralidad ${r.senales.oralidad}`);
});

test("las muletillas que terminan en «de» casan con de, del, de la y de los", () => {
  for (const t of ["En el vertiginoso mundo de la moda, todo cambia.", "En el vertiginoso mundo de los negocios hay prisa.", "En el vertiginoso mundo de hoy nada dura."]) {
    const r = medir(t);
    assert.ok(r.detalle.muletillas.some((x) => /vertiginoso/i.test(x)), t);
  }
});
