// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// perfil/puntuar-perfil.mjs: todo completo da 100 «claro», todo en cero da 0, un caso mixto da la cuenta hecha a
// mano, los «no visible» rehacen la base, faltas de datos salen 1, rúbrica que no suma 100 sale 2, y los límites
// sin verificar avisan en vez de afirmar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { revisarPropuesta } from '../skills/perfil/scripts/puntuar-perfil.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'perfil', 'scripts', 'puntuar-perfil.mjs');
const RUBRICA = JSON.parse(fs.readFileSync(path.join(RAIZ, 'skills', 'perfil', 'assets', 'rubrica.json'), 'utf8'));
const IDS = RUBRICA.items.map((i) => i.id);
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'perfil-'));
const json = (nombre, obj) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, JSON.stringify(obj));
  return r;
};
const evaluacion = (nivel, cambios = {}) => Object.fromEntries(IDS.map((id) => [id, { nivel, evidencia: `vi esto en ${id}`, ...cambios[id] }]));
const correr = (args) => {
  const r = spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });
  return { codigo: r.status, out: r.stdout, err: r.stderr, j: r.stdout.trim().startsWith('{') ? JSON.parse(r.stdout) : null };
};

test('--help sale 0; sin argumentos u opción rara salen 2', () => {
  assert.equal(correr(['--help']).codigo, 0);
  assert.equal(correr([]).codigo, 2);
  assert.equal(correr(['--rara']).codigo, 2);
});

test('la rúbrica trae 10 ítems que suman 100', () => {
  assert.equal(IDS.length, 10);
  assert.equal(RUBRICA.items.reduce((a, i) => a + i.puntos, 0), 100);
});

test('todo completo da 100 «claro»; todo en cero da 0 «por armar»', () => {
  const alto = correr(['--evaluacion', json('alto.json', evaluacion(1)), '--json']);
  assert.equal(alto.codigo, 0);
  assert.equal(alto.j.total, 100);
  assert.equal(alto.j.franja, 'claro');
  const bajo = correr(['--evaluacion', json('bajo.json', evaluacion(0)), '--json']);
  assert.equal(bajo.j.total, 0);
  assert.equal(bajo.j.franja, 'por armar');
  assert.equal(bajo.j.perdidos[0].id, 'promesa-en-una-linea');
});

test('caso mixto: la cuenta hecha a mano', () => {
  // promesa 16×0.5=8 · nombre 14×0 · siguiente 12×1 · fijados 12×0.5=6 · resto completo (9+9+8+8+7+5=46) → 72
  const ev = evaluacion(1, {
    'promesa-en-una-linea': { nivel: 0.5 }, 'nombre-buscable': { nivel: 0 }, fijados: { nivel: 0.5 },
  });
  const r = correr(['--evaluacion', json('mixto.json', ev), '--json']);
  assert.equal(r.j.total, 72);
  assert.equal(r.j.franja, 'funciona a medias');
  assert.deepEqual(r.j.perdidos.map((p) => p.id), ['nombre-buscable', 'promesa-en-una-linea', 'fijados']);
});

test('dos «no visible» rehacen la base y lo dicen', () => {
  // sin destacadas (8) ni contacto (5): visibles 87; nombre en 0 → 73/87 = 83,9 → 84
  const ev = evaluacion(1, { destacadas: { nivel: 'no visible' }, 'contacto-y-categoria': { nivel: 'no visible' }, 'nombre-buscable': { nivel: 0 } });
  const r = correr(['--evaluacion', json('nv.json', ev), '--json']);
  assert.equal(r.codigo, 0);
  assert.equal(r.j.puntos_visibles, 87);
  assert.equal(r.j.total, 84);
  assert.deepEqual(r.j.no_visibles, ['destacadas', 'contacto-y-categoria']);
  assert.match(r.j.nota, /87 puntos visibles/);
});

test('con 4 «no visible» (6 visibles) no da total: sale 1', () => {
  const nv = { nivel: 'no visible' };
  const ev = evaluacion(1, { destacadas: nv, 'contacto-y-categoria': nv, prueba: nv, 'foto-y-usuario': nv });
  const r = correr(['--evaluacion', json('pocos.json', ev), '--json']);
  assert.equal(r.codigo, 1);
  assert.match(r.j.problemas.join(' '), /6 ítems visibles/);
});

test('falta un id o evidencia vacía: sale 1 con la lista', () => {
  const ev = evaluacion(1);
  delete ev.fijados;
  ev.prueba.evidencia = '  ';
  const r = correr(['--evaluacion', json('falta.json', ev), '--json']);
  assert.equal(r.codigo, 1);
  assert.ok(r.j.problemas.some((p) => /fijados/.test(p)));
  assert.ok(r.j.problemas.some((p) => /prueba.*vacía/.test(p)));
});

test('rúbrica que no suma 100: sale 2', () => {
  const rota = structuredClone(RUBRICA);
  rota.items[0].puntos = 20;
  const r = correr(['--evaluacion', json('ev.json', evaluacion(1)), '--rubrica', json('rota.json', rota)]);
  assert.equal(r.codigo, 2);
  assert.match(r.err, /suma 104/);
});

test('propuesta: sin límite verificado avisa y no falla; con límite, lo largo falla; caducado avisa', () => {
  const sin = revisarPropuesta({ bio: ['Hago pasteles de boda en Puebla'] }, { verificado: null, valores: { bio_max: null } });
  assert.equal(sin.ok, true);
  assert.match(sin.avisos.join(' '), /sin verificar/);
  const lim = { verificado: '2026-12-01', valores: { nombre_max: 10 } };
  const con = revisarPropuesta({ nombre: ['Ana · Pastelera de bodas'] }, lim, new Date('2026-12-12'));
  assert.equal(con.ok, false);
  const viejo = revisarPropuesta({ nombre: ['Ana'] }, { verificado: '2026-01-01', valores: { nombre_max: 10 } }, new Date('2026-12-12'));
  assert.match(viejo.avisos.join(' '), /hace \d+ días/);
  const r = correr(['--propuesta', json('prop.json', { nombre: ['Ana'] }), '--json']);
  assert.equal(r.codigo, 0);
});

test("el usuario con espacios o signos falla por código; los límites verificados frenan una bio larga", async () => {
  const { revisarPropuesta } = await import("../skills/perfil/scripts/puntuar-perfil.mjs");
  const lim = JSON.parse(fs.readFileSync(path.join(RAIZ, "skills", "perfil", "assets", "limites.json"), "utf8"));
  assert.ok(lim.verificado && lim.fuente.startsWith("https://help.instagram.com/"));
  const r = revisarPropuesta({ usuario: ["estudio raiz!!", "@estudio.raiz", "..mal"], bio: ["b".repeat(400)] }, lim, new Date("2026-12-12"));
  assert.equal(r.ok, false);
  assert.ok(r.fallas.some((x) => x.includes("estudio raiz!!")));
  assert.ok(!r.fallas.some((x) => x.includes("@estudio.raiz")));
  assert.ok(r.fallas.some((x) => x.includes("..mal")));
  assert.ok(r.fallas.some((x) => x.startsWith("bio:")));
});
