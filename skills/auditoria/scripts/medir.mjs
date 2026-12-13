#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// medir.mjs: hace las cuentas de la auditoría de Instagram. Lee las estadísticas por publicación (export, tabla pegada
// o lectura del conector guardada en CSV), calcula métricas relativas a la mediana propia de la persona, compara las
// mejores contra las peores y propone el cuello de botella con reglas escritas. Puede completar patrón, pilar e
// intención desde memoria/bitacora.md. Solo librería estándar, sin red.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

// Piezas mínimas de un formato para usar su propia mediana; con menos, se usa la mediana de todas y se avisa.
export const MEDIANA_MIN = 5;
// Diferencia mínima entre la parte de un rasgo arriba y abajo (20 puntos): en cuentas chicas los números se mueven
// menos que eso sin que nada cambie.
export const DIFERENCIA_MIN = 0.2;
// Piezas mínimas para que un rasgo o un cuello de botella cuente: con 1 o 2 es una anécdota.
export const PIEZAS_RASGO = 3;
// «Alto» y «bajo» respecto a la mediana propia de cada métrica: 30 % arriba o abajo ya se distingue del vaivén
// normal de una cuenta.
export const ALTO = 1.3;
export const BAJO = 0.7;
// Tamaños de muestra: con 12 piezas o más se compara el cuarto de arriba contra el de abajo; con 6 a 11, las 3 de
// arriba contra las 3 de abajo; con menos de 6 solo hay tabla.
const MUESTRA_CUARTOS = 12;
const MUESTRA_MIN = 6;
const TRES = 3;
// Tope de cualquier métrica «por mil» sobre alcance: 1000 sería una acción por cada cuenta alcanzada. Arriba de eso
// el dato está mal leído, no es una pieza excepcional.
const POR_MIL_MAX = 1000;
// Confianza según cuántas piezas tiene cada grupo comparado (la misma escala del núcleo).
const CONFIANZA = [[12, 'alta'], [6, 'media'], [3, 'baja'], [0, 'sin patrón']];
// Tramos de duración en segundos y franjas horarias (hora local del export).
const TRAMOS = [[12, 'hasta 12 s'], [25, '13 a 25 s'], [45, '26 a 45 s'], [Infinity, 'más de 45 s']];
const FRANJAS = [[6, 'madrugada'], [12, 'mañana'], [19, 'tarde'], [24, 'noche']];
const DIAS = ['dom', 'lun', 'mar', 'mie', 'jue', 'vie', 'sab'];

const ALIAS = {
  fecha: ['fecha', 'date', 'publish_time', 'hora_de_publicacion', 'fecha_de_publicacion'],
  formato: ['formato', 'format', 'tipo', 'type', 'tipo_de_publicacion', 'post_type'],
  alcance: ['alcance', 'reach', 'cuentas_alcanzadas', 'accounts_reached'],
  reproducciones: ['reproducciones', 'vistas', 'views', 'plays', 'visualizaciones'],
  me_gusta: ['me_gusta', 'likes', 'like'],
  comentarios: ['comentarios', 'comments'],
  guardados: ['guardados', 'saves', 'saved', 'veces_guardado'],
  compartidos: ['compartidos', 'shares', 'veces_compartido', 'envios'],
  seguidores_ganados: ['seguidores_ganados', 'follows', 'new_followers', 'seguimientos'],
  visitas_perfil: ['visitas_perfil', 'visitas_al_perfil', 'profile_visits'],
  tiempo_promedio_s: ['tiempo_promedio_s', 'tiempo_promedio', 'average_watch_time', 'avg_watch_time'],
  duracion_s: ['duracion_s', 'duracion', 'duration', 'length'],
  no_seguidores_pct: ['no_seguidores_pct', 'no_seguidores', 'non_followers_pct', 'non_followers'],
  patron: ['patron', 'pattern'],
  pilar: ['pilar', 'pillar', 'tema'],
  intencion: ['intencion', 'intent'],
  enlace: ['enlace', 'link', 'url', 'permalink'],
};

