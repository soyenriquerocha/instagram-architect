// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// plan-semanal/revisar-plan.mjs: un plan válido sale 0; pasarse de piezas o de minutos falla; dos intenciones
// iguales seguidas fallan; un ángulo que es tema falla; un patrón inventado falla; con --anterior, un pilar ausente
// dos semanas avisa.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { revisar, PATRONES } from '../skills/plan-semanal/scripts/revisar-plan.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'plan-semanal', 'scripts', 'revisar-plan.mjs');
const EJEMPLO = path.join(RAIZ, 'skills', 'plan-semanal', 'assets', 'plan-ejemplo.json');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'plan-'));
const json = (nombre, obj) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, JSON.stringify(obj));
  return r;
};
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

const pieza = (dia, intencion, extra = {}) => ({
  dia, formato: 'carrusel', pilar: 'precios', intencion, patron: 'plantilla', minutos: 60, pedido: 'guardar',
  angulo: 'Los tres errores que cometí al cobrar mi primer logo', ...extra,
});
const base = () => ({
  semana: '2026-12-14', capacidad: { piezas: 3, minutos: 240 }, pilares: ['precios', 'proceso', 'clientes'],
  piezas: [
    pieza('lun', 'demuestra', { patron: 'error-propio', pilar: 'precios' }),
    pieza('mie', 'ensena', { patron: 'plantilla', pilar: 'proceso' }),
    pieza('vie', 'opina', { patron: 'postura', pilar: 'clientes' }),
  ],
  historias: [],
});

test('--help sale 0; sin --plan u opción rara salen 2; JSON roto sale 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--rara']).status, 2);
  const roto = path.join(tmp, 'roto.json');
  fs.writeFileSync(roto, '{ no es json');
  assert.equal(correr(['--plan', roto]).status, 2);
});

test('los 18 ids de patrón están completos y sin repetir', () => {
  assert.equal(PATRONES.length, 18);
  assert.equal(new Set(PATRONES).size, 18);
});

test('un plan válido sale 0 (el de ejemplo y uno armado aquí)', () => {
  assert.equal(correr(['--plan', EJEMPLO]).status, 0);
  const r = correr(['--plan', json('ok.json', base()), '--json']);
  assert.equal(r.status, 0, r.stdout);
  assert.equal(JSON.parse(r.stdout).minutos, 180);
});

test('4 piezas con capacidad de 3 falla', () => {
  const p = base();
  p.piezas.push(pieza('sab', 'cuenta', { patron: 'en-medio' }));
  p.capacidad.minutos = 1000;
  const r = revisar(p);
  assert.equal(r.ok, false);
  assert.match(r.fallas.join(' '), /4 piezas con capacidad de 3/);
});

test('300 minutos con capacidad de 240 falla (y las historias suman 20 por día)', () => {
  const p = base();
  p.piezas[0].minutos = 180; // 180 + 60 + 60 = 300
  assert.equal(revisar(p).ok, false);
  const q = base(); // 180 + 2 días de historias × 20 = 220 > 204 (85 % de 240)
  q.historias = ['lun', 'mie'];
  assert.match(revisar(q).fallas.join(' '), /220 minutos/);
  const s = base(); // sin minutos: usa los de formato (carrusel 75 × 3 = 225 > 204)
  for (const x of s.piezas) delete x.minutos;
  assert.equal(revisar(s).minutos, 225);
});

test('dos «ensena» seguidas fallan aunque vengan desordenadas en el archivo', () => {
  const p = base();
  p.piezas = [pieza('vie', 'demuestra', { patron: 'error-propio' }), pieza('lun', 'ensena'), pieza('mar', 'ensena', { patron: 'atajo' })];
  assert.match(revisar(p).fallas.join(' '), /intención «ensena» \(lun y mar\)/);
});

test('ángulo «tips de precios» falla por ser un tema', () => {
  const p = base();
  p.piezas[1].angulo = 'tips de precios';
  const r = correr(['--plan', json('angulo.json', p), '--json']);
  assert.equal(r.status, 1);
  assert.match(JSON.parse(r.stdout).fallas.join(' '), /3 palabras/);
});

test('patrón inventado, día raro o intención desconocida fallan', () => {
  const p = base();
  p.piezas[0].patron = 'gancho-magico';
  p.piezas[1].dia = 'lunes';
  p.piezas[2].intencion = 'vende';
  const f = revisar(p).fallas.join(' ');
  assert.match(f, /gancho-magico/);
  assert.match(f, /lunes/);
  assert.match(f, /vende/);
});

test('con --anterior, un pilar ausente dos semanas da aviso (no falla)', () => {
  const ahora = base();
  ahora.pilares.push('herramientas');
  const antes = base();
  const r = correr(['--plan', json('ahora.json', ahora), '--anterior', json('antes.json', antes), '--json']);
  assert.equal(r.status, 0);
  assert.match(JSON.parse(r.stdout).avisos.join(' '), /pilar «herramientas»/);
});

