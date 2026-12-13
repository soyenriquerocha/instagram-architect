#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// detectar.mjs: mide siete señales de estilo en un texto en español y da un veredicto: «suena a ti», «casi» o
// «suena a máquina». No es un detector comercial de IA ni promete pasar ninguno: mide rasgos de escritura que una
// persona puede corregir. Solo librería estándar.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cargarLexico, cargarMemoria, buscarLexico, buscarEstructuras, contarInvisibles, plano, regexDeFrase,
  LEXICO_POR_DEFECTO } from './_lexico.mjs';
import { frases, palabras, silabasDe, marcadoresConcretos, sinAcentos } from './_texto.mjs';

// Peso de cada señal (suman 100). Concreto y muletillas pesan más porque son lo que más delata un texto en serie y lo
// que más fácil se arregla; huella pesa poco porque se limpia con un script; voz pesa poco porque depende de que
// voz.md esté bien escrita.
export const PESOS = { ritmo: 15, concreto: 20, muletillas: 20, huella: 10, oralidad: 15, estructura: 15, voz: 5 };

// Anclas de cada señal: [valor que da 0, valor que da 10]; entre las dos, línea recta.
export const ANCLAS = {
  // Variación del largo de frases en sílabas. 0,25: frases de molde, todas iguales. 0,65: alguien que habla, con
  // frases de tres palabras junto a otras de veinte.
  ritmo: [0.25, 0.65],
  // Marcadores concretos (cifras, dinero, tiempo, nombres, citas) por cada 100 palabras. 5 ya es un texto con hechos.
  concreto: [0, 5],
  // Aciertos del léxico por cada 100 palabras (frase = 2, palabra = 1). Con 3 ya se nota la plantilla.
  muletillas: [3, 0],
  // Huellas tipográficas por cada 500 caracteres. 4 en un párrafo es pegar sin mirar.
  huella: [4, 0],
  // Rasgos de habla por cada 100 palabras. 6 o más suena a alguien contándote algo.
  oralidad: [0, 6],
  // Estructuras de plantilla por cada 100 palabras. Con 2 el texto ya se ve armado.
  estructura: [2, 0],
};

// Con menos de 30 palabras solo se miden muletillas, huella y estructura: 30 es un caption corto de tres o cuatro
// frases; por debajo (un comentario, una respuesta) no hay ritmo, oralidad ni datos que medir con justicia.
export const MIN_PALABRAS = 30;
// Frases mínimas para medir el ritmo: con 5 ya hay suficientes largos distintos para que la variación diga algo; con
// menos, una sola frase corta o larga mueve todo el número.
const FRASES_MIN_RITMO = 5;
// Umbral de «suena a ti» (0 a 100) y piso de cada señal: un promedio alto no tapa una señal en el suelo.
export const UMBRAL_TI = 75;
const PISO_SENAL = 5;
// Umbral de «casi»: por debajo, el texto necesita rehacerse más que retocarse.
export const UMBRAL_CASI = 58;
// Pronombres de primera persona y de segunda como objeto («te», «ti», «contigo», «vos»): cuentan medio punto porque
// aparecen mucho. El posesivo «tu/tus» NO cuenta: es justo lo que más usa un texto de folleto («tu marca», «tu
// audiencia») y llenaría la señal de oralidad sin que nadie esté hablando.
const PESO_PERSONA = 0.5;
// Voz: cuánto resta cada frase de «lo que nunca diría» y a cuánto baja si en un texto largo no aparece ningún giro.
const RESTA_NUNCA = 3;
const TOPE_SIN_GIRO = 6;
// Palabras a partir de las cuales se espera ver al menos un giro propio de la persona.
const PALABRAS_PARA_GIRO = 80;

