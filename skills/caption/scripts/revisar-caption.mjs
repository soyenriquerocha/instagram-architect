#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-caption.mjs: revisa el texto que acompaña una publicación de Instagram con 12 revisiones por código
// (largo, primera línea, párrafos, un pedido, palabra clave, enlaces, etiquetas, emojis, búsqueda, promesas y trato).
// Los límites de la plataforma no están en el código: vienen de assets/limites.json, con fecha y fuente.
// Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinAcentos, marcadoresConcretos, pedidos } from './_texto.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));

const AYUDA = `revisar-caption.mjs: revisa el texto de una publicación de Instagram.

Uso:
  node revisar-caption.mjs --archivo caption.md [opciones]
  cat caption.md | node revisar-caption.mjs [opciones]

Opciones:
  --papel acompana|protagonista  «acompana»: el reel o el carrusel ya dicen la idea (por defecto).
                                 «protagonista»: el texto es la pieza.
  --temas "a,b"                  Temas por los que te deberían encontrar; se buscan en el cuerpo del texto.
  --palabra CLAVE                Palabra clave que se pide comentar; se comprueba que sea esa.
  --sin-emojis                   Cualquier emoji es falla (para quien no los usa).
  --limites <json>               Límites de la plataforma (por defecto assets/limites.json).
  --json                         Imprime el resultado como JSON.
  --help                         Muestra esta ayuda.

Veredicto: «listo» (sin fallas ni avisos) · «revisar» (solo avisos) · «corregir» (alguna falla).
Salida: 0 = listo o revisar · 1 = corregir · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

// Criterio propio, no una cifra de Instagram (no la publica): cuánto se ve antes de «más» cambia según el teléfono,
// el tamaño de letra y la versión de la app. Con 110 caracteres la primera línea cabe aun en pantallas chicas: es un
// margen prudente, no un máximo de la plataforma.
const VISIBLE = 110;
// Unas 4 o 5 líneas de teléfono. Un párrafo más largo se ve como bloque y se salta.
const PARRAFO_MAX = 280;
// Largo cómodo según el papel: un texto que acompaña a un video no se lee si pasa de una pantalla (900); uno que es
// la pieza puede ocupar dos (1600). No es el máximo de Instagram, es lo que se lee de verdad.
const COMODO = { acompana: 900, protagonista: 1600 };
// Las etiquetas sirven para clasificar el tema, y eso se logra con pocas. Más de 3 empieza a verse como relleno.
const ETIQUETAS_RECOMENDADAS = 3;
// Un emoji por párrafo como mucho: más que eso compite con el texto en vez de ayudar a leerlo.
const EMOJIS_POR_PARRAFO = 1;
// Largo de la palabra clave: con menos de 3 letras se confunde con una respuesta cualquiera («SI», «YA»); con más de
// 12 la gente la escribe mal.
const CLAVE_MIN = 3;
const CLAVE_MAX = 12;
// Instagram cambia sus límites varias veces al año; medio año es lo más que conviene confiar sin volver a mirar.
const CADUCA_DIAS = 180;

// Etiquetas de relleno, por regla y no por lista larga. Criterio propio: una etiqueta es relleno cuando no dice nada
// del tema de la pieza, y eso pasa de tres maneras. Cada patrón cubre las variantes (plural, país, año) sin tener que
// enumerarlas:
//   1. Nombra la plataforma o el formato y nada más (#instagram, #reels, #igmexico): todo en Instagram es eso.
//   2. Pide interacción en vez de describir (#sigueme, #dalelike, #masseguidores, #likeforlike).
//   3. Promete alcance o moda (#viral, #parati, #tendencias2026, #explorar, #fyp, la única en inglés que se cuela
//      igual en cuentas en español).
// Más 4 palabras genéricas en español que se ponen «por poner» (#contenido, #fotodeldia…).
const RELLENO_PATRONES = [
  /^(instagram|insta|ig|reels?)(mexico|mx|latam|latino|latina|espana|colombia|argentina|peru|chile)?$/,
  /^(sigue(me|nos)|siganme|dale(like|follow)|like(s|for|4)|follow|seguidores|masseguidores)/,
  /^(viral|parati|tendencias?|explorar|fyp)/,
];
const RELLENO_GENERICAS = new Set(['contenido', 'contenidodigital', 'fotodeldia', 'videodeldia']);
const esRelleno = (e) => {
  const t = sinAcentos(e).toLowerCase();
  return RELLENO_GENERICAS.has(t) || RELLENO_PATRONES.some((r) => r.test(t));
};

// Promesas que no se pueden cumplir (lista propia). Una sola basta para corregir.
export const PROMESAS = [
  /garantizad[oa]s?/, /resultados? asegurados?/, /dinero facil/, /sin esfuerzo/, /100 ?% (seguro|efectivo|garantizado)/,
  /hazte (rico|millonario|viral)/, /exito asegurado/,
  /\bte (lo )?garantizo\b/, /\bgarantia de (resultados|seguidores|ventas)\b/,
  /\b\d[\d.,]*k? (seguidores|ventas|clientes|vistas)\b[^.!?\n]{0,30}\ben \d+ (dias|semanas|meses|horas)\b/,
  /\b(gana|ganar|ganaras|baja|bajar|bajaras|factura|facturar|facturaras|duplica|triplica)\b[^.!?\n]{0,40}\ben \d+ (dias|semanas|horas)\b/,
  /\ben \d+ (dias|semanas|horas)\b[^.!?\n]{0,40}\b(gana|ganar|ganaras|baja|bajar|bajaras|factura|facturar|facturaras|duplica|triplica)/,
];

// Palabras de tensión cortas para la primera línea (la skill caption no depende del léxico de reel).
const TENSION_CORTA = /\b(perd\w*|pierd\w*|error\w*|equivoc\w*|nunca|nadie|deja|dejes|sin|mito|mentira|casi|cuidado|caro|cuesta|miedo|riesgo|evita\w*|peor|secreto|quebr\w*|fall\w*)\b/;

const URL = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|mx|net|org|co|io|shop|store|link|ly|me|app)(\/\S*)?(?=\s|$|[),.!?])/i;
const EMOJI = /\p{Extended_Pictographic}/gu;

// Marcas de trato. El voseo se busca con tildes (comentá ≠ comenta).
const TRATO = {
  tu: /\b(tu|tus|te|ti|contigo|tienes|puedes|quieres|sabes|eres|haz|dime|cuentame|escribeme|sigueme)\b/,
  usted: /\b(usted|le invito|lo invito|la invito|le recomiendo|puede usted|digame|cuenteme|escribame|sigame)\b/,
  vos: /(^|[^\p{L}])(vos|tenés|podés|querés|sabés|sos|hacé|mirá|comentá|guardá|compartí|escribime|seguime|contame|decime)(?![\p{L}])/u,
};

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`revisar-caption.mjs: ${msg}\nPrueba: node revisar-caption.mjs --help\n`);
  process.exit(2);
}

/** Lee limites.json y devuelve sus valores más los avisos de fecha. Nunca falla por un límite sin verificar. */
export function leerLimites(ruta, hoy = new Date()) {
  const avisos = [];
  let j;
  try { j = JSON.parse(fs.readFileSync(ruta, 'utf8')); } catch (e) {
    return { valores: {}, avisos: [`No pude leer ${ruta} (${e.message}): reviso sin límites de la plataforma.`] };
  }
  const valores = j.valores || {};
  if (!j.verificado) {
    avisos.push('Límite sin verificar: assets/limites.json no tiene fecha de verificación; no reviso contra el máximo de Instagram.');
    return { valores: {}, avisos, verificado: null };
  }
  const dias = Math.floor((hoy - new Date(j.verificado)) / 86400000);
  if (!(dias >= 0)) avisos.push(`La fecha de verificación (${j.verificado}) no se entiende; revísala.`);
  else if (dias > CADUCA_DIAS) avisos.push(`Los límites se verificaron hace ${dias} días (más de ${CADUCA_DIAS}); conviene volver a mirarlos en ${j.fuente}.`);
  return { valores, avisos, verificado: j.verificado };
}

const nivelDe = (falla, aviso) => (falla ? 'falla' : aviso ? 'aviso' : 'pasa');

/** Revisa un caption y devuelve las 12 revisiones, lo visible antes de «más» y el veredicto. */
export function revisar(texto, { papel = 'acompana', temas = [], palabra = null, sinEmojis = false, limites = {} } = {}) {
  // Los títulos Markdown del archivo («# Caption», «## Versión 2») no son parte del caption: se quitan los del
  // inicio. Una etiqueta (#palabra, sin espacio) sí es parte del texto y se queda.
  const t = String(texto ?? '').replace(/\r\n/g, '\n').trim().replace(/^(?:#{1,6}[ \t]+[^\n]*\n+)+/, '').trim();
  const lineas = t.split('\n');
  const primera = (lineas.find((l) => l.trim()) || '').trim();
  const parrafos = t.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const n = sinAcentos(t);
  const etiquetas = [...t.matchAll(/(^|\s)#([\p{L}\p{N}_]+)/gu)].map((m) => m[2]);
  const cuerpo = t.replace(/(^|\s)#[\p{L}\p{N}_]+/gu, ' ');
  const r = [];
  const add = (id, nivel, detalle) => r.push({ id, nivel, detalle });

  // 1 largo
  const largo = [...t].length;
  const max = Number(limites.caption_max) || null;
  const comodo = COMODO[papel] ?? COMODO.acompana;
  add('largo', nivelDe(max && largo > max, largo > comodo),
    max && largo > max ? `${largo} caracteres: pasa el máximo de ${max}.`
      : largo > comodo ? `${largo} caracteres: más de ${comodo}, lo cómodo para un texto «${papel}».` : `${largo} caracteres.`);

  // 2 primera línea
  const largoPrimera = [...primera].length;
  let corte = '';
  if (largoPrimera > VISIBLE) {
    const visible = [...primera].slice(0, VISIBLE).join('');
    corte = visible.replace(/\s+\S*$/, '');
  }
  add('primera-linea', nivelDe(largoPrimera > VISIBLE, false),
    largoPrimera > VISIBLE ? `La primera línea tiene ${largoPrimera} caracteres; se corta en «${corte}…». Déjala en ${VISIBLE} o menos.` : `${largoPrimera} caracteres, se ve completa.`);

  // 3 primera línea concreta
  const concreta = marcadoresConcretos(primera).length > 0 || TENSION_CORTA.test(sinAcentos(primera));
  add('primera-linea-concreta', nivelDe(false, !concreta), concreta ? 'Trae un dato o algo en juego.' : 'La primera línea no trae ningún dato ni nada en juego: dale una cifra, un nombre o una pérdida.');

  // 4 párrafos
  const largos = parrafos.filter((p) => [...p].length > PARRAFO_MAX);
  const sinAire = parrafos.length === 1 && lineas.filter((l) => l.trim()).length > 3 && largo > PARRAFO_MAX;
  add('parrafos', nivelDe(false, largos.length || sinAire),
    largos.length ? `${largos.length} párrafo(s) de más de ${PARRAFO_MAX} caracteres: pártelos.`
      : sinAire ? 'No hay línea en blanco entre párrafos: se ve como un bloque.' : `${parrafos.length} párrafo(s), con aire.`);

  // 5 un pedido
  const fams = [...new Set(pedidos(cuerpo).map((p) => p.familia))];
  add('un-pedido', nivelDe(fams.length > 1, fams.length === 0),
    fams.length > 1 ? `Pide ${fams.length} cosas (${fams.join(', ')}): deja una.` : fams.length ? `Un pedido: ${fams[0]}.` : 'No pide nada: cierra con un pedido.');

  // 6 palabra clave
  let claveDetalle = 'No pide comentar una palabra clave.';
  let claveFalla = false;
  // El verbo se busca sin importar mayúsculas ([Cc]), pero la palabra clave sí: va en mayúsculas o entre comillas.
  const VERBO = '(?:[Cc]oment[aeá]n?|[Ee]scrib[ea]n?|[Ee]scribí|[Pp]on(?:e|é|gan)?)\\s+(?:la palabra\\s+)?';
  const mClave = cuerpo.match(new RegExp(`(?<![\\p{L}])${VERBO}[«"“]?((?:\\p{Lu}[\\p{Lu}\\p{N}]+[ \\t]*)+)(?![\\p{Ll}])`, 'u'))
    || cuerpo.match(new RegExp(`(?<![\\p{L}])${VERBO}[«"“]([^»"”]+)[»"”]`, 'u'));
  if (mClave) {
    const crudo = mClave[1].trim();
    const partes = crudo.split(/\s+/).filter(Boolean);
    const w = partes[0] || '';
    const problemas = [];
    if (partes.length > 1) problemas.push(`son ${partes.length} palabras («${crudo}»); debe ser una`);
    if (w !== w.toUpperCase()) problemas.push('debe ir en mayúsculas');
    if (sinAcentos(w) !== w.toLowerCase()) problemas.push('sin tildes (la gente la escribe sin ellas y no coincide)');
    if (w.length < CLAVE_MIN || w.length > CLAVE_MAX) problemas.push(`de ${CLAVE_MIN} a ${CLAVE_MAX} letras`);
    if (palabra && w !== palabra) problemas.push(`se pidió «${palabra}» y el texto dice «${w}»`);
    claveFalla = problemas.length > 0;
    claveDetalle = claveFalla ? `Palabra clave: ${problemas.join('; ')}.` : `Palabra clave «${w}», bien.`;
  } else if (palabra) {
    claveFalla = true;
    claveDetalle = `Se pidió la palabra clave «${palabra}» y el texto no pide comentarla.`;
  }
  add('palabra-clave', nivelDe(claveFalla, false), claveDetalle);

  // 7 enlaces
  const url = t.match(URL);
  add('enlaces', nivelDe(!!url, false), url ? `Trae un enlace («${url[0]}»): en el texto no se puede tocar. Ponlo en la bio o en una historia.` : 'Sin enlaces.');

  // 8 etiquetas
  const maxEt = Number(limites.etiquetas_max) || null;
  const relleno = etiquetas.filter(esRelleno);
  // «Solo al final»: todas las etiquetas en el último párrafo. Una etiqueta en medio del texto corta la lectura.
  const antesDelFinal = parrafos.slice(0, -1).some((p) => /(^|\s)#[\p{L}\p{N}_]/u.test(p));
  const detEt = [];
  if (maxEt && etiquetas.length > maxEt) detEt.push(`${etiquetas.length} etiquetas pasan el máximo de ${maxEt}`);
  else if (etiquetas.length > ETIQUETAS_RECOMENDADAS) detEt.push(`${etiquetas.length} etiquetas; con ${ETIQUETAS_RECOMENDADAS} alcanza`);
  if (relleno.length) detEt.push(`de relleno: ${relleno.map((e) => '#' + e).join(' ')}`);
  if (antesDelFinal) detEt.push('van solo al final, no en medio del texto');
  add('etiquetas', nivelDe(maxEt && etiquetas.length > maxEt, detEt.length > 0), detEt.length ? detEt.join('; ') + '.' : `${etiquetas.length} etiqueta(s).`);

  // 9 emojis
  const emojis = t.match(EMOJI) || [];
  const muchos = parrafos.some((p) => (p.match(EMOJI) || []).length > EMOJIS_POR_PARRAFO);
  const seguidos = /\p{Extended_Pictographic}️?[‍️\p{M}]*\s*\p{Extended_Pictographic}/u.test(t);
  if (sinEmojis) add('emojis', nivelDe(emojis.length > 0, false), emojis.length ? `Trae ${emojis.length} emoji(s) y la persona no los usa.` : 'Sin emojis.');
  else add('emojis', nivelDe(false, muchos || seguidos), muchos || seguidos ? 'Más de un emoji por párrafo o dos seguidos: deja uno donde ayude.' : `${emojis.length} emoji(s).`);

  // 10 búsqueda
  const faltan = temas.filter((tema) => !sinAcentos(cuerpo).includes(sinAcentos(tema).trim()));
  add('busqueda', nivelDe(false, faltan.length > 0), !temas.length ? 'Sin temas que revisar.'
    : faltan.length ? `No aparece en el texto como palabras normales: ${faltan.map((x) => `«${x}»`).join(', ')}.` : 'Cada tema aparece en el texto.');

  // 11 promesas
  const promesa = PROMESAS.map((re) => n.match(re)).find(Boolean);
  add('promesas', nivelDe(!!promesa, false), promesa ? `Promete lo que no se puede asegurar («${promesa[0]}»).` : 'Sin promesas garantizadas.');

  // 12 trato
  const bajo = t.toLowerCase();
  const tratos = Object.entries(TRATO).filter(([k, re]) => re.test(k === 'vos' ? bajo : n)).map(([k]) => k);
  add('trato', nivelDe(false, tratos.length > 1), tratos.length > 1 ? `Mezcla trato: ${tratos.join(' y ')}. Elige uno.` : tratos.length ? `Trato: ${tratos[0]}.` : 'Sin marcas de trato.');

  const fallas = r.filter((x) => x.nivel === 'falla').length;
  const avisos = r.filter((x) => x.nivel === 'aviso').length;
  const veredicto = fallas ? 'corregir' : avisos ? 'revisar' : 'listo';
  const visible = largoPrimera > VISIBLE ? corte + '…' : primera;
  return { papel, visible_antes_de_mas: visible, caracteres: largo, revisiones: r, fallas, avisos, veredicto };
}

function main(argv) {
  const args = { archivo: null, papel: 'acompana', temas: [], palabra: null, sinEmojis: false, limites: path.join(AQUI, '..', 'assets', 'limites.json'), json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--papel') args.papel = sinAcentos(valor());
    else if (a === '--temas') args.temas = valor().split(',').map((x) => x.trim()).filter(Boolean);
    else if (a === '--palabra') args.palabra = valor().trim();
    else if (a === '--sin-emojis') args.sinEmojis = true;
    else if (a === '--limites') args.limites = valor();
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!['acompana', 'protagonista'].includes(args.papel)) salirUso('--papel debe ser «acompana» o «protagonista»');
  let texto = null;
  if (args.archivo) {
    try { texto = fs.readFileSync(args.archivo, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  } else if (!process.stdin.isTTY) {
    try { texto = fs.readFileSync(0, 'utf8'); } catch { texto = null; }
  }
  if (!texto || !texto.trim()) salirUso('no recibí ningún texto (usa --archivo o mándalo por stdin)');

  const lim = leerLimites(args.limites);
  const r = revisar(texto, { papel: args.papel, temas: args.temas, palabra: args.palabra, sinEmojis: args.sinEmojis, limites: lim.valores });
  r.avisos_limites = lim.avisos;

  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const a of lim.avisos) process.stdout.write(`Aviso: ${a}\n`);
    process.stdout.write(`Se ve antes de "más": ${r.visible_antes_de_mas}\n\n`);
    r.revisiones.forEach((x, i) => process.stdout.write(`${String(i + 1).padStart(2)}. ${x.nivel.toUpperCase().padEnd(5)} · ${x.id} · ${x.detalle}\n`));
    process.stdout.write(`\nVeredicto: ${r.veredicto} (${r.fallas} falla(s), ${r.avisos} aviso(s)).\n`);
  }
  process.exit(r.fallas ? 1 : 0);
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
