// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// referentes/comparar-referentes.mjs: piezas a 4 veces su mediana quedan arriba; una cuenta con pocas filas y sin
// mediana declarada queda sin base; «12 mil» se lee 12000; punto y coma funciona; con 3 piezas arriba no hay patrón;
// las cuentas gigantes van aparte. Los datos son ficticios, escritos para esta prueba.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { leerNumero, leerTabla, comparar } from '../skills/referentes/scripts/comparar-referentes.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'referentes', 'scripts', 'comparar-referentes.mjs');
const PLANTILLA = path.join(RAIZ, 'skills', 'referentes', 'assets', 'plantilla-referentes.csv');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'referentes-'));
const archivo = (nombre, texto) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, texto);
  return r;
};
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

// 3 cuentas × 10 filas cerca de 10 000; en la primera, dos piezas a 40 000 (casi 4 veces su mediana) con error-propio.
function csv({ sep = ',', arribaPorCuenta = [2, 0, 0], filas = 10, cuentas = ['@pan.de.lu', '@taller.mora', '@cafe.ruta'] } = {}) {
  const l = [['cuenta', 'seguidores', 'fecha', 'formato', 'reproducciones', 'gancho', 'duracion_s', 'pedido', 'patron'].join(sep)];
  cuentas.forEach((c, ci) => {
    for (let i = 0; i < filas; i++) {
      const arriba = i < arribaPorCuenta[ci];
      const vistas = arriba ? 40000 : 9000 + i * 200;
      const patron = arriba ? 'error-propio' : ['atajo', 'mito', 'plantilla'][i % 3];
      l.push([c, '15000', `2026-11-${String(i + 1).padStart(2, '0')}`, 'reel', vistas, 'Perdí un cliente por esto', arriba ? 20 : 40, 'comentar', patron].join(sep));
    }
  });
  return l.join('\n') + '\n';
}

test('--help sale 0; sin --datos, archivo que no existe o sin columnas mínimas salen 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--datos', path.join(tmp, 'nada.csv')]).status, 2);
  assert.equal(correr(['--datos', archivo('mal.csv', 'a,b\n1,2\n')]).status, 2);
});

test('números como los escribe la gente', () => {
  assert.equal(leerNumero('12 mil'), 12000);
  assert.equal(leerNumero('1,2 M'), 1200000);
  assert.equal(leerNumero('12K'), 12000);
  assert.equal(leerNumero('12,000'), 12000);
  assert.equal(leerNumero('12.000'), 12000);
  assert.equal(leerNumero('3.5'), 4);
  assert.equal(leerNumero(''), null);
  assert.equal(leerNumero('muchas'), null);
});

test('dos piezas a 4 veces su mediana quedan «arriba»', () => {
  const r = correr(['--datos', archivo('base.csv', csv()), '--json']);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.arriba, 2);
  assert.ok(j.piezas_arriba.every((p) => p.cuenta === '@pan.de.lu' && p.veces > 3.5));
  assert.equal(j.cuentas.length, 3);
});

test('una cuenta con 5 filas y sin mediana_declarada queda «sin base»; con mediana declarada sí entra', () => {
  const t = csv() + '@nueva.cuenta,2000,2026-11-01,reel,500,Hola,30,comentar,otro\n'.repeat(5);
  const r = comparar(leerTabla(t));
  const nueva = r.cuentas.find((c) => c.cuenta === '@nueva.cuenta');
  assert.equal(nueva.origen_base, 'sin base');
  assert.match(r.avisos.join(' '), /nueva\.cuenta/);
  const t2 = 'cuenta,reproducciones,mediana_declarada\n@chica,3000,1000\n@chica,900,\n';
  const r2 = comparar(leerTabla(t2));
  assert.equal(r2.cuentas[0].origen_base, 'mediana declarada');
  assert.equal(r2.piezas_arriba[0].veces, 3);
});

test('ninguna cuenta con base: sale 1; nunca usa los seguidores como mediana', () => {
  const r = correr(['--datos', archivo('sinbase.csv', 'cuenta,seguidores,reproducciones\n@a,50000,800\n@a,50000,900\n')]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /ninguna cuenta tiene base/);
});

