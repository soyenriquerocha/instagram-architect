#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// armar-laminas.mjs: valida el laminas.json de un carrusel (orden, largos, un solo pedido, colores y contraste) y
// escribe un solo HTML local de 1080×1350 por lámina, sin scripts y sin nada de internet.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const AYUDA = `armar-laminas.mjs: arma el HTML de las láminas de un carrusel.

Uso:
  node armar-laminas.mjs --datos laminas.json --salida laminas.html [--plantilla <html>] [--limites <json>] [--json]

laminas.json:
  { "usuario": "@cuenta",
    "colores": { "fondo": "#RRGGBB", "texto": "#RRGGBB", "acento": "#RRGGBB" },
    "fuente": "sistema" | "<archivo de fuente local>",
    "laminas": [
      { "tipo": "portada", "titular": "…", "bajada": "…" },
      { "tipo": "porque", "texto": "…" },                       (opcional, una)
      { "tipo": "paso", "titular": "…", "cuerpo": "…" },          (de 2 a 6)
      { "tipo": "resumen", "titular": "…", "lista": ["…"] },       (exactamente una; titular opcional)
      { "tipo": "cierre", "titular": "…", "pedido": "…" } ] }

Opciones:
  --plantilla <html>  Plantilla propia (por defecto assets/plantilla-laminas.html).
  --limites <json>    Límites de la plataforma (por defecto assets/limites.json).
  --json              Imprime el resultado como JSON.
  --help              Muestra esta ayuda.

Salida: 0 = HTML escrito · 1 = el contenido no pasa (lista de problemas, no escribe nada) · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Formato vertical 4:5 del feed: es el que más pantalla ocupa al pasar el dedo.
const ANCHO = 1080;
const ALTO = 1350;
// Margen seguro de 10 % por lado (108 px a los lados, 135 arriba y abajo): lo que la cuadrícula del perfil y la
// interfaz recortan queda dentro del margen, no encima del texto.
const MARGEN = 0.10;
// Tamaños mínimos de letra: a 72 px un titular se lee en la vista previa del feed; a 40 px el cuerpo se lee sin zoom.
const TITULAR_PX = 72;
const CUERPO_PX = 40;
// Entre 5 y 9 láminas: con menos no hay pasos que releer (mejor un reel o una foto); con más, la gente deja de pasar.
const LAMINAS_MIN = 5;
const LAMINAS_MAX = 9;
// Pasos: dos como mínimo para que haya algo que ordenar; seis como máximo para que el resumen quepa en una lámina.
const PASOS_MIN = 2;
const PASOS_MAX = 6;
// Largos en caracteres. 42 caracteres a 92 px caben en 2 o 3 líneas dentro del margen; la bajada de 70, en 2.
const PORTADA_MAX = 42;
const BAJADA_MAX = 70;
// 40 caracteres a 76 px son 2 líneas; 180 a 42 px son 5 o 6 líneas: lo que se lee de un vistazo por lámina.
const TITULAR_MAX = 40;
const CUERPO_MAX = 180;
// La lámina «porque» es una sola frase a 56 px: 120 caracteres son 4 líneas.
const PORQUE_MAX = 120;
// El pedido del cierre: una frase corta que se lee en una o dos líneas.
const PEDIDO_MAX = 70;
// Contraste mínimo (WCAG): 4,5 para texto normal; 3 para el acento, que se usa en letras grandes y adornos.
const CONTRASTE_TEXTO = 4.5;
const CONTRASTE_ACENTO = 3;
// Pila de fuentes del sistema: se ve bien en cualquier computadora y no pide nada a internet.
const FUENTE_SISTEMA = `-apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif`;
const TIPOS = ['portada', 'porque', 'paso', 'resumen', 'cierre'];
// Verbos de pedido (lista corta propia): fuera del cierre, ninguna lámina pide nada.
const PIDE = /\b(comenta|comenten|comentá|guarda(lo|la)?|guardá|comparte(lo|la)?|compartí|sigueme|seguime|siguenos|escribeme|escribime|mandame|etiqueta(la|lo)?|dale (like|me gusta)|link en (la )?bio|enlace en (la )?bio)\b/;
const COLORES_NEUTROS = { fondo: '#FAFAF7', texto: '#141414', acento: '#C2410C' };

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`armar-laminas.mjs: ${msg}\nPrueba: node armar-laminas.mjs --help\n`);
  process.exit(2);
}

