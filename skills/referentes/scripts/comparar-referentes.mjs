#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// comparar-referentes.mjs: compara publicaciones de cuentas de referencia con datos que la persona pega o exporta.
// Mide cada pieza contra la mediana de SU cuenta (no vistas en bruto), separa las que destacan y cuenta qué patrones,
// formatos y duraciones aparecen más arriba que en el resto, con muestra y confianza. No abre Instagram ni baja nada:
// solo lee el archivo que le das. Solo librería estándar.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Filas mínimas por cuenta para calcular su mediana: con menos, una sola pieza muy alta o muy baja la mueve demasiado.
export const FILAS_MIN = 8;
// Desde cuántas veces su mediana una pieza «destaca»: por debajo, una pieza puede duplicar a la típica solo por un
// buen día o un buen horario.
export const SENAL = 2.5;
// Por debajo de 1,3 veces la mediana la diferencia cabe en la variación normal de cualquier cuenta: no dice nada.
export const RUIDO = 1.3;
// Piezas arriba que necesita un rasgo para contar, y diferencia mínima (en puntos de porcentaje) entre su parte
// arriba y su parte en el resto. Con menos de 3 piezas o menos de 20 puntos, es casualidad.
export const PIEZAS_MIN = 3;
export const DIFERENCIA_MIN = 20;
// Tamaño de cuenta respecto a la persona: de 0,3 a 3 veces sus seguidores es un par; de 3 a 20, aspiracional; más de
// 20, gigante (otra liga: solo sirve para ideas de formato y no entra en las comparaciones).
const PAR = [0.3, 3];
const GIGANTE = 20;
// Tramos de duración en segundos (hasta 12 · 13 a 25 · 26 a 45 · más de 45): corto, medio, largo, muy largo.
const TRAMOS = [[12, 'hasta 12 s'], [25, '13 a 25 s'], [45, '26 a 45 s'], [Infinity, 'más de 45 s']];
// Confianza según cuántas piezas quedaron arriba.
const CONFIANZA = [[25, 'alta'], [12, 'media'], [5, 'baja'], [0, 'sin patrón']];

const ALIAS = {
  cuenta: ['cuenta', 'account', 'usuario', 'handle', 'perfil'],
  seguidores: ['seguidores', 'followers'],
  fecha: ['fecha', 'date'],
  formato: ['formato', 'format', 'tipo', 'type'],
  reproducciones: ['reproducciones', 'vistas', 'views', 'plays', 'alcance', 'reach'],
  gancho: ['gancho', 'hook'],
  duracion_s: ['duracion_s', 'duracion', 'duration', 'length', 'segundos', 'seconds'],
  pedido: ['pedido', 'cta', 'llamado'],
  patron: ['patron', 'pattern'],
  enlace: ['enlace', 'link', 'url', 'permalink'],
  mediana_declarada: ['mediana_declarada', 'mediana', 'median'],
};