// Arranques de frase que delatan habla (en español no hay contracciones como en inglés: se nota en cómo se arranca).
const ARRANQUES = /^(y|pero|o sea|es que)\b/;
const PERSONA = /(?<![\p{L}])(yo|me|mi|mis|conmigo|te|ti|contigo|vos|nosotros|nos)(?![\p{L}])/gu;
const DIMINUTIVO = /(?<![\p{L}])\p{L}{2,}(?:it|ill)[oa]s?(?![\p{L}])/gu;
// Palabras que terminan como diminutivo sin serlo.
const NO_DIMINUTIVOS = new Set(['bonito', 'bonita', 'favorito', 'favorita', 'infinito', 'exquisito', 'gratuito',
  'gratuita', 'maldito', 'requisito', 'circuito', 'distrito', 'delito', 'apetito', 'proposito', 'exito', 'credito',
  'merito', 'transito', 'explicito', 'implicito', 'cartilla', 'semilla', 'mantequilla', 'pesadilla', 'tortilla',
  'ventanilla', 'sencillo', 'sencilla', 'amarillo', 'amarilla', 'castillo', 'cuchillo', 'martillo', 'bolsillo',
  'ladrillo', 'pasillo', 'orilla', 'silla', 'rodilla', 'maravilla', 'costilla', 'zapatilla', 'pastilla', 'mejilla',
  // verbos y sustantivos que terminan en -ita/-ito sin ser diminutivos
  'necesita', 'necesito', 'necesitas', 'visita', 'visitas', 'invita', 'invito', 'evita', 'evito', 'limita', 'imita',
  'grita', 'medita', 'edita', 'solicita', 'felicito', 'permita', 'habita', 'deposito', 'bendito', 'bendita']);

