// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
// auditoria/medir.mjs: con 12 piezas un patrón claramente arriba sale con sus conteos; con 4 piezas no compara;
// columnas en inglés se reconocen; visto_pct queda null sin duración; --bitacora completa el patrón por enlace;
// sin alcance ni reproducciones sale 1. Datos ficticios escritos para esta prueba.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { medir, leerTabla, leerBitacora } from '../skills/auditoria/scripts/medir.mjs';

const RAIZ = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const SCRIPT = path.join(RAIZ, 'skills', 'auditoria', 'scripts', 'medir.mjs');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'medir-'));
const archivo = (nombre, texto) => {
  const r = path.join(tmp, nombre);
  fs.writeFileSync(r, texto);
  return r;
};
const correr = (args) => spawnSync(process.execPath, [SCRIPT, ...args], { encoding: 'utf8' });

// 12 reels: los 3 con patrón error-propio llegan a 3 veces más; los demás alternan atajo y mito.
function doce() {
  const l = ['fecha,formato,alcance,comentarios,guardados,compartidos,seguidores_ganados,tiempo_promedio_s,duracion_s,patron,enlace'];
  for (let i = 0; i < 12; i++) {
    const arriba = i < 3;
    const alcance = arriba ? 9000 + i * 100 : 3000 - i * 100;
    const patron = arriba ? 'error-propio' : i % 2 ? 'atajo' : 'mito';
    l.push(`2026-11-${String(i + 1).padStart(2, '0')} 19:30,Reel,${alcance},12,30,8,5,${arriba ? 14 : 8},30,${patron},https://ejemplo.mx/p/${i}`);
  }
  return l.join('\n') + '\n';
}

test('--help sale 0; sin --datos u opción rara salen 2; archivo que no existe sale 2', () => {
  assert.equal(correr(['--help']).status, 0);
  assert.equal(correr([]).status, 2);
  assert.equal(correr(['--rara']).status, 2);
  assert.equal(correr(['--datos', path.join(tmp, 'nada.csv')]).status, 2);
});

test('12 piezas: compara cuartos y reporta el patrón que está arriba con sus conteos', () => {
  const r = correr(['--datos', archivo('doce.csv', doce()), '--json', '--tabla', path.join(tmp, 'tabla.md')]);
  assert.equal(r.status, 0, r.stderr);
  const j = JSON.parse(r.stdout);
  assert.equal(j.comparacion.modo, 'cuartos');
  assert.equal(j.comparacion.grupo, 3);
  assert.equal(j.comparacion.confianza, 'baja');
  const h = j.hallazgos.find((x) => x.tipo === 'haz-mas' && x.rasgo === 'patron' && x.valor === 'error-propio');
  assert.ok(h, JSON.stringify(j.hallazgos));
  assert.equal(h.arriba, 3);
  assert.equal(h.abajo, 0);
  const tabla = fs.readFileSync(path.join(tmp, 'tabla.md'), 'utf8');
  assert.equal(tabla.trim().split('\n').length, 14);
  assert.match(tabla.split('\n')[2], /error-propio/);
});

test('métricas por mil y visto_pct se calculan sobre alcance', () => {
  const j = medir(leerTabla(doce()));
  const p = j.piezas.find((x) => x.fila === 1);
  assert.equal(p.guardados_por_mil, 3.3);
  assert.equal(p.visto_pct, 47);
  assert.equal(p.dia, 'dom');
  assert.equal(p.franja, 'noche');
});

test('con 4 piezas no compara y dice «muestra insuficiente»', () => {
  const corto = doce().split('\n').slice(0, 5).join('\n');
  const j = medir(leerTabla(corto));
  assert.equal(j.comparacion.modo, 'solo tabla');
  assert.match(j.comparacion.nota, /muestra insuficiente/);
  assert.deepEqual(j.hallazgos, []);
  assert.ok(j.avisos.some((a) => /mediana de todas/.test(a)));
});

test('columnas en inglés se reconocen y visto_pct queda null sin duración', () => {
  const t = 'Date,Post type,Reach,Saves,Shares,Comments\n2026-11-02,Carousel,1200,40,5,3\n2026-11-04,Reel,"2,400",10,9,1\n';
  const j = medir(leerTabla(t));
  assert.ok(j.ok);
  assert.equal(j.piezas.length, 2);
  assert.ok(j.piezas.every((p) => p.visto_pct === null));
  assert.ok(j.metricas_sin_dato.includes('visto_pct'));
  assert.ok(j.piezas.some((p) => p.formato === 'carrusel' && p.guardados_por_mil === 33.3));
});