const AYUDA = `comparar-referentes.mjs: encuentra qué se repite en lo que les funciona a tus cuentas de referencia

Uso:
  node comparar-referentes.mjs --datos <datos.csv|tsv> [--mis-seguidores N] [--json]

Columnas (con alias en inglés; separador coma, punto y coma o tabulador): cuenta, seguidores, fecha, formato,
reproducciones (o alcance), gancho, duracion_s, pedido, patron, enlace; opcional mediana_declarada.
Lee números como «12 mil», «1,2 M», «12K» o «12,000». En un CSV de comas, «12,000» va entre comillas
(«"12,000"»); si no, corre las columnas y el script para nombrando la fila. Con punto y coma o tabulador no hace falta.

1. Mediana por cuenta si tiene ${FILAS_MIN} filas o más; si no, mediana_declarada; si no, la cuenta queda «sin base».
   Nunca se usa el número de seguidores como sustituto.
2. veces = reproducciones / mediana de su cuenta. «arriba» desde ${SENAL} veces · «ruido» por debajo de ${RUIDO}.
3. Con --mis-seguidores: cada cuenta es par, aspiracional o gigante; las gigantes se reportan aparte.
4. Compara arriba contra el resto por patrón, formato y tramo de duración. Un rasgo destaca con ${PIEZAS_MIN} piezas
   arriba o más y ${DIFERENCIA_MIN} puntos de diferencia o más.
5. Confianza por piezas arriba: menos de 5 sin patrón · 5 a 11 baja · 12 a 24 media · 25 o más alta.

Los datos los trae la persona (los copia de su teléfono, pega una tabla o exporta de una herramienta suya). Este
script no entra a Instagram ni baja nada.

Salida: 0 = ok · 1 = ninguna cuenta tiene base o una fila no cuadra con el encabezado · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

const normal = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/\s+/g, '_');

/** Lee un número escrito como lo escribe la gente: «12 mil», «1,2 M», «12K», «12,000», «3.5». */
export function leerNumero(v) {
  const t = String(v ?? '').trim().toLowerCase().replace(/\s+/g, ' ');
  if (!t) return null;
  const m = t.match(/^([\d.,]+)\s*(k|mil|m|mm|mill(?:on|ones)?)?\.?$/);
  if (!m) return null;
  const [, cifra, sufijo] = m;
  let n;
  if (sufijo) n = parseFloat(cifra.replace(',', '.'));
  else if (/^\d{1,3}([.,]\d{3})+$/.test(cifra)) n = parseInt(cifra.replace(/[.,]/g, ''), 10);
  else n = parseFloat(cifra.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  const mult = !sufijo ? 1 : sufijo === 'k' || sufijo === 'mil' ? 1e3 : 1e6;
  return Math.round(n * mult);
}

/**
 * Parte un CSV/TSV completo carácter por carácter: las comillas pueden traer separadores y saltos de línea dentro
 * (un caption de varias líneas en un export de Meta Business Suite). Devuelve los registros como listas de campos.
 */
export function partirRegistros(texto, sep) {
  const registros = [];
  let campo = '';
  let registro = [];
  let q = false;
  let linea = 1;
  let inicio = 1;
  const cerrar = () => {
    registro.push(campo.trim());
    if (registro.some((x) => x !== '')) registros.push({ campos: registro, linea: inicio });
    registro = [];
    campo = '';
  };
  for (let i = 0; i < texto.length; i++) {
    const ch = texto[i];
    if (ch === '"') {
      if (q && texto[i + 1] === '"') { campo += '"'; i++; } else q = !q;
    } else if (ch === sep && !q) {
      registro.push(campo.trim());
      campo = '';
    } else if ((ch === '\n' || ch === '\r') && !q) {
      if (ch === '\r' && texto[i + 1] === '\n') i++;
      cerrar();
      linea++;
      inicio = linea;
    } else {
      if (ch === '\n') linea++;
      campo += ch;
    }
  }
  if (q) throw errorTabla(`hay unas comillas que abren en la línea ${inicio} y nunca cierran`);
  cerrar();
  return registros;
}

function errorTabla(msg) {
  const e = new Error(msg);
  e.codigo = 1;
  return e;
}

/**
 * CSV o TSV con comillas; separador elegido por la primera línea (el que más aparece fuera de comillas). Columnas
 * traducidas por alias. Si una fila no trae el mismo número de campos que el encabezado, lanza un error con código 1
 * que nombra la fila: casi siempre es un número con coma sin comillas («12,000» en un CSV de comas) que corre las
 * columnas, y leerla igual daría números falsos sin avisar.
 */
export function leerTabla(texto) {
  const limpio = String(texto).replace(/^﻿/, '');
  const primera = (limpio.match(/^[^\r\n]*/) || [''])[0];
  const fuera = primera.replace(/"[^"]*"/g, '');
  const sep = ['\t', ';', ','].sort((a, b) => fuera.split(b).length - fuera.split(a).length)[0];
  const registros = partirRegistros(limpio, sep);
  if (!registros.length) return { columnas: [], filas: [], separador: sep };
  const [enc, ...resto] = registros;
  const columnas = enc.campos.map(normal).map((c) => Object.keys(ALIAS).find((k) => ALIAS[k].includes(c)) ?? c);
  const nombreSep = sep === '\t' ? 'tabulador' : sep === ';' ? 'punto y coma' : 'coma';
  const filas = resto.map(({ campos, linea }, i) => {
    // Un separador de más al final («a,b,c,») deja campos vacíos sobrantes: esos no corren nada y se ignoran.
    while (campos.length > columnas.length && campos[campos.length - 1] === '') campos.pop();
    if (campos.length !== columnas.length) {
      const pista = campos.length > columnas.length && sep === ','
        ? ' Si un número trae coma de miles («12,000»), ponlo entre comillas («"12,000"») o guarda la tabla con punto y coma o tabulador.'
        : '';
      throw errorTabla(`fila ${i + 1} (línea ${linea}) trae ${campos.length} campos y el encabezado ${columnas.length} (separador: ${nombreSep}). No la leo para no correr las columnas.${pista}`);
    }
    return Object.fromEntries(columnas.map((c, j) => [c, campos[j] ?? '']));
  });
  return { columnas, filas, separador: sep };
}

const mediana = (xs) => {
  const s = [...xs].sort((a, b) => a - b);
  if (!s.length) return null;
  const m = Math.floor(s.length / 2);
  return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
};
const tramoDe = (d) => (d === null ? null : TRAMOS.find(([tope]) => d <= tope)[1]);
const confianzaDe = (n) => CONFIANZA.find(([desde]) => n >= desde)[1];
const red = (x, d = 2) => Math.round(x * 10 ** d) / 10 ** d;
const palabrasDe = (s) => (String(s ?? '').match(/[\p{L}\p{N}]+/gu) || []).length;

/** Compara. Devuelve el informe completo. */
export function comparar(tabla, { misSeguidores = null } = {}) {
  const avisos = [];
  if (!tabla.columnas.includes('cuenta') || !tabla.columnas.includes('reproducciones')) {
    throw new Error('la tabla necesita al menos las columnas «cuenta» y «reproducciones» (o «alcance»)');
  }
  const porCuenta = new Map();
  for (const f of tabla.filas) {
    const c = f.cuenta?.trim();
    if (!c) continue;
    if (!porCuenta.has(c)) porCuenta.set(c, []);
    porCuenta.get(c).push(f);
  }
  const cuentas = [];
  const piezas = [];
  const gigantes = [];
  for (const [nombre, filas] of porCuenta) {
    const vistas = filas.map((f) => leerNumero(f.reproducciones)).filter((n) => n !== null);
    const seguidores = filas.map((f) => leerNumero(f.seguidores)).find((n) => n !== null) ?? null;
    let base = null;
    let origen = 'sin base';
    if (vistas.length >= FILAS_MIN) { base = mediana(vistas); origen = 'mediana'; }
    else {
      const dec = filas.map((f) => leerNumero(f.mediana_declarada)).find((n) => n !== null);
      if (dec) { base = dec; origen = 'mediana declarada'; }
    }
    let tamano = null;
    if (misSeguidores && seguidores) {
      const r = seguidores / misSeguidores;
      tamano = r > GIGANTE ? 'gigante' : r > PAR[1] ? 'aspiracional' : r >= PAR[0] ? 'par' : 'menor';
    }
    cuentas.push({ cuenta: nombre, filas: filas.length, seguidores, mediana: base, origen_base: origen, tamano });
    if (!base) { avisos.push(`«${nombre}»: ${filas.length} filas y sin mediana_declarada; queda sin base y no se compara`); continue; }
    for (const f of filas) {
      const v = leerNumero(f.reproducciones);
      if (v === null) continue;
      const veces = v / base;
      const dur = leerNumero(f.duracion_s);
      const p = {
        cuenta: nombre, fecha: f.fecha || null, formato: (f.formato || '').toLowerCase() || null,
        patron: f.patron || 'sin clasificar', reproducciones: v, veces: red(veces),
        grupo: veces >= SENAL ? 'arriba' : veces < RUIDO ? 'ruido' : 'normal',
        tramo: tramoDe(dur), gancho: f.gancho || '', enlace: f.enlace || null,
      };
      if (tamano === 'gigante') gigantes.push(p);
      else piezas.push(p);
    }
  }
  if (!cuentas.some((c) => c.mediana)) return { ok: false, cuentas, avisos, motivo: 'ninguna cuenta tiene base' };
  if (piezas.some((p) => p.patron === 'sin clasificar')) avisos.push('hay filas sin «patron»: clasifícalas con los 18 ids u «otro» antes de interpretar');

  const arriba = piezas.filter((p) => p.grupo === 'arriba');
  const resto = piezas.filter((p) => p.grupo !== 'arriba');
  const rasgo = (campo) => {
    const valores = new Set(piezas.map((p) => p[campo]).filter(Boolean));
    return [...valores].map((valor) => {
      const a = arriba.filter((p) => p[campo] === valor).length;
      const r = resto.filter((p) => p[campo] === valor).length;
      const pa = arriba.length ? (a / arriba.length) * 100 : 0;
      const pr = resto.length ? (r / resto.length) * 100 : 0;
      return { valor, arriba: a, resto: r, parte_arriba: red(pa, 1), parte_resto: red(pr, 1), diferencia: red(pa - pr, 1),
        destaca: a >= PIEZAS_MIN && pa - pr >= DIFERENCIA_MIN };
    }).sort((x, y) => y.diferencia - x.diferencia);
  };
  const confianza = confianzaDe(arriba.length);
  const rasgos = { patron: rasgo('patron'), formato: rasgo('formato'), tramo: rasgo('tramo') };
  const destacados = confianza === 'sin patrón' ? [] : Object.entries(rasgos)
    .flatMap(([tipo, lista]) => lista.filter((x) => x.destaca).map((x) => ({ tipo, ...x })));
  return {
    ok: true, cuentas, avisos, total_piezas: piezas.length, arriba: arriba.length, resto: resto.length, confianza,
    rasgos, destacados,
    palabras_gancho: { arriba: mediana(arriba.map((p) => palabrasDe(p.gancho)).filter(Boolean)), resto: mediana(resto.map((p) => palabrasDe(p.gancho)).filter(Boolean)) },
    piezas_arriba: arriba.sort((a, b) => b.veces - a.veces),
    otros_arriba: arriba.filter((p) => p.patron === 'otro').map((p) => ({ cuenta: p.cuenta, gancho: p.gancho, veces: p.veces })),
    gigantes: gigantes.sort((a, b) => b.veces - a.veces).slice(0, 10),
  };
}

function resumen(r) {
  const l = ['# Referentes', ''];
  if (!r.ok) {
    l.push(`No hay comparación: ${r.motivo}.`);
    for (const a of r.avisos) l.push(`- ${a}`);
    return l.join('\n');
  }
  l.push(`Piezas comparadas: ${r.total_piezas} · arriba: ${r.arriba} · confianza: **${r.confianza}**`, '');
  l.push('| Cuenta | Filas | Base | Mediana | Tamaño |', '|---|---|---|---|---|');
  for (const c of r.cuentas) l.push(`| ${c.cuenta} | ${c.filas} | ${c.origen_base} | ${c.mediana ?? '-'} | ${c.tamano ?? '-'} |`);
  l.push('', '## Rasgos que destacan arriba');
  if (!r.destacados.length) l.push(r.confianza === 'sin patrón' ? 'Muestra chica: sin patrón todavía.' : 'Ningún rasgo pasa el umbral.');
  for (const d of r.destacados) l.push(`- ${d.tipo} «${d.valor}»: ${d.arriba} de ${r.arriba} arriba (${d.parte_arriba} %) contra ${d.parte_resto} % en el resto`);
  if (r.palabras_gancho.arriba !== null) l.push('', `Palabras del gancho (mediana): arriba ${r.palabras_gancho.arriba} · resto ${r.palabras_gancho.resto ?? '-'}`);
  if (r.otros_arriba.length) l.push('', `Piezas «otro» arriba para leer a mano: ${r.otros_arriba.length}`);
  if (r.avisos.length) l.push('', '## Avisos', ...r.avisos.map((a) => `- ${a}`));
  return l.join('\n');
}

// realpath de los dos lados: si el script se corre por un enlace simbólico (/tmp en macOS, ~/.claude enlazado,
// Dropbox), argv[1] trae el enlace y import.meta.url la ruta real; sin esto el script no haría nada y saldría 0.
const esPrincipal = (() => {
  try {
    return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
})();
if (esPrincipal) {
  const o = { json: false };
  const argv = process.argv.slice(2);
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) salirUso(`a ${a} le falta el valor`);
      return v;
    };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--json') o.json = true;
    else if (a === '--datos') o.datos = valor();
    else if (a === '--mis-seguidores') {
      o.mis = leerNumero(valor());
      if (!o.mis) salirUso('--mis-seguidores necesita un número mayor que cero');
    } else salirUso(`no conozco la opción «${a}»`);
  }
  if (!o.datos) salirUso('falta --datos');
  let texto;
  try {
    texto = fs.readFileSync(o.datos, 'utf8');
  } catch {
    salirUso(`no pude leer ${o.datos}`);
  }
  let tabla;
  try {
    tabla = leerTabla(texto);
  } catch (e) {
    if (e.codigo !== 1) throw e;
    if (o.json) process.stdout.write(JSON.stringify({ ok: false, motivo: e.message }, null, 2) + '\n');
    else process.stdout.write(`No pasa: ${e.message}\n`);
    process.exit(1);
  }
  let r;
  try {
    r = comparar(tabla, { misSeguidores: o.mis });
  } catch (e) {
    salirUso(e.message);
  }
  process.stdout.write((o.json ? JSON.stringify(r, null, 2) : resumen(r)) + '\n');
  process.exit(r.ok ? 0 : 1);
}