const AYUDA = `detectar.mjs: mide si un texto en español suena a persona o a plantilla

Uso:
  node detectar.mjs --archivo <texto> [opciones]
  node detectar.mjs --antes <original> --despues <nuevo> [opciones]
  cat texto.txt | node detectar.mjs [opciones]

Opciones:
  --voz <voz.md>        memoria/voz.md: suma la señal «voz» («lo que nunca diría» resta; un giro propio ayuda).
  --memoria <ruta>      memoria/lexico.json: «permitidas» no cuentan como muletilla; «vetadas» cuentan doble.
  --lexico <ruta>       Otro léxico (por defecto, assets/lexico.json de la skill).
  --json                Salida en JSON.
  --help                Esta ayuda.

Siete señales de 0 a 10 (10 = suena a persona): ritmo 15 · concreto 20 · muletillas 20 · huella 10 · oralidad 15 ·
estructura 15 · voz 5 (solo con --voz). Las señales sin dato se excluyen y sus pesos se reparten. Con menos de
${MIN_PALABRAS} palabras solo cuentan muletillas, huella y estructura.
Puntaje = promedio ponderado × 10. «suena a ti» si es ${UMBRAL_TI} o más, ninguna señal baja de ${PISO_SENAL} y no hay
muletillas de frase ni vetadas · «casi» si es ${UMBRAL_CASI} o más · «suena a máquina» si es menos.
Mide estilo; no es un detector comercial de IA y no promete pasar ninguno.

Salida: 0 = «suena a ti» · 1 = «casi» o «suena a máquina» · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

const interpolar = (v, [cero, diez]) => Math.max(0, Math.min(10, ((v - cero) / (diez - cero)) * 10));
const red = (x, d = 1) => Math.round(x * 10 ** d) / 10 ** d;

/** Lee las listas «Palabras y giros que sí usa» y «Lo que nunca diría» de memoria/voz.md. */
export function leerVoz(textoVoz) {
  const secciones = {};
  let actual = null;
  for (const linea of String(textoVoz).split('\n')) {
    const h = linea.match(/^#{2,3}\s+(.*)$/);
    if (h) {
      const t = sinAcentos(h[1]);
      actual = /nunca/.test(t) ? 'nunca' : /(si usa|giros)/.test(t) ? 'giros' : null;
      if (actual) secciones[actual] = secciones[actual] || [];
      continue;
    }
    if (!actual || !linea.trim()) continue;
    // Toma lo que está entre «» o comillas; si no hay, la línea sin viñeta, partida por comas.
    const citas = [...linea.matchAll(/«([^»]+)»|"([^"]+)"|“([^”]+)”/g)].map((m) => m[1] ?? m[2] ?? m[3]);
    const items = citas.length ? citas : linea.replace(/^\s*[-*]\s*/, '').split(/[,;]/);
    for (const it of items.map((x) => x.trim()).filter(Boolean)) {
      if (/^[A-ZÁÉÍÓÚÑ_]+$/.test(it) || it.startsWith('…')) continue; // campo sin llenar de la plantilla
      secciones[actual].push(it);
    }
  }
  return { giros: secciones.giros || [], nunca: secciones.nunca || [] };
}

/** Mide las siete señales. Devuelve { puntaje, veredicto, senales, detalle }. */
export function medir(texto, { lex, mem, voz } = {}) {
  lex = lex || cargarLexico(LEXICO_POR_DEFECTO);
  mem = mem || cargarMemoria();
  const P = palabras(texto);
  const n = P.length;
  const por100 = (x) => (n ? (x / n) * 100 : 0);
  const F = frases(texto);
  const largo = n >= MIN_PALABRAS;
  const senales = {};
  const detalle = { palabras: n, frases: F.length };

  // ritmo
  if (largo && F.length >= FRASES_MIN_RITMO) {
    const L = F.map(silabasDe).filter((x) => x > 0);
    const m = L.reduce((a, b) => a + b, 0) / L.length;
    const cv = Math.sqrt(L.reduce((a, b) => a + (b - m) ** 2, 0) / L.length) / m;
    detalle.variacion = red(cv, 2);
    senales.ritmo = interpolar(cv, ANCLAS.ritmo);
  }
  // concreto
  if (largo) {
    const c = marcadoresConcretos(texto).length;
    detalle.concretos = c;
    senales.concreto = interpolar(por100(c), ANCLAS.concreto);
  }
  // muletillas
  const aciertos = buscarLexico(texto, lex, mem);
  const deFrase = aciertos.filter((a) => a.tipo === 'muletilla' || a.tipo === 'vetada').length;
  const sueltas = aciertos.filter((a) => a.tipo === 'palabra').length;
  detalle.muletillas = aciertos.map((a) => a.texto);
  senales.muletillas = interpolar(por100(deFrase * 2 + sueltas), ANCLAS.muletillas);
  // huella
  const curvas = mem.comillas === 'igual' ? 0 : (texto.match(/[“”‘’„]/g) || []).length;
  const huellas = contarInvisibles(texto) + (texto.match(/(?<=\S)[ \t]*—/g) || []).length + curvas +
    (texto.match(/…/g) || []).length;
  detalle.huellas = huellas;
  senales.huella = interpolar(texto.length ? (huellas / texto.length) * 500 : 0, ANCLAS.huella);
  // oralidad
  if (largo) {
    const pl = plano(texto);
    const arranques = F.filter((f) => ARRANQUES.test(sinAcentos(f))).length;
    const preguntas = (texto.match(/\?/g) || []).length;
    const persona = (pl.match(PERSONA) || []).length * PESO_PERSONA;
    const dimin = (pl.match(DIMINUTIVO) || []).filter((w) => !NO_DIMINUTIVOS.has(w)).length;
    const coloq = lex.coloquialesRe.reduce((a, re) => a + (pl.match(new RegExp(re.source, re.flags)) || []).length, 0);
    const cortas = F.filter((f) => palabras(f).length <= 4).length;
    const total = arranques + preguntas + persona + dimin + coloq + cortas;
    detalle.oralidad = { arranques, preguntas, persona, diminutivos: dimin, coloquiales: coloq, cortas };
    senales.oralidad = interpolar(por100(total), ANCLAS.oralidad);
  }
  // estructura
  const estructuras = buscarEstructuras(texto, lex);
  detalle.estructuras = estructuras.map((e) => e.id);
  senales.estructura = interpolar(por100(estructuras.length), ANCLAS.estructura);
  // voz
  if (voz && (voz.giros.length || voz.nunca.length)) {
    const pl = plano(texto);
    const presentes = voz.nunca.filter((x) => regexDeFrase(x).test(pl));
    let v = 10 - RESTA_NUNCA * presentes.length;
    const conGiro = voz.giros.some((x) => regexDeFrase(x).test(pl));
    if (n > PALABRAS_PARA_GIRO && voz.giros.length && !conGiro) v = Math.min(v, TOPE_SIN_GIRO);
    detalle.voz = { nunca_presentes: presentes, con_giro: conGiro };
    senales.voz = Math.max(0, v);
  }

  const ks = Object.keys(senales);
  const pesoTotal = ks.reduce((a, k) => a + PESOS[k], 0);
  const puntaje = Math.round((ks.reduce((a, k) => a + PESOS[k] * senales[k], 0) / pesoTotal) * 10);
  const minimo = Math.min(...ks.map((k) => senales[k]));
  const veredicto = puntaje >= UMBRAL_TI && minimo >= PISO_SENAL && deFrase === 0 ? 'suena a ti'
    : puntaje >= UMBRAL_CASI ? 'casi' : 'suena a máquina';
  const redondeadas = Object.fromEntries(ks.map((k) => [k, red(senales[k])]));
  const masBaja = ks.sort((a, b) => senales[a] - senales[b])[0];
  return { puntaje, veredicto, senales: redondeadas, senal_mas_baja: masBaja, detalle };
}

function leerArchivo(r) {
  try {
    return fs.readFileSync(r, 'utf8');
  } catch {
    salirUso(`no pude leer ${r}`);
  }
}

function imprimirUno(titulo, r) {
  const l = [`${titulo}: ${r.puntaje}/100 · ${r.veredicto}`];
  for (const [k, v] of Object.entries(r.senales)) l.push(`  ${k.padEnd(11)} ${String(v).padStart(4)} / 10`);
  if (r.detalle.muletillas.length) l.push(`  muletillas encontradas: ${r.detalle.muletillas.map((m) => `«${m}»`).join(', ')}`);
  if (r.detalle.estructuras.length) l.push(`  estructuras: ${r.detalle.estructuras.join(', ')}`);
  l.push(`  señal más baja: ${r.senal_mas_baja}`);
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
    if (a === '--help' || a === '-h') {
      process.stdout.write(AYUDA + '\n');
      process.exit(0);
    } else if (a === '--json') o.json = true;
    else if (a === '--archivo') o.archivo = valor();
    else if (a === '--antes') o.antes = valor();
    else if (a === '--despues') o.despues = valor();
    else if (a === '--voz') o.voz = valor();
    else if (a === '--memoria') o.memoria = valor();
    else if (a === '--lexico') o.lexico = valor();
    else salirUso(`no conozco la opción «${a}»`);
  }
  if ((o.antes && !o.despues) || (!o.antes && o.despues)) salirUso('--antes y --despues van juntos');
  if (o.archivo && o.antes) salirUso('usa --archivo o --antes/--despues, no los dos');
  let lex, mem;
  try {
    lex = cargarLexico(o.lexico || LEXICO_POR_DEFECTO);
    mem = cargarMemoria(o.memoria);
  } catch (e) {
    salirUso(e.message);
  }
  const voz = o.voz ? leerVoz(leerArchivo(o.voz)) : null;
  let principal;
  let salida;
  if (o.antes) {
    const a = medir(leerArchivo(o.antes), { lex, mem, voz });
    const d = medir(leerArchivo(o.despues), { lex, mem, voz });
    const diferencia = Object.fromEntries(Object.keys(d.senales).map((k) => [k, k in a.senales ? red(d.senales[k] - a.senales[k]) : null]));
    principal = d;
    salida = { antes: a, despues: d, diferencia, mejora: d.puntaje - a.puntaje };
    if (!o.json) {
      const l = [imprimirUno('Antes', a), imprimirUno('Después', d), `Diferencia: ${salida.mejora >= 0 ? '+' : ''}${salida.mejora} puntos`];
      for (const [k, v] of Object.entries(diferencia)) if (v !== null) l.push(`  ${k.padEnd(11)} ${v >= 0 ? '+' : ''}${v}`);
      process.stdout.write(l.join('\n') + '\n');
    }
  } else {
    let texto;
    if (o.archivo) texto = leerArchivo(o.archivo);
    else if (process.stdin.isTTY) salirUso('dame un texto con --archivo, con --antes/--despues o por la entrada estándar');
    else texto = fs.readFileSync(0, 'utf8');
    if (!texto.trim()) salirUso('el texto está vacío');
    principal = medir(texto, { lex, mem, voz });
    salida = principal;
    if (!o.json) process.stdout.write(imprimirUno('Texto', principal) + '\n');
  }
  if (o.json) process.stdout.write(JSON.stringify(salida, null, 2) + '\n');
  process.exit(principal.veredicto === 'suena a ti' ? 0 : 1);
}