test('avisos de mezcla: patrón repetido, sin pedido, sin demuestra, ofrece de más', () => {
  const p = base();
  p.piezas = [pieza('lun', 'ofrece'), pieza('mie', 'ensena'), pieza('vie', 'ofrece', { pedido: '' })];
  const a = revisar(p).avisos.join(' ');
  assert.match(a, /patrón «plantilla» se repite 3/);
  assert.match(a, /no tiene pedido/);
  assert.match(a, /«demuestra»/);
  assert.match(a, /«ofrece» en 2 de 3/);
});

test('el plan de ejemplo pasa sin fallas ni avisos', () => {
  const r = correr(['--plan', EJEMPLO, '--json']);
  assert.equal(r.status, 0, r.stdout);
  const j = JSON.parse(r.stdout);
  assert.deepEqual(j.avisos ?? [], [], JSON.stringify(j.avisos));
});

test('minutos negativos o de texto, días de historias raros o repetidos y pilar fuera de la lista fallan', () => {
  const neg = base();
  neg.piezas[0].minutos = -370;
  assert.ok(revisar(neg).fallas.some((f) => /minutos.*mayor que cero/.test(f)));
  const texto = base();
  texto.piezas[1].minutos = 'mucho';
  assert.ok(revisar(texto).fallas.some((f) => /minutos.*mayor que cero/.test(f)));
  const cap = base();
  cap.capacidad.minutos = 0;
  assert.equal(revisar(cap).ok, false);
  const hist = base();
  hist.historias = ['lun', 'lun', 'xyz'];
  const fh = revisar(hist).fallas;
  assert.ok(fh.some((f) => /«lun» está repetido/.test(f)));
  assert.ok(fh.some((f) => /«xyz» no válido/.test(f)));
  const pil = base();
  pil.piezas[2].pilar = 'recetas';
  assert.ok(revisar(pil).fallas.some((f) => /pilar «recetas» no está/.test(f)));
  assert.equal(revisar(base()).ok, true);
});

// La recomendación por defecto de la entrevista de empezar tiene que caber en el revisor con sus minutos de fábrica:
// si no, la primera tarea («el plan de esta semana») choca con lo que el plugin acaba de recomendar.
test('el ritmo que recomienda la entrevista (y el ejemplo de respuestas) cabe en revisar-plan sin minutos propios', () => {
  const leer = (...r) => fs.readFileSync(path.join(RAIZ, ...r), 'utf8');
  const entrevista = leer('skills', 'empezar', 'references', 'entrevista.md').replace(/\s+/g, ' ');
  const ejemplo = leer('skills', 'empezar', 'references', 'plantilla-agente.md');
  const casos = [];
  for (const m of entrevista.matchAll(/«(\d+) piezas en (\d+) horas: (\d+) reels? y (\d+) carrusel(?:es)?, más historias (\d+) días?»/g)) {
    casos.push({ fuente: 'entrevista (3 piezas)', horas: +m[2], reels: +m[3], carruseles: +m[4], historias: +m[5] });
  }
  for (const m of entrevista.matchAll(/(\d+) horas: «(\d+) reels? y (\d+) carrusel(?:es)?, más historias (\d+) días?»/g)) {
    casos.push({ fuente: 'entrevista (pocas horas)', horas: +m[1], reels: +m[2], carruseles: +m[3], historias: +m[4] });
  }
  const horas = Number(ejemplo.match(/"HORAS_SEMANA": "(\d+)"/)[1]);
  const f = ejemplo.match(/"FORMATOS": "(\d+) reels? y (\d+) carrusel[^"]*historias (\d+) días?"/);
  casos.push({ fuente: 'ejemplo de respuestas', horas, reels: +f[1], carruseles: +f[2], historias: +f[3] });
  assert.ok(casos.length >= 3, `no encontré las recomendaciones en entrevista.md (${casos.length})`);
  const intenciones = ['demuestra', 'ensena', 'opina', 'cuenta'];
  const patrones = ['error-propio', 'plantilla', 'postura', 'cuenta-corta'];
  for (const c of casos) {
    const formatos = [...Array(c.reels).fill('reel'), ...Array(c.carruseles).fill('carrusel')];
    const plan = {
      semana: '2026-12-14', capacidad: { piezas: formatos.length, minutos: c.horas * 60 },
      pilares: ['pasteles por encargo', 'detrás del horno', 'pedidos de clientas'],
      piezas: formatos.map((formato, i) => ({
        dia: ['lun', 'mie', 'vie', 'sab'][i], formato, pilar: ['pasteles por encargo', 'detrás del horno', 'pedidos de clientas'][i % 3],
        intencion: intenciones[i], patron: patrones[i], pedido: 'comentar',
        angulo: 'El pastel de tres pisos que casi se me cae en la entrega',
      })),
      historias: ['lun', 'mar', 'mie', 'jue', 'vie', 'sab', 'dom'].slice(0, c.historias),
    };
    const r = revisar(plan);
    assert.equal(r.ok, true, `${c.fuente}: ${r.fallas.join(' · ')}`);
  }
});
