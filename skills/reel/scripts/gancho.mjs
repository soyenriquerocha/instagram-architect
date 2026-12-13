#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// gancho.mjs: puntúa ganchos de reel en español con seis señales medidas en sílabas, frenos que bloquean y el
// patrón de gancho que usa cada uno. El puntaje sirve para ordenar borradores entre sí; no predice alcance.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinAcentos, palabras, silabas, silabasDe, numeroDicho, marcadoresConcretos, esNumeroDicho } from './_texto.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
const ASSETS = path.join(AQUI, '..', 'assets');

const AYUDA = `gancho.mjs: puntúa ganchos de reel en español.

Uso:
  node gancho.mjs --texto "…" [--texto "…"]…   [opciones]
  node gancho.mjs --archivo ganchos.txt        [opciones]   (un gancho por línea; las que empiezan con # se saltan)
  echo "…" | node gancho.mjs                   [opciones]

Opciones:
  --memoria <ganchos.json>  Usa los «pesos», el «umbral_listo» y los «patrones» de la memoria del agente.
  --patrones <json>         Catálogo de patrones (por defecto assets/patrones.json).
  --tension <json>          Léxico de tensión (por defecto assets/tension.json).
  --json                    Imprime el resultado como JSON.
  --help                    Muestra esta ayuda.

Seis señales de 0 a 10: claridad, concreto, tension, arranque, destinatario, curiosidad.
Veredictos: «listo», «pulir», «rehacer». El puntaje ordena borradores; no predice cuánta gente lo verá.

Salida: 0 = el mejor gancho está «listo» · 1 = ninguno está listo · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Pesos de las señales (suman 100). El dato concreto es lo que más separa un gancho que se recuerda de uno genérico,
// por eso pesa más; la tensión le sigue. Hablarle a alguien ayuda, pero un gancho en primera persona con un dato
// fuerte también funciona, por eso «destinatario» pesa menos. Son un punto de partida: la memoria puede cambiarlos.
const PESOS = { claridad: 15, concreto: 25, tension: 20, arranque: 15, destinatario: 10, curiosidad: 15 };

// Claridad: de 8 a 18 sílabas cabe una idea completa con su dato en una sola respiración (unos 3,5 s a 5,2 sílabas
// por segundo; ritmo.mjs usa el mismo tope para avisar «gancho-largo»). Menos de 8 suele quedarse sin dato.
const SILABAS_MIN = 8;
const SILABAS_MAX = 18;
// Faltar cuesta más que sobrar: un gancho muy corto pierde el dato; uno un poco largo todavía se entiende. Con 0,6
// por sílaba sobrante, un gancho de 23 sílabas (un segundo de más) baja a 7: se nota, pero no lo hunde.
const RESTA_POR_FALTANTE = 1.5;
const RESTA_POR_SOBRANTE = 0.6;
// Cada «que» después del primero suele abrir una subordinada: el gancho se vuelve una explicación.
const RESTA_POR_QUE_EXTRA = 1.5;

// Concreto: curva que se satura. Sin ningún marcador vale 3 (floja, no rota: un gancho puede vivir de la tensión o de
// la pregunta). Cada marcador acerca a 10 por la fórmula 3 + 7·(1 − e^(−c/1,2)): el primero sube casi 4 puntos, el
// segundo 1,7 y el tercero menos de 1. 1,2 es la «escala»: con c = 1,2 ya se recorrió el 63 % del camino.
const CONCRETO_PISO = 3;
const CONCRETO_ESCALA = 1.2;

// Tensión: también se satura, pero con raíz cuadrada: 3,5 + 3,2·√h. Un acierto da 6,7; dos, 8; cuatro, casi 10. Sin
// aciertos vale 3 (floja): se puede compensar con dato y curiosidad, pero sin dato ni tensión no hay «listo». Un giro
// («pero», dos puntos, «de 2 a 40») cuenta medio acierto: anuncia un contraste aunque no use una palabra tensa.
const TENSION_SIN_ACIERTOS = 3;
const TENSION_BASE = 3.5;
const TENSION_PASO = 3.2;
const GIRO_VALE = 0.5;

// Arranque: meseta y caída. Si la primera palabra con carga cae en el primer 20 % de las sílabas (la primera o
// segunda palabra) vale 10; desde ahí pierde 1,1 puntos por cada 10 % de retraso, sin bajar de 2,5. Sin ninguna
// palabra con carga vale 3,5. Una pregunta o un imperativo al inicio cuentan como carga: abren el gancho de golpe.
const ARRANQUE_MESETA = 0.2;
const ARRANQUE_CAIDA = 11;
const ARRANQUE_PISO = 2.5;
const ARRANQUE_SIN_CARGA = 3.5;
// Abrir con una muletilla de arranque gasta el segundo más caro del reel.
const RESTA_ARRANQUE_FLOJO = 4;

// Destinatario: hablarle a alguien (10), contarlo en primera persona (7,5), una escena con alguien concreto (una
// clienta, mi socio: 6,5) o nadie (4). La escena ajena pesa casi como la propia porque también trae a una persona.
const DESTINO = { segunda: 10, primera: 7.5, escena: 6.5, nadie: 4 };

// Señal rota: 2 o menos. Una sola rota bloquea «listo»; dos rotas a la vez ponen un tope de 52, debajo de «pulir»
// (55): con dos eslabones rotos el gancho hay que rehacerlo, por fuertes que sean los demás.
const SENAL_ROTA = 2;
const ROTAS_PARA_TOPE = 2;
const TOPE_DOS_ROTAS = 52;

// Veredictos. 72 equivale, con los pesos de arriba, a dato y tensión presentes y tres señales más en 7 o arriba.
// Debajo de 55 suelen faltar dato y tensión a la vez. Puntos de partida, no verdades: la memoria del agente puede
// traer su propio «umbral_listo» (entre 60 y 85).
const UMBRAL_LISTO = 72;
const UMBRAL_PULIR = 55;
const UMBRAL_MEMORIA_MIN = 60;
const UMBRAL_MEMORIA_MAX = 85;

// Muletillas de arranque (lista propia): lo que se dice antes de decir algo.
const ARRANQUE_FLOJO = [
  'hola', 'holi', 'buenas', 'buenos dias', 'buenas tardes', 'bueno', 'oye', 'oigan', 'amigos', 'chicos', 'chicas',
  'bienvenidos', 'bienvenidas', 'que tal', 'como estan', 'en este video', 'en este reel', 'hoy les traigo',
  'hoy te traigo', 'les voy a', 'te voy a', 'quiero contarte', 'quiero hablarte', 'el dia de hoy', 'pues',
];

// Frenos (siete): restan puntos y bloquean «listo». El costo dice cuánto daño hace cada uno. Pedir antes de dar y
// prometer resultados garantizados son lo peor (quien lo ve se va y además desconfía); el saludo y el preámbulo
// gastan el arranque; el anzuelo vacío promete sin dato; mayúsculas y arrobas ensucian lo que se lee en pantalla.
const FRENOS = [
  { id: 'saludo', costo: 10, re: /^(hola|holi|buenas|buenos dias|bienvenid|que tal|como estan)\b/ },
  { id: 'preambulo', costo: 10, re: /en este (video|reel)|(les|te) voy a (hablar|contar|ensenar|platicar)|hoy (les|te) (traigo|vengo)|el dia de hoy/ },
  { id: 'pide-antes-de-dar', costo: 14, re: /\b(sigueme|siganme|seguime|dale (like|me gusta)|suscribete|comparte este|guarda este (video|reel) y)/ },
  { id: 'anzuelo-vacio', costo: 8, re: /no vas a creer|te va a volar la cabeza|increible|impresionante|alucinante|brutal|nadie habla de esto/ },
  { id: 'promesa-garantizada', costo: 14, re: /garantizad|100 ?% (seguro|efectivo)|sin esfuerzo|dinero facil|hazte viral|millonari[oa] en/ },
  { id: 'todo-mayusculas', costo: 6, prueba: (t) => { const l = t.replace(/[^\p{L}]/gu, ''); return l.length >= 8 && l === l.toUpperCase(); } },
  { id: 'etiqueta-o-arroba', costo: 6, prueba: (t) => /(^|\s)[#@][\p{L}\p{N}_]/u.test(t) },
];

// Palabras que, después de un número, lo vuelven una cantidad de algo: suman medio punto de concreto.
const UNIDAD_CONTEO = /^(clientes?|clientas?|seguidores?|ventas?|pedidos?|citas?|reels?|veces|personas?|alumnos?|alumnas?|pacientes?|kilos?|litros?|metros?|piezas?|productos?|mensajes?|comentarios?|vistas?|k)$/;
const UNO_TIEMPO = /\bun[ao]?\s+(mes|ano|dia|semana|hora|minuto)\b/;
// Imperativos que abren un gancho hablándole a alguien. Lista propia, de verbos que salen en reels de oficio.
const IMPERATIVOS = /\b(deja|mira|evita|haz|prueba|guarda|copia|cobra|revisa|aprende|olvida|adivina|checa|fijate|imagina|no (hagas|publiques|cobres|compres|uses|firmes|pagues))\b/;
// Personas concretas de una escena ajena: dan un «quién» aunque no sea ni tú ni yo.
const ESCENA_AJENA = /\b(una? (clienta|cliente|paciente|alumna|alumno|vecina|vecino|colega|senora|senor)|mi (socia|socio|mama|papa|jefa|jefe|clienta|cliente))\b/;

const SUGERENCIAS = {
  claridad: 'Déjalo entre 8 y 18 sílabas: una idea y su dato. Corta subordinadas («que… que…»).',
  concreto: 'Pon un número, un nombre o una cantidad real: «3 clientes», «12,500 pesos», «en 2 semanas».',
  tension: 'Di qué se pierde, qué salió mal o qué va contra lo que se cree. Un «pero» o dos puntos ayudan al giro.',
  arranque: 'Mueve la palabra con carga al principio y quita lo que va antes («hola», «bueno», «en este video»).',
  destinatario: 'Háblale a alguien («tu», «te») o cuéntalo en primera persona con lo que te pasó.',
  curiosidad: 'Deja algo abierto: una pregunta, un «casi», dos puntos. No contestes todo en el gancho.',
};

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`gancho.mjs: ${msg}\nPrueba: node gancho.mjs --help\n`);
  process.exit(2);
}

function leerJson(ruta, nombre) {
  try { return JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (e) { salirUso(`no pude leer ${nombre} (${ruta}): ${e.message}`); }
}

export function cargarTension(ruta = path.join(ASSETS, 'tension.json')) {
  const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const prefijos = [];
  const exactas = new Set();
  for (const f of Object.values(j.familias || {})) {
    for (const p of f.prefijos || []) prefijos.push(sinAcentos(p));
    for (const x of f.exactas || []) exactas.add(sinAcentos(x));
  }
  // Frases de varias palabras («a punto de»). Solo letras y espacios: lo demás se descarta al cargar.
  const frases = [];
  for (const f of Object.values(j.familias || {})) {
    for (const x of f.frases || []) {
      const limpia = sinAcentos(x).replace(/[^\p{L} ]/gu, '').trim();
      if (limpia) frases.push(new RegExp(`(^|[^\\p{L}])(${limpia.replace(/ +/g, '\\s+')})(?![\\p{L}])`, 'u'));
    }
  }
  const palabra = (p) => { const w = sinAcentos(p); return exactas.has(w) || prefijos.some((x) => w.startsWith(x)); };
  // Devuelve cada frase encontrada y dónde empieza (el arranque necesita la posición).
  const enTexto = (normalizado) => frases.flatMap((re) => {
    const m = re.exec(normalizado);
    return m ? [{ frase: m[2], indice: m.index + m[1].length }] : [];
  });
  return { palabra, frases: enTexto };
}

export function cargarPatrones(ruta = path.join(ASSETS, 'patrones.json')) {
  const j = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  const porId = new Map((j.patrones || []).map((p) => [p.id, p]));
  const orden = (j.orden && j.orden.length ? j.orden : [...porId.keys()]).filter((id) => porId.has(id));
  const detectores = orden.map((id) => ({ id, familia: porId.get(id).familia, re: new RegExp(porId.get(id).detector, 'u') }));
  return { detectores, patrones: j.patrones || [] };
}

export function clasificar(texto, detectores) {
  const n = sinAcentos(texto).trim();
  for (const d of detectores) if (d.re.test(n)) return d.id;
  return 'otro';
}

const silabasToken = (w) => (/^\d/.test(w) ? silabasDe(numeroDicho(w)) : silabas(w));
const limitar = (x) => Math.max(0, Math.min(10, x));

/** Calcula las seis señales, los frenos, el puntaje y el veredicto de un gancho. */
export function puntuar(texto, { esTension, pesos = PESOS, umbralListo = UMBRAL_LISTO, detectores = [] } = {}) {
  const crudo = String(texto).trim();
  const n = sinAcentos(crudo);
  const toks = palabras(crudo);
  const sil = silabasDe(crudo);

  // claridad
  const ques = (n.match(/\bque\b/g) || []).length;
  const claridad = limitar(10 - Math.max(0, SILABAS_MIN - sil) * RESTA_POR_FALTANTE
    - Math.max(0, sil - SILABAS_MAX) * RESTA_POR_SOBRANTE - Math.max(0, ques - 1) * RESTA_POR_QUE_EXTRA);

  // concreto
  const marcas = marcadoresConcretos(crudo);
  let c = 0;
  for (const m of marcas) {
    if (m.tipo === 'cita') c += 0.5;                                        // una cita ancla, pero no es un dato
    else if (['dinero', 'tiempo', 'porcentaje'].includes(m.tipo)) c += 1.5;  // número con su unidad
    else c += 1;                                                           // cifra, número en palabra, nombre
  }
  toks.forEach((w, i) => { if (i > 0 && UNIDAD_CONTEO.test(sinAcentos(w))) c += 0.5; });
  if (UNO_TIEMPO.test(n)) c += 1;
  const concreto = c === 0 ? CONCRETO_PISO : limitar(CONCRETO_PISO + (10 - CONCRETO_PISO) * (1 - Math.exp(-c / CONCRETO_ESCALA)));

  // tensión: palabras del léxico, frases del léxico («a punto de») y giros
  const conTension = toks.map((w) => esTension.palabra(w));
  const frasesTensas = esTension.frases(n);
  const giro = /\S\s+pero\b/.test(n) || /:\s/.test(n) || /\bde\s+[\d.,]+\s+(\p{L}+\s+)?a\s+[\d.,]+/u.test(n);
  const aciertos = conTension.filter(Boolean).length + frasesTensas.length + (giro ? GIRO_VALE : 0);
  const tension = aciertos === 0 ? TENSION_SIN_ACIERTOS : limitar(TENSION_BASE + TENSION_PASO * Math.sqrt(aciertos));

  // arranque
  const inicio = n.replace(/^[¿¡\s"«“]+/, '');
  const abreFuerte = /^\s*[¿«"“]/.test(crudo) || IMPERATIVOS.test(inicio.split(/\s+/)[0] || '');
  let acum = 0;
  let pos = abreFuerte ? 0 : null;
  const posFrase = frasesTensas.length ? Math.min(...frasesTensas.map((f) => f.indice)) : null;
  toks.forEach((w, i) => {
    const carga = conTension[i] || /^\d/.test(w) || esNumeroDicho(w);
    if (pos === null && carga) pos = sil ? acum / sil : 0;
    acum += silabasToken(w);
  });
  if (posFrase !== null) {
    const silAntes = silabasDe(n.slice(0, posFrase));
    const pf = sil ? silAntes / sil : 0;
    pos = pos === null ? pf : Math.min(pos, pf);
  }
  let arranque = pos === null ? ARRANQUE_SIN_CARGA
    : Math.max(ARRANQUE_PISO, 10 - ARRANQUE_CAIDA * Math.max(0, pos - ARRANQUE_MESETA));
  // Se compara sin signos: «Hola.», «Hola,» y «Hola a todos» abren igual de flojo.
  const inicioLimpio = inicio.replace(/[^\p{L}\s]/gu, ' ').replace(/\s+/g, ' ').trim();
  if (ARRANQUE_FLOJO.some((m) => inicioLimpio === m || inicioLimpio.startsWith(m + ' '))) arranque = Math.max(0, arranque - RESTA_ARRANQUE_FLOJO);

  // destinatario
  const segunda = /\b(tu|tus|te|ti|contigo|vos|usted|ustedes|les)\b/.test(n) || IMPERATIVOS.test(n);
  const primera = /\b(yo|me|mi|mis|conmigo|estuve|tuve|hice|fui|puse|dije|pude|quise|estaba|tenia)\b/.test(n) || /(?<![\p{L}])\p{L}{2,}[éí](?![\p{L}])/u.test(crudo.toLowerCase());
  const destinatario = segunda ? DESTINO.segunda : primera ? DESTINO.primera : ESCENA_AJENA.test(n) ? DESTINO.escena : DESTINO.nadie;

  // curiosidad: parte de 4 y suma por lo que deja abierto
  let cu = 4;
  // Una pregunta, o un «adivina» (pregunta disfrazada de orden), deja la respuesta para después.
  if (/[¿?]/.test(crudo) || /\badivina\b/.test(n)) cu += 3;
  if (/\b(por que|como|cual|cuanto|lo que|asi|esto|este|esta|si)\b/.test(n)) cu += 1.5;
  if (/\b(casi|hasta que|y entonces|pero|a punto de|por poco)\b/.test(n) || /:\s|\.{3}|…/.test(crudo)) cu += 2;
  if ((primera || ESCENA_AJENA.test(n)) && aciertos > 0) cu += 1.5;
  if (/\bporque\b/.test(n)) cu -= 2;
  const curiosidad = limitar(cu);

  const senales = { claridad, concreto, tension, arranque, destinatario, curiosidad };
  for (const k of Object.keys(senales)) senales[k] = Math.round(senales[k] * 10) / 10;

  const frenos = FRENOS.filter((f) => (f.re ? f.re.test(n) : f.prueba(crudo))).map((f) => ({ id: f.id, costo: f.costo }));
  const base = Object.keys(PESOS).reduce((a, k) => a + (pesos[k] ?? 0) * senales[k] / 10, 0);
  // Una señal con peso 0 (la persona la apagó en su memoria) no cuenta como eslabón roto.
  const activas = Object.keys(senales).filter((k) => (pesos[k] ?? 0) > 0);
  const rotas = activas.filter((k) => senales[k] <= SENAL_ROTA);
  let p = base - frenos.reduce((a, f) => a + f.costo, 0);
  if (rotas.length >= ROTAS_PARA_TOPE) p = Math.min(p, TOPE_DOS_ROTAS);
  const puntaje = Math.max(0, Math.round(p));
  const veredicto = puntaje >= umbralListo && rotas.length === 0 && frenos.length === 0 ? 'listo'
    : puntaje >= UMBRAL_PULIR ? 'pulir' : 'rehacer';
  const masBaja = Object.keys(senales).sort((a, b) => senales[a] - senales[b] || (pesos[b] ?? 0) - (pesos[a] ?? 0))[0];
  const sugerencia = frenos.length
    ? `Quita el freno «${frenos[0].id}» primero: resta ${frenos[0].costo} puntos y bloquea «listo».`
    : SUGERENCIAS[masBaja];

  return { texto: crudo, puntaje, veredicto, silabas: sil, senales, rotas, frenos, patron: clasificar(crudo, detectores), senal_mas_baja: masBaja, sugerencia };
}

/** Mezcla los pesos de la memoria con los de fábrica y los lleva a 100. */
export function normalizarPesos(parciales) {
  const p = { ...PESOS };
  for (const [k, v] of Object.entries(parciales || {})) if (k in PESOS && Number.isFinite(Number(v)) && Number(v) >= 0) p[k] = Number(v);
  const suma = Object.values(p).reduce((a, b) => a + b, 0);
  if (!suma) return { ...PESOS };
  for (const k of Object.keys(p)) p[k] = (p[k] * 100) / suma;
  return p;
}

function leerGanchos(args) {
  if (args.textos.length) {
    const llenos = args.textos.map((x) => x.trim()).filter(Boolean);
    if (!llenos.length) salirUso('--texto llegó vacío: escribe el gancho entre comillas');
    return llenos;
  }
  let crudo;
  if (args.archivo) {
    try { crudo = fs.readFileSync(args.archivo, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  } else if (!process.stdin.isTTY) {
    try { crudo = fs.readFileSync(0, 'utf8'); } catch { crudo = ''; }
  }
  if (crudo == null) return [];
  return crudo.split(/\r?\n/).map((l) => l.replace(/^\s*(\d+[.)]|[-*])\s+/, '').trim()).filter((l) => l && !l.startsWith('#'));
}

function main(argv) {
  const args = { textos: [], archivo: null, memoria: null, patrones: null, tension: null, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--texto') args.textos.push(valor());
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--memoria') args.memoria = valor();
    else if (a === '--patrones') args.patrones = valor();
    else if (a === '--tension') args.tension = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  const ganchos = leerGanchos(args);
  if (!ganchos.length) salirUso('no recibí ningún gancho (usa --texto, --archivo o mándalos por stdin)');

  const avisos = [];
  let pesos = { ...PESOS };
  let umbralListo = UMBRAL_LISTO;
  let factores = {};
  if (args.memoria) {
    if (!fs.existsSync(args.memoria)) avisos.push(`No encontré ${args.memoria}; uso los valores de fábrica.`);
    else {
      const leida = leerJson(args.memoria, 'la memoria');
      const esObjeto = leida && typeof leida === 'object' && !Array.isArray(leida);
      if (!esObjeto) avisos.push(`${args.memoria} no es un objeto JSON; uso los valores de fábrica.`);
      const m = esObjeto ? leida : {};
      if (m.pesos && Object.keys(m.pesos).length) pesos = normalizarPesos(m.pesos);
      if (m.umbral_listo != null) {
        const u = Number(m.umbral_listo);
        if (u >= UMBRAL_MEMORIA_MIN && u <= UMBRAL_MEMORIA_MAX) umbralListo = u;
        else avisos.push(`umbral_listo=${m.umbral_listo} está fuera de ${UMBRAL_MEMORIA_MIN}-${UMBRAL_MEMORIA_MAX}; uso ${UMBRAL_LISTO}.`);
      }
      factores = m.patrones || {};
    }
  }
  let esTension;
  let cat;
  try { esTension = cargarTension(args.tension || undefined); } catch (e) { salirUso(`no pude leer el léxico de tensión: ${e.message}`); }
  try { cat = cargarPatrones(args.patrones || undefined); } catch (e) { salirUso(`no pude leer los patrones: ${e.message}`); }

  const resultados = ganchos.map((g) => puntuar(g, { esTension, pesos, umbralListo, detectores: cat.detectores }));
  const ordenados = [...resultados].sort((a, b) => b.puntaje - a.puntaje);
  const mejor = ordenados[0];
  // Orden de sugerencia de patrones: el factor de la memoria (0,6 a 1,6) multiplica la prioridad, no el puntaje.
  const ordenPatrones = cat.patrones.map((p) => ({ id: p.id, factor: Number(factores[p.id]?.factor ?? 1) }))
    .sort((a, b) => b.factor - a.factor).map((p) => p.id);

  const salida = { mejor: mejor.texto, veredicto_mejor: mejor.veredicto, umbral_listo: umbralListo, pesos, ganchos: ordenados, orden_patrones: ordenPatrones, avisos };
  if (args.json) process.stdout.write(JSON.stringify(salida, null, 2) + '\n');
  else {
    for (const a of avisos) process.stdout.write(`Aviso: ${a}\n`);
    for (const r of ordenados) {
      process.stdout.write(`\n${r.puntaje.toString().padStart(3)} · ${r.veredicto.toUpperCase()} · ${r.patron} · ${r.silabas} sílabas\n  «${r.texto}»\n`);
      process.stdout.write('  ' + Object.entries(r.senales).map(([k, v]) => `${k} ${v}`).join(' · ') + '\n');
      if (r.frenos.length) process.stdout.write(`  Frenos: ${r.frenos.map((f) => `${f.id} (−${f.costo})`).join(', ')}\n`);
      process.stdout.write(`  Sugerencia: ${r.sugerencia}\n`);
    }
    process.stdout.write(`\nMejor: «${mejor.texto}» (${mejor.puntaje}, ${mejor.veredicto}).\n`);
  }
  process.exit(mejor.veredicto === 'listo' ? 0 : 1);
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