test('--bitacora completa patrón, pilar e intención por enlace', () => {
  const datos = archivo('b.csv', 'fecha,formato,reproducciones,enlace\n2026-12-15,reel,5000,https://ejemplo.mx/p/9\n2026-12-16,reel,4000,\n');
  const bit = archivo('bitacora.md', '# Bitácora\n## Registro\n' +
    '- 2026-12-15 · reel · «Perdí tres clientes» [patron=error-propio; pilar=precios; intencion=demuestra; dur=28; enlace=https://ejemplo.mx/p/9] · sin datos todavía · trabajo/2026-12-15-reel-anticipo/\n' +
    '- 2026-12-16 · reel · «Tu precio no es caro» [patron=postura; pilar=precios; intencion=opina] · sin datos todavía · trabajo/x/\n');
  const r = correr(['--datos', datos, '--bitacora', bit, '--json']);
  const j = JSON.parse(r.stdout);
  const a = j.piezas.find((p) => p.enlace === 'https://ejemplo.mx/p/9');
  assert.equal(a.patron, 'error-propio');
  assert.equal(a.duracion_s, 28);
  const b = j.piezas.find((p) => p.fecha === '2026-12-16');
  assert.equal(b.patron, 'postura'); // por fecha y formato
  assert.equal(j.completadas_con_bitacora, 2);
  assert.equal(leerBitacora('- 2026-12-01 · instalación · se armó · sin datos · x').length, 1);
});

test('un CSV sin alcance ni reproducciones sale 1', () => {
  const r = correr(['--datos', archivo('sin.csv', 'fecha,formato,me_gusta\n2026-11-01,reel,30\n')]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /alcance o reproducciones/);
});

test('diagnóstico: mucho alcance y pocos seguidores apunta al perfil', () => {
  const l = ['fecha,formato,alcance,seguidores_ganados'];
  for (let i = 0; i < 8; i++) l.push(`2026-10-0${i + 1},reel,${i < 3 ? 9000 : 2000},${i < 3 ? 1 : 10}`);
  const j = medir(leerTabla(l.join('\n')));
  const perfil = j.diagnostico.find((d) => d.cuello === 'perfil');
  assert.equal(perfil.piezas, 3);
  assert.equal(perfil.cuenta, true);
  assert.equal(j.diagnostico[0].cuello, 'perfil');
});

test('una fila con alcance ilegible se deja fuera y se avisa cuál', () => {
  const t = doce() + '\n2026-11-20 19:30,Reel,—,1,1,1,1,8,30,mito,https://ejemplo.mx/p/x';
  const j = medir(leerTabla(t));
  assert.equal(j.piezas.length, 12);
  assert.ok(j.avisos.some((a) => /dejé fuera 1 fila/.test(a) && /fila 13/.test(a)), JSON.stringify(j.avisos));
});

test('«12,000» sin comillas en un CSV de comas: sale 1 y nombra la fila; entre comillas se lee 12000', () => {
  const malo = 'fecha,formato,alcance,guardados\n2026-11-01,Reel,12,000,750\n';
  assert.throws(() => leerTabla(malo), /fila 1 \(línea 2\) trae 5 campos y el encabezado 4/);
  const r = correr(['--datos', archivo('coma.csv', malo)]);
  assert.equal(r.status, 1);
  assert.match(r.stdout, /fila 1/);
  assert.match(r.stdout, /comillas/);
  const bueno = leerTabla('fecha,formato,alcance,guardados\n2026-11-01,Reel,"12,000",750\n');
  assert.equal(bueno.filas[0].alcance, '12,000');
});

test('un caption en varias líneas entre comillas no rompe la fila (export de Meta Business Suite)', () => {
  const texto = 'fecha,formato,alcance,guardados,descripcion\n' +
    '2026-11-01,Reel,9000,30,"Primera línea\nsegunda línea, con coma\ntercera"\n' +
    '2026-11-02,Reel,4000,10,"otra\nmás"\n' +
    '2026-11-03,Reel,3000,9,corta\n' +
    '2026-11-04,Reel,3500,8,"una, dos"\n';
  const t = leerTabla(texto);
  assert.equal(t.filas.length, 4);
  assert.equal(t.filas[0].alcance, '9000');
  assert.match(t.filas[0].descripcion, /segunda línea, con coma/);
  const r = medir(t);
  assert.equal(r.ok, true);
  assert.ok(!r.avisos.some((a) => /dejé fuera/.test(a)));
});

test('más de 1000 por mil es imposible: sale 1 nombrando la fila', () => {
  const t = leerTabla('fecha,formato,alcance,guardados\n2026-11-01,Reel,12,750\n2026-11-02,Reel,4000,10\n');
  const r = medir(t);
  assert.equal(r.ok, false);
  assert.match(r.motivo, /fila 1: guardados/);
});