const AYUDA = `medir.mjs: las cuentas de la auditoría de tus publicaciones de Instagram

Uso:
  node medir.mjs --datos <datos.csv> [--bitacora memoria/bitacora.md] [--tabla tabla.md] [--json]

Columnas (alias en español e inglés): fecha, formato, alcance, reproducciones, me_gusta, comentarios, guardados,
compartidos, seguidores_ganados, visitas_perfil, tiempo_promedio_s, duracion_s, no_seguidores_pct, patron, pilar,
intencion, enlace. Mínimas: fecha, formato y alcance o reproducciones.

Métricas: veces_mediana (alcance o reproducciones entre la mediana de su formato) · guardados_por_mil ·
compartidos_por_mil · comentarios_por_mil · seguidores_por_mil (sobre alcance × 1000) · visto_pct · alcance_nuevo_pct.
La que no tenga datos queda null y se dice.
Compara: con ${MUESTRA_CUARTOS}+ piezas, cuarto de arriba contra cuarto de abajo; con ${MUESTRA_MIN} a ${MUESTRA_CUARTOS - 1}, 3 contra 3; con menos, solo tabla.
Un rasgo cuenta con ${PIEZAS_RASGO} piezas y ${DIFERENCIA_MIN * 100} puntos de diferencia. Diagnostica 4 cuellos de botella: gancho, perfil,
empaque y pedido.
--bitacora completa patrón, pilar, intención y duración de las líneas que casen por enlace o por fecha y formato.
--tabla escribe una tabla en markdown, una fila por pieza, ordenada por veces_mediana.

Números con coma de miles («12,000») van entre comillas en un CSV de comas, o guarda con punto y coma o tabulador:
si una fila no cuadra con el encabezado, o da más de 1000 por mil, el script para y la nombra.

Salida: 0 = ok · 1 = faltan columnas mínimas, una fila no cuadra o un dato es imposible · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

const normal = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim().replace(/[\s-]+/g, '_');
const red = (x, d = 2) => (x === null || !Number.isFinite(x) ? null : Math.round(x * 10 ** d) / 10 ** d);

/** Número escrito como lo escribe la gente: «12 mil», «1,2 M», «12K», «12,000», «45%». */
export function leerNumero(v) {
  const t = String(v ?? '').trim().toLowerCase().replace(/%$/, '').trim();
  if (!t) return null;
  const m = t.match(/^([\d.,]+)\s*(k|mil|m|mm|mill(?:on|ones)?)?\.?$/);
  if (!m) return null;
  const [, c, suf] = m;
  let n;
  if (suf) n = parseFloat(c.replace(',', '.'));
  else if (/^\d{1,3}([.,]\d{3})+$/.test(c)) n = parseInt(c.replace(/[.,]/g, ''), 10);
  else n = parseFloat(c.replace(',', '.'));
  if (!Number.isFinite(n)) return null;
  return n * (!suf ? 1 : suf === 'k' || suf === 'mil' ? 1e3 : 1e6);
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

/** Lee la bitácora del agente: fecha, pieza y claves entre corchetes [patron=…; pilar=…; …]. */
export function leerBitacora(texto) {
  const out = [];
  for (const linea of String(texto).split('\n')) {
    const m = linea.match(/^\s*-\s*(\d{4}-\d{2}-\d{2})\s*·\s*([^·]+?)\s*·/);
    if (!m) continue;
    const claves = {};
    const b = linea.match(/\[([^\]]+)\]/);
    if (b) for (const par of b[1].split(';')) {
      const [k, ...v] = par.split('=');
      if (k && v.length) claves[k.trim()] = v.join('=').trim();
    }
    out.push({ fecha: m[1], pieza: normal(m[2]), ...claves });
  }
  return out;
}

const mediana = (xs) => {
  const s = xs.filter((x) => x !== null && Number.isFinite(x)).sort((a, b) => a - b);
  if (!s.length) return null;
  const k = Math.floor(s.length / 2);
  return s.length % 2 ? s[k] : (s[k - 1] + s[k]) / 2;
};
const formatoDe = (f) => {
  const t = normal(f);
  if (/reel|video|clip/.test(t)) return 'reel';
  if (/carr|carousel|album|secuencia/.test(t)) return 'carrusel';
  if (/hist|stor/.test(t)) return 'historia';
  if (/foto|imag|photo|image|post/.test(t)) return 'foto';
  return t || null;
};
function leerFecha(s) {
  const t = String(s ?? '').trim();
  let m = t.match(/^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{1,2}):(\d{2}))?/);
  if (m) return { iso: `${m[1]}-${m[2]}-${m[3]}`, hora: m[4] !== undefined ? Number(m[4]) : null };
  m = t.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?/);
  if (m) return { iso: `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`, hora: m[4] !== undefined ? Number(m[4]) : null };
  return { iso: null, hora: null };
}
const confianzaDe = (n) => CONFIANZA.find(([d]) => n >= d)[1];

/** Hace todas las cuentas. Devuelve { ok, piezas, metricas_sin_dato, comparacion, hallazgos, diagnostico, avisos }. */
export function medir(tabla, bitacora = []) {
  const avisos = [];
  const c = new Set(tabla.columnas);
  const faltan = [];
  if (!c.has('fecha')) faltan.push('fecha');
  if (!c.has('formato')) faltan.push('formato');
  if (!c.has('alcance') && !c.has('reproducciones')) faltan.push('alcance o reproducciones');
  if (faltan.length) return { ok: false, faltan, motivo: `faltan columnas mínimas: ${faltan.join(', ')}` };

  const todas = tabla.filas.map((f, i) => {
    const n = (k) => leerNumero(f[k]);
    const fe = leerFecha(f.fecha);
    const p = {
      fila: i + 1, fecha: fe.iso, hora: fe.hora, formato: formatoDe(f.formato), enlace: f.enlace || null,
      alcance: n('alcance'), reproducciones: n('reproducciones'), comentarios: n('comentarios'), guardados: n('guardados'),
      compartidos: n('compartidos'), seguidores_ganados: n('seguidores_ganados'), tiempo_promedio_s: n('tiempo_promedio_s'),
      duracion_s: n('duracion_s'), no_seguidores_pct: n('no_seguidores_pct'),
      patron: f.patron || null, pilar: f.pilar || null, intencion: f.intencion || null,
    };
    return p;
  });
  // Una fila sin alcance ni reproducciones legibles no se puede comparar: se deja fuera, pero se avisa cuál y qué traía
  // (casi siempre es «1,2 mil», «—» o una celda vacía que hay que corregir en la tabla).
  const descartadas = todas.filter((p) => p.alcance === null && p.reproducciones === null);
  if (descartadas.length) {
    avisos.push(`dejé fuera ${descartadas.length} fila(s) sin alcance ni reproducciones legibles: ${descartadas.slice(0, 5).map((p) => `fila ${p.fila} («${String(tabla.filas[p.fila - 1].alcance ?? tabla.filas[p.fila - 1].reproducciones ?? '').slice(0, 15)}»)`).join(', ')}${descartadas.length > 5 ? '…' : ''}`);
  }
  const piezas = todas.filter((p) => p.alcance !== null || p.reproducciones !== null);

  // Completar con la bitácora: primero por enlace, si no por fecha y formato.
  let completadas = 0;
  for (const p of piezas) {
    const b = bitacora.find((x) => p.enlace && x.enlace && x.enlace === p.enlace) ||
      bitacora.find((x) => x.fecha === p.fecha && formatoDe(x.pieza) === p.formato);
    if (!b) continue;
    let algo = false;
    for (const k of ['patron', 'pilar', 'intencion']) if (!p[k] && b[k]) { p[k] = b[k]; algo = true; }
    if (p.duracion_s === null && b.dur) { p.duracion_s = leerNumero(b.dur); algo = true; }
    if (algo) completadas++;
  }

  // Métrica principal y mediana por formato.
  const principal = (p) => p.alcance ?? p.reproducciones;
  const medianaTodas = mediana(piezas.map(principal));
  const porFormato = {};
  for (const p of piezas) (porFormato[p.formato] ||= []).push(principal(p));
  const medianaDe = {};
  for (const [fmt, xs] of Object.entries(porFormato)) {
    if (xs.length >= MEDIANA_MIN) medianaDe[fmt] = mediana(xs);
    else { medianaDe[fmt] = medianaTodas; avisos.push(`«${fmt}» tiene ${xs.length} piezas: uso la mediana de todas (hacen falta ${MEDIANA_MIN} para la suya)`); }
  }
  const porMil = (x, p) => (x !== null && p.alcance ? (x / p.alcance) * 1000 : null);
  // Más de 1000 por mil quiere decir más guardados, compartidos, comentarios o seguidores nuevos que cuentas
  // alcanzadas. En un export eso casi nunca es real: es una columna corrida o un número mal escrito. Mejor parar y
  // nombrar la fila que entregar una métrica inventada.
  for (const p of piezas) {
    for (const k of ['guardados', 'compartidos', 'comentarios', 'seguidores_ganados']) {
      const v = porMil(p[k], p);
      if (v !== null && v > POR_MIL_MAX) {
        return { ok: false, motivo: `fila ${p.fila}: ${k} (${p[k]}) es mayor que el alcance (${p.alcance}), da ${Math.round(v)} por mil. Revisa esa fila: lo normal es que una columna se haya corrido o que un número traiga coma sin comillas.` };
      }
    }
  }
  for (const p of piezas) {
    const base = medianaDe[p.formato];
    p.veces_mediana = red(base ? principal(p) / base : null);
    p.guardados_por_mil = red(porMil(p.guardados, p), 1);
    p.compartidos_por_mil = red(porMil(p.compartidos, p), 1);
    p.comentarios_por_mil = red(porMil(p.comentarios, p), 1);
    p.seguidores_por_mil = red(porMil(p.seguidores_ganados, p), 1);
    p.visto_pct = red(p.tiempo_promedio_s !== null && p.duracion_s ? (p.tiempo_promedio_s / p.duracion_s) * 100 : null, 0);
    p.alcance_nuevo_pct = p.no_seguidores_pct;
    p.tramo = p.duracion_s === null ? null : TRAMOS.find(([t]) => p.duracion_s <= t)[1];
    p.dia = p.fecha ? DIAS[new Date(`${p.fecha}T12:00:00Z`).getUTCDay()] : null;
    p.franja = p.hora === null ? null : FRANJAS.find(([t]) => p.hora < t)[1];
  }
  const METRICAS = ['veces_mediana', 'guardados_por_mil', 'compartidos_por_mil', 'comentarios_por_mil', 'seguidores_por_mil', 'visto_pct', 'alcance_nuevo_pct'];
  const sinDato = METRICAS.filter((m) => piezas.every((p) => p[m] === null));
  if (sinDato.length) avisos.push(`sin datos para: ${sinDato.join(', ')}`);

  // Comparación arriba contra abajo.
  const orden = [...piezas].filter((p) => p.veces_mediana !== null).sort((a, b) => b.veces_mediana - a.veces_mediana);
  let comparacion;
  const hallazgos = [];
  if (orden.length < MUESTRA_MIN) {
    comparacion = { modo: 'solo tabla', grupo: 0, confianza: 'sin patrón', nota: `muestra insuficiente: ${orden.length} piezas (hacen falta ${MUESTRA_MIN} para comparar)` };
  } else {
    const k = orden.length >= MUESTRA_CUARTOS ? Math.floor(orden.length / 4) : TRES;
    const arriba = orden.slice(0, k);
    const abajo = orden.slice(-k);
    comparacion = { modo: orden.length >= MUESTRA_CUARTOS ? 'cuartos' : '3 contra 3', grupo: k, confianza: confianzaDe(k),
      arriba: arriba.map((p) => p.fila), abajo: abajo.map((p) => p.fila) };
    for (const rasgo of ['patron', 'pilar', 'intencion', 'formato', 'tramo', 'dia', 'franja']) {
      const valores = new Set([...arriba, ...abajo].map((p) => p[rasgo]).filter(Boolean));
      for (const v of valores) {
        const a = arriba.filter((p) => p[rasgo] === v).length;
        const b = abajo.filter((p) => p[rasgo] === v).length;
        const dif = (a - b) / k;
        if (a >= PIEZAS_RASGO && dif >= DIFERENCIA_MIN) hallazgos.push({ tipo: 'haz-mas', rasgo, valor: v, arriba: a, abajo: b, de: k, diferencia: red(dif), confianza: comparacion.confianza });
        if (b >= PIEZAS_RASGO && -dif >= DIFERENCIA_MIN) hallazgos.push({ tipo: 'deja-de-hacer', rasgo, valor: v, arriba: a, abajo: b, de: k, diferencia: red(dif), confianza: comparacion.confianza });
      }
    }
  }

  // Diagnóstico: cada cuello con su regla. «alto» y «bajo» se miden contra la mediana propia de cada métrica.
  const med = Object.fromEntries(METRICAS.map((m) => [m, mediana(piezas.map((p) => p[m]))]));
  const alto = (p, m) => p[m] !== null && med[m] !== null && med[m] > 0 && p[m] >= med[m] * ALTO;
  const bajo = (p, m) => p[m] !== null && med[m] !== null && p[m] <= med[m] * BAJO;
  const altoV = (p) => p.veces_mediana !== null && p.veces_mediana >= ALTO;
  const bajoV = (p) => p.veces_mediana !== null && p.veces_mediana <= BAJO;
  const reglas = [
    // Poca distribución y la gente se va pronto: el arranque no retiene.
    { cuello: 'gancho o arranque', pasa_a: 'reel', regla: 'veces_mediana baja y visto_pct bajo', f: (p) => bajoV(p) && bajo(p, 'visto_pct') },
    // Llega a mucha gente pero casi nadie sigue: el perfil no convierte la visita.
    { cuello: 'perfil', pasa_a: 'perfil', regla: 'veces_mediana alta y seguidores_por_mil bajo', f: (p) => altoV(p) && bajo(p, 'seguidores_por_mil') },
    // Quien la ve la guarda o la comparte, pero la ven pocos: el tema sirve y el empaque (gancho o portada) no.
    { cuello: 'buen tema, empaque flojo (gancho o portada)', pasa_a: 'reciclar', regla: 'guardados o compartidos altos y veces_mediana baja', f: (p) => bajoV(p) && (alto(p, 'guardados_por_mil') || alto(p, 'compartidos_por_mil')) },
    // Conversa mucho pero la métrica principal no se mueve: falta pedir algo claro.
    { cuello: 'falta un pedido claro', pasa_a: 'caption', regla: 'comentarios altos y veces_mediana normal', f: (p) => alto(p, 'comentarios_por_mil') && !altoV(p) && !bajoV(p) },
  ];
  const diagnostico = reglas.map((r) => {
    const ps = piezas.filter(r.f);
    return { cuello: r.cuello, regla: r.regla, pasa_a: r.pasa_a, piezas: ps.length, filas: ps.map((p) => p.fila), cuenta: ps.length >= PIEZAS_RASGO };
  }).sort((a, b) => b.piezas - a.piezas);

  return { ok: true, total: piezas.length, completadas_con_bitacora: completadas, medianas: { todas: medianaTodas, por_formato: medianaDe },
    metricas_sin_dato: sinDato, comparacion, hallazgos, diagnostico, piezas: orden.concat(piezas.filter((p) => p.veces_mediana === null)), avisos };
}

/** Tabla markdown: una fila por pieza, ordenada por veces_mediana. */
export function tablaMd(r) {
  const cols = ['fila', 'fecha', 'formato', 'veces_mediana', 'guardados_por_mil', 'compartidos_por_mil', 'comentarios_por_mil', 'seguidores_por_mil', 'visto_pct', 'patron'];
  const l = [`| ${cols.join(' | ')} |`, `|${cols.map(() => '---').join('|')}|`];
  for (const p of r.piezas) l.push(`| ${cols.map((k) => (p[k] ?? '-')).join(' | ')} |`);
  return l.join('\n') + '\n';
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
    else if (a === '--bitacora') o.bitacora = valor();
    else if (a === '--tabla') o.tabla = valor();
    else salirUso(`no conozco la opción «${a}»`);
  }
  if (!o.datos) salirUso('falta --datos');
  const leer = (r) => {
    try { return fs.readFileSync(r, 'utf8'); } catch { salirUso(`no pude leer ${r}`); }
  };
  let tabla;
  try {
    tabla = leerTabla(leer(o.datos));
  } catch (e) {
    if (e.codigo !== 1) throw e;
    if (o.json) process.stdout.write(JSON.stringify({ ok: false, motivo: e.message }, null, 2) + '\n');
    else process.stdout.write(`No pasa: ${e.message}\n`);
    process.exit(1);
  }
  const r = medir(tabla, o.bitacora ? leerBitacora(leer(o.bitacora)) : []);
  if (r.ok && o.tabla) fs.writeFileSync(o.tabla, tablaMd(r));
  if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else if (!r.ok) process.stdout.write(`No pasa: ${r.motivo}\n`);
  else {
    const l = [`Piezas: ${r.total} · comparación: ${r.comparacion.modo} · confianza: ${r.comparacion.confianza}`];
    if (r.comparacion.nota) l.push(r.comparacion.nota);
    for (const h of r.hallazgos) l.push(`- ${h.tipo}: ${h.rasgo} «${h.valor}» (${h.arriba} de ${h.de} arriba, ${h.abajo} de ${h.de} abajo)`);
    l.push('Cuellos de botella:');
    for (const d of r.diagnostico) l.push(`- ${d.cuello}: ${d.piezas} piezas${d.cuenta ? '' : ' (no alcanza para concluir)'} → ${d.pasa_a}`);
    for (const a of r.avisos) l.push(`· ${a}`);
    l.push('', tablaMd(r));
    process.stdout.write(l.join('\n') + '\n');
  }
  process.exit(r.ok ? 0 : 1);
}