const sinAcentos = (s) => String(s ?? '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
const largo = (s) => [...String(s ?? '')].length;

export function escapar(s) {
  return String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;');
}

/** Luminancia relativa de un color #RRGGBB (fórmula de WCAG 2). */
export function luminancia(hex) {
  const [r, g, b] = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

/** Razón de contraste entre dos colores (1 a 21). */
export function contraste(a, b) {
  const [l1, l2] = [luminancia(a), luminancia(b)].sort((x, y) => y - x);
  return (l1 + 0.05) / (l2 + 0.05);
}

/** Valida los datos. Devuelve la lista de problemas (vacía si todo está bien). */
export function validar(datos, { laminasMax = null, baseDir = '.' } = {}) {
  const p = [];
  if (!datos || typeof datos !== 'object') return ['El archivo no es un objeto JSON.'];
  const ls = Array.isArray(datos.laminas) ? datos.laminas : null;
  if (!ls) return ['Falta la lista «laminas».'];
  const tope = laminasMax ? Math.min(LAMINAS_MAX, laminasMax) : LAMINAS_MAX;
  if (ls.length < LAMINAS_MIN || ls.length > tope) p.push(`Hay ${ls.length} láminas; deben ser de ${LAMINAS_MIN} a ${tope}.`);
  if (ls.length && ls[0].tipo !== 'portada') p.push('La primera lámina debe ser «portada».');
  if (ls.length && ls[ls.length - 1].tipo !== 'cierre') p.push('La última lámina debe ser «cierre».');
  const cuenta = (t) => ls.filter((l) => l.tipo === t).length;
  if (cuenta('resumen') !== 1) p.push(`Debe haber exactamente una lámina «resumen» (hay ${cuenta('resumen')}).`);
  if (cuenta('portada') > 1) p.push('Solo puede haber una «portada».');
  if (cuenta('cierre') > 1) p.push('Solo puede haber un «cierre».');
  if (cuenta('porque') > 1) p.push('Solo puede haber una lámina «porque».');
  const pasos = cuenta('paso');
  if (pasos < PASOS_MIN || pasos > PASOS_MAX) p.push(`Hay ${pasos} láminas «paso»; deben ser de ${PASOS_MIN} a ${PASOS_MAX}.`);

  const tope2 = (n, campo, valor, max, obligatorio = true) => {
    if (valor == null || String(valor).trim() === '') { if (obligatorio) p.push(`Lámina ${n}: falta «${campo}».`); return; }
    if (largo(valor) > max) p.push(`Lámina ${n}: «${campo}» tiene ${largo(valor)} caracteres (máximo ${max}).`);
  };
  ls.forEach((l, i) => {
    const n = i + 1;
    if (!TIPOS.includes(l.tipo)) { p.push(`Lámina ${n}: tipo «${l.tipo}» desconocido (usa ${TIPOS.join(', ')}).`); return; }
    if (l.tipo === 'portada') { tope2(n, 'titular', l.titular, PORTADA_MAX); tope2(n, 'bajada', l.bajada, BAJADA_MAX, false); }
    if (l.tipo === 'porque') tope2(n, 'texto', l.texto, PORQUE_MAX);
    if (l.tipo === 'paso') { tope2(n, 'titular', l.titular, TITULAR_MAX); tope2(n, 'cuerpo', l.cuerpo, CUERPO_MAX); }
    if (l.tipo === 'resumen') {
      tope2(n, 'titular', l.titular, TITULAR_MAX, false);
      if (!Array.isArray(l.lista) || !l.lista.length) p.push(`Lámina ${n}: el resumen necesita su «lista».`);
      else {
        if (l.lista.length > PASOS_MAX) p.push(`Lámina ${n}: el resumen trae ${l.lista.length} renglones (máximo ${PASOS_MAX}).`);
        l.lista.forEach((x, k) => { if (largo(x) > TITULAR_MAX) p.push(`Lámina ${n}: el renglón ${k + 1} del resumen tiene ${largo(x)} caracteres (máximo ${TITULAR_MAX}).`); });
      }
    }
    if (l.tipo === 'cierre') { tope2(n, 'titular', l.titular, TITULAR_MAX); tope2(n, 'pedido', l.pedido, PEDIDO_MAX); }
    if (l.tipo !== 'cierre') {
      const textos = [l.titular, l.bajada, l.cuerpo, l.texto, ...(Array.isArray(l.lista) ? l.lista : [])].filter(Boolean).join(' ');
      const m = sinAcentos(textos).match(PIDE);
      if (m) p.push(`Lámina ${n}: pide algo («${m[0]}»); el único pedido va en el cierre.`);
    }
  });

  if (typeof datos.usuario !== 'string' || !/^@[\w.]+$/.test(datos.usuario)) p.push('«usuario» debe empezar con @ y no llevar espacios (por ejemplo, @mi.cuenta).');

  const c = { ...COLORES_NEUTROS, ...(datos.colores || {}) };
  let coloresOk = true;
  for (const k of ['fondo', 'texto', 'acento']) {
    if (!/^#[0-9a-fA-F]{6}$/.test(String(c[k]))) { p.push(`El color «${k}» debe ir como #RRGGBB (vino «${c[k]}»).`); coloresOk = false; }
  }
  if (coloresOk) {
    const ct = contraste(c.texto, c.fondo);
    const ca = contraste(c.acento, c.fondo);
    if (ct < CONTRASTE_TEXTO) p.push(`Contraste texto/fondo de ${ct.toFixed(2)}:1; debe ser ${CONTRASTE_TEXTO}:1 o más.`);
    if (ca < CONTRASTE_ACENTO) p.push(`Contraste acento/fondo de ${ca.toFixed(2)}:1; debe ser ${CONTRASTE_ACENTO}:1 o más.`);
  }

  const f = datos.fuente ?? 'sistema';
  if (f !== 'sistema') {
    if (/^[a-z]+:\/\//i.test(f)) p.push('«fuente» debe ser «sistema» o un archivo de tu computadora; nada de internet.');
    else if (!fs.existsSync(path.resolve(baseDir, f))) p.push(`No encuentro el archivo de fuente «${f}».`);
  }
  return p;
}

function lamina(l, n, total, usuario) {
  const pie = `<div class="pie"><span>${escapar(usuario)}</span><span>${n}/${total}</span></div>`;
  let dentro = '';
  if (l.tipo === 'portada') dentro = `<div class="marca"></div><h1 class="titular">${escapar(l.titular)}</h1>${l.bajada ? `<p class="bajada">${escapar(l.bajada)}</p>` : ''}`;
  if (l.tipo === 'porque') dentro = `<div class="marca"></div><p class="frase">${escapar(l.texto)}</p>`;
  if (l.tipo === 'paso') dentro = `<span class="numero-paso">${String(l._paso).padStart(2, '0')}</span><h2 class="titular">${escapar(l.titular)}</h2><p class="cuerpo">${escapar(l.cuerpo)}</p>`;
  if (l.tipo === 'resumen') dentro = `<h2 class="titular">${escapar(l.titular || 'En una sola lámina')}</h2><ol class="lista">${l.lista.map((x) => `<li>${escapar(x)}</li>`).join('')}</ol>`;
  if (l.tipo === 'cierre') dentro = `<div class="marca"></div><h2 class="titular">${escapar(l.titular)}</h2><p class="pedido">${escapar(l.pedido)}</p>`;
  return `<section class="lamina ${l.tipo}" id="l${n}">${dentro}${pie}</section>`;
}

/** Arma el HTML a partir de la plantilla. Asume datos ya validados. */
export function armar(datos, plantilla, { rutaFuente = null } = {}) {
  const c = { ...COLORES_NEUTROS, ...(datos.colores || {}) };
  let fuente = FUENTE_SISTEMA;
  let fontFace = '';
  if (rutaFuente) {
    fontFace = `@font-face { font-family: "Propia"; src: url("${encodeURI(rutaFuente.split(path.sep).join('/'))}"); } `;
    fuente = `"Propia", ${FUENTE_SISTEMA}`;
  }
  const vars = `${fontFace}:root { --fondo: ${c.fondo}; --texto: ${c.texto}; --acento: ${c.acento}; --fuente: ${fuente}; ` +
    `--ancho: ${ANCHO}px; --alto: ${ALTO}px; --margen: ${MARGEN * 100}%; --titular-min: ${TITULAR_PX}px; --cuerpo-min: ${CUERPO_PX}px; }`;
  let k = 0;
  const total = datos.laminas.length;
  const secciones = datos.laminas.map((l, i) => lamina({ ...l, _paso: l.tipo === 'paso' ? ++k : null }, i + 1, total, datos.usuario)).join('\n');
  if (!plantilla.includes('/* COLORES */') || !plantilla.includes('<!-- LAMINAS -->')) throw new Error('la plantilla no trae «/* COLORES */» y «<!-- LAMINAS -->»');
  return plantilla.replace('/* COLORES */', vars).replace('<!-- LAMINAS -->', secciones);
}

function leerLimites(ruta) {
  try {
    const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
    if (!j.verificado) return { max: null, aviso: `Límite sin verificar: uso el tope propio de ${LAMINAS_MAX} láminas.` };
    return { max: Number(j.valores?.laminas_max) || null, aviso: null };
  } catch (e) { return { max: null, aviso: `No pude leer ${ruta} (${e.message}); uso el tope propio de ${LAMINAS_MAX} láminas.` }; }
}

function main(argv) {
  const args = { datos: null, salida: null, plantilla: path.join(AQUI, '..', 'assets', 'plantilla-laminas.html'), limites: path.join(AQUI, '..', 'assets', 'limites.json'), json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--datos') args.datos = valor();
    else if (a === '--salida') args.salida = valor();
    else if (a === '--plantilla') args.plantilla = valor();
    else if (a === '--limites') args.limites = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!args.datos || !args.salida) salirUso('faltan --datos <laminas.json> y --salida <laminas.html>');
  let datos;
  try { datos = JSON.parse(fs.readFileSync(args.datos, 'utf8')); } catch (e) { salirUso(`no pude leer ${args.datos}: ${e.message}`); }
  let plantilla;
  try { plantilla = fs.readFileSync(args.plantilla, 'utf8'); } catch (e) { salirUso(`no pude leer la plantilla ${args.plantilla}: ${e.message}`); }

  const lim = leerLimites(args.limites);
  const baseDir = path.dirname(path.resolve(args.datos));
  const problemas = validar(datos, { laminasMax: lim.max, baseDir });
  const avisos = lim.aviso ? [lim.aviso] : [];
  let html = null;
  if (!problemas.length) {
    let rutaFuente = null;
    if (datos.fuente && datos.fuente !== 'sistema') rutaFuente = path.relative(path.dirname(path.resolve(args.salida)), path.resolve(baseDir, datos.fuente));
    try { html = armar(datos, plantilla, { rutaFuente }); } catch (e) { salirUso(e.message); }
    fs.mkdirSync(path.dirname(path.resolve(args.salida)), { recursive: true });
    fs.writeFileSync(args.salida, html);
  }
  const r = { ok: !problemas.length, salida: problemas.length ? null : path.resolve(args.salida), laminas: Array.isArray(datos?.laminas) ? datos.laminas.length : 0, problemas, avisos };
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const a of avisos) process.stdout.write(`Aviso: ${a}\n`);
    if (problemas.length) { process.stdout.write('No armé el HTML. Corrige esto:\n'); for (const x of problemas) process.stdout.write(`- ${x}\n`); }
    else process.stdout.write(`Listo: ${r.laminas} láminas en ${r.salida}\nÁbrelo en el navegador para verlas todas, o con #l1, #l2… para ver una sola.\n`);
  }
  process.exit(problemas.length ? 1 : 0);
}

// realpath de los dos lados: si el script se corre por un enlace simbólico (/tmp en macOS, ~/.claude enlazado,
// Dropbox), argv[1] trae el enlace y import.meta.url la ruta real; sin esto el script no haría nada y saldría 0.
if (esPrincipal()) main(process.argv.slice(2));

function esPrincipal() {
  try {
    return !!process.argv[1] && fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
  } catch {
    return false;
  }
}