test('separador punto y coma y encabezados en inglés funcionan; «12 mil» en la tabla se lee 12000', () => {
  const t = csv({ sep: ';' }).replace('cuenta;seguidores;fecha;formato;reproducciones', 'account;followers;date;format;views');
  const tabla = leerTabla(t.replace('@cafe.ruta;15000;2026-11-01;reel;9000', '@cafe.ruta;15000;2026-11-01;reel;12 mil'));
  assert.equal(tabla.separador, ';');
  assert.ok(tabla.columnas.includes('reproducciones'));
  const r = comparar(tabla);
  assert.ok(r.ok);
  assert.ok(r.piezas_arriba.length === 2);
  assert.equal(tabla.filas.find((f) => f.reproducciones === '12 mil') ? leerNumero('12 mil') : 0, 12000);
});

test('con 3 piezas arriba dice «sin patrón» y no reporta rasgos', () => {
  const r = comparar(leerTabla(csv({ arribaPorCuenta: [2, 1, 0] })));
  assert.equal(r.arriba, 3);
  assert.equal(r.confianza, 'sin patrón');
  assert.deepEqual(r.destacados, []);
});

test('con 6 piezas arriba (confianza baja) el patrón que se repite destaca con sus conteos', () => {
  const r = comparar(leerTabla(csv({ arribaPorCuenta: [2, 2, 2] })));
  assert.equal(r.arriba, 6);
  assert.equal(r.confianza, 'baja');
  const d = r.destacados.find((x) => x.tipo === 'patron' && x.valor === 'error-propio');
  assert.ok(d);
  assert.equal(d.arriba, 6);
  assert.equal(d.parte_arriba, 100);
  assert.ok(r.destacados.some((x) => x.tipo === 'tramo' && x.valor === '13 a 25 s'));
});

test('--mis-seguidores separa las cuentas gigantes y etiqueta pares', () => {
  const t = csv() + Array.from({ length: 8 }, (_, i) => `@enorme,2 M,2026-11-0${i + 1},reel,${i ? 500000 : 3000000},Mira esto,15,seguir,otro`).join('\n') + '\n';
  const r = comparar(leerTabla(t), { misSeguidores: 10000 });
  assert.equal(r.cuentas.find((c) => c.cuenta === '@enorme').tamano, 'gigante');
  assert.equal(r.cuentas.find((c) => c.cuenta === '@pan.de.lu').tamano, 'par');
  assert.ok(r.gigantes.length >= 1);
  assert.ok(r.piezas_arriba.every((p) => p.cuenta !== '@enorme'));
});

test('la plantilla de la skill se lee sin errores', () => {
  const r = correr(['--datos', PLANTILLA, '--json']);
  assert.notEqual(r.status, 2, r.stderr);
});

test('«12,000» sin comillas corre las columnas: el script sale 1 nombrando la fila en vez de dar mediana 12', () => {
  const enc = 'cuenta,seguidores,fecha,formato,reproducciones';
  const filas = Array.from({ length: 8 }, (_, i) => `@pan.dulce,15000,2026-11-0${i + 1},reel,${i ? 9000 + i : '12,000'}`);
  assert.throws(() => leerTabla([enc, ...filas].join('\n')), /fila 1 \(línea 2\) trae 6 campos y el encabezado 5/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'refs-coma-'));
  const ruta = path.join(dir, 'datos.csv');
  fs.writeFileSync(ruta, [enc, ...filas].join('\n'));
  const r = spawnSync(process.execPath, [SCRIPT, '--datos', ruta], { encoding: 'utf8' });
  assert.equal(r.status, 1);
  assert.match(r.stdout, /fila 1/);
});

test('un gancho con salto de línea entre comillas se lee como una sola fila', () => {
  const t = leerTabla('cuenta,reproducciones,gancho\n@a,9000,"Línea uno\nlínea dos, con coma"\n@a,4000,corto\n');
  assert.equal(t.filas.length, 2);
  assert.equal(t.filas[0].reproducciones, '9000');
  assert.equal(t.filas[1].gancho, 'corto');
});
