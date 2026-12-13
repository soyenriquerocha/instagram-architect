// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// _lexico.mjs: carga el léxico anti-IA de humanizar y la memoria de la persona, y busca muletillas, palabras,
// vetadas y estructuras en un texto. Lo usan limpiar.mjs y detectar.mjs (misma skill). No es un comando: se importa.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { frases, palabras } from './_texto.mjs';

const AQUI = path.dirname(fileURLToPath(import.meta.url));
export const LEXICO_POR_DEFECTO = path.join(AQUI, '..', 'assets', 'lexico.json');

// Tamaños mínimos que el léxico debe cumplir al cargar. Por debajo, el detector deja pasar demasiado y la señal
// «muletillas» pierde sentido. Son pisos, no metas: el léxico real trae más.
export const MINIMOS = { muletillas: 60, palabras: 50, estructuras: 14 };

// Equivalencias para comparar sin tildes SIN cambiar el largo del texto (así los índices sirven en el original).
const SIN_TILDE = { á: 'a', à: 'a', ä: 'a', â: 'a', é: 'e', è: 'e', ë: 'e', ê: 'e', í: 'i', ì: 'i', ï: 'i', î: 'i',
  ó: 'o', ò: 'o', ö: 'o', ô: 'o', ú: 'u', ù: 'u', ü: 'u', û: 'u' };

/** Minúsculas sin tildes, del mismo largo que la entrada (carácter por carácter). La «ñ» se queda. */
export function plano(s) {
  let out = '';
  for (const c of String(s ?? '')) {
    const l = c.toLowerCase();
    const r = SIN_TILDE[l] ?? l;
    out += r.length === c.length ? r : c;
  }
  return out;
}

const escapar = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
// Bordes de palabra que entienden letras con tilde y «ñ» (el \b de JavaScript solo entiende ASCII).
const BORDE_I = '(?<![\\p{L}\\p{N}])';
const BORDE_F = '(?![\\p{L}\\p{N}])';

// Una frase del léxico que termina en «de» casa también con sus contracciones y artículos: «en el vertiginoso mundo
// de» atrapa «… mundo del marketing», «… mundo de la moda» y «… mundo de los negocios».
const FINAL_DE = '(?:de\\s+(?:la|las|los|el)|del|de)';

/** Regex para una frase del léxico: sin tildes, espacios flexibles, palabra entera. */
export function regexDeFrase(texto, { prefijo = false } = {}) {
  const limpio = plano(texto).trim();
  const terminaEnDe = !prefijo && /\sde$/.test(limpio);
  let cuerpo = escapar(terminaEnDe ? limpio.replace(/\s+de$/, '') : limpio).replace(/\s+/g, '\\s+');
  if (terminaEnDe) cuerpo += '\\s+' + FINAL_DE;
  return new RegExp(BORDE_I + cuerpo + (prefijo ? '[\\p{L}]*' : BORDE_F), 'gu');
}

/** Lee y valida el léxico. Lanza Error con un mensaje en español si algo no cuadra. */
export function cargarLexico(ruta = LEXICO_POR_DEFECTO) {
  let lex;
  try {
    lex = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch (e) {
    throw new Error(`no pude leer el léxico ${ruta}: ${e.message}`);
  }
  for (const [k, min] of Object.entries(MINIMOS)) {
    if (!Array.isArray(lex[k]) || lex[k].length < min) throw new Error(`el léxico necesita al menos ${min} «${k}»`);
  }
  lex.muletillas = lex.muletillas.map((m) => ({ ...m, re: regexDeFrase(m.texto), largo: plano(m.texto).length }))
    .sort((a, b) => b.largo - a.largo); // las más largas primero: «lleva tu negocio al siguiente nivel» antes que «al siguiente nivel»
  lex.palabras = lex.palabras.map((p) => ({ ...p, re: regexDeFrase(p.raiz, { prefijo: !p.exacta }) }));
  lex.estructuras = lex.estructuras.map((e) => {
    try {
      return { ...e, re: new RegExp(e.patron, 'gu' + (e.banderas || '')) };
    } catch (err) {
      throw new Error(`la estructura «${e.id}» tiene una regex que no compila: ${err.message}`);
    }
  });
  lex.coloquialesRe = (lex.coloquiales || []).map((c) => regexDeFrase(c));
  return lex;
}

/** Lee memoria/lexico.json de la persona. Sin ruta, devuelve una memoria vacía. */
export function cargarMemoria(ruta) {
  const vacia = { permitidas: new Set(), vetadas: [], comillas: null };
  if (!ruta) return vacia;
  let m;
  try {
    m = JSON.parse(fs.readFileSync(ruta, 'utf8'));
  } catch (e) {
    throw new Error(`no pude leer la memoria ${ruta}: ${e.message}`);
  }
  const lista = (x) => (Array.isArray(x) ? x.filter((v) => typeof v === 'string' && v.trim()) : []);
  return {
    permitidas: new Set(lista(m.permitidas).map((p) => plano(p).trim())),
    vetadas: lista(m.vetadas).map((v) => ({ texto: v, re: regexDeFrase(v) })),
    comillas: ['rectas', 'angulares', 'igual'].includes(m.comillas) ? m.comillas : null,
  };
}

/** Zonas que no se tocan: enlaces, arrobas, etiquetas y texto entre comillas (las citas son de alguien). */
export function zonasProtegidas(texto) {
  const zonas = [];
  const re = /https?:\/\/\S+|www\.\S+|[@#][\p{L}\p{N}_.]+|«[^»]*»|“[^”]*”|"[^"\n]*"/gu;
  for (const m of texto.matchAll(re)) zonas.push([m.index, m.index + m[0].length]);
  return zonas;
}
const dentro = (zonas, i) => zonas.some(([a, b]) => i >= a && i < b);
const choca = (ocupado, a, b) => ocupado.some(([x, y]) => a < y && b > x);

/** Número de línea (desde 1) de una posición. */
export function lineaDe(texto, i) {
  let n = 1;
  for (let k = 0; k < i && k < texto.length; k++) if (texto[k] === '\n') n++;
  return n;
}

/**
 * Busca muletillas, palabras y vetadas. Devuelve aciertos sin solaparse (una palabra dentro de una muletilla no
 * cuenta dos veces) y sin tocar zonas protegidas ni lo que la persona dejó en «permitidas».
 */
export function buscarLexico(texto, lex, mem = cargarMemoria()) {
  const p = plano(texto);
  const zonas = zonasProtegidas(texto);
  const ocupado = [];
  const aciertos = [];
  const permitida = (frag, ...extra) => [frag, ...extra].some((x) => mem.permitidas.has(plano(x).trim()));
  // Vetadas primero: la persona pidió que se marquen siempre.
  for (const v of mem.vetadas) {
    for (const m of p.matchAll(v.re)) {
      const a = m.index, b = a + m[0].length;
      if (dentro(zonas, a) || choca(ocupado, a, b)) continue;
      ocupado.push([a, b]);
      aciertos.push({ tipo: 'vetada', ini: a, fin: b, texto: texto.slice(a, b), sugerencia: 'la vetaste en tu memoria' });
    }
  }
  for (const mu of lex.muletillas) {
    for (const m of p.matchAll(mu.re)) {
      const a = m.index, b = a + m[0].length;
      if (dentro(zonas, a) || choca(ocupado, a, b) || permitida(m[0], mu.texto)) continue;
      ocupado.push([a, b]);
      aciertos.push({ tipo: 'muletilla', familia: mu.familia, ini: a, fin: b, texto: texto.slice(a, b),
        cambio: mu.cambio, auto: !!mu.auto && typeof mu.cambio === 'string' });
    }
  }
  for (const pa of lex.palabras) {
    for (const m of p.matchAll(pa.re)) {
      const a = m.index, b = a + m[0].length;
      if (dentro(zonas, a) || choca(ocupado, a, b) || permitida(m[0], pa.raiz)) continue;
      // «excepto»: palabras que empiezan con la raíz pero son otra cosa (potenci → «potencial», que es sustantivo).
      if (Array.isArray(pa.excepto) && pa.excepto.some((e) => plano(m[0]).startsWith(plano(e)))) continue;
      ocupado.push([a, b]);
      aciertos.push({ tipo: 'palabra', raiz: pa.raiz, ini: a, fin: b, texto: texto.slice(a, b), entrada: pa,
        sugerencia: (pa.cambio || []).filter(Boolean).join(' / ') });
    }
  }
  return aciertos.sort((x, y) => x.ini - y.ini);
}

/** Busca estructuras de plantilla. Devuelve una marca por acierto (o una por id en las que cuentan densidad). */
export function buscarEstructuras(texto, lex) {
  const p = plano(texto);
  const n = Math.max(1, palabras(texto).length);
  const marcas = [];
  for (const e of lex.estructuras) {
    let base = e.sobre === 'original' ? texto : p;
    let desfase = 0;
    if (e.ambito === 'ultima-frase') {
      const fs_ = frases(texto);
      if (!fs_.length) continue;
      const ultima = fs_[fs_.length - 1];
      desfase = texto.lastIndexOf(ultima);
      base = (e.sobre === 'original' ? ultima : plano(ultima)).replace(/^[¿¡"«“\s]+/u, '');
    }
    const ms = [...base.matchAll(new RegExp(e.re.source, e.re.flags))];
    if (!ms.length) continue;
    const marca = (m, extra = {}) => ({ id: e.id, linea: lineaDe(texto, Math.max(0, desfase) + m.index),
      texto: m[0].trim().slice(0, 80), consejo: e.consejo, ...extra });
    if (e.por_cien) {
      const densidad = (ms.length / n) * 100;
      if (densidad >= e.por_cien) marcas.push(marca(ms[0], { veces: ms.length }));
    } else if (e.minimo && e.minimo > 1) {
      if (ms.length >= e.minimo) marcas.push(marca(ms[0], { veces: ms.length }));
    } else {
      for (const m of ms) marcas.push(marca(m));
    }
  }
  return marcas.sort((a, b) => a.linea - b.linea);
}

// Une de cero ancho (U+200D): es formato, pero dentro de un emoji compuesto (familia, bandera, oficio) lo arma.
// Solo se conserva entre dos pictogramas; en cualquier otro lugar es un invisible más.
const ZWJ_EN_EMOJI = /(?<=\p{Extended_Pictographic}️?)‍(?=\p{Extended_Pictographic})/gu;

/** Cuenta los caracteres invisibles (categoría Unicode Cf) que no forman parte de un emoji. */
export function contarInvisibles(texto) {
  const todos = (texto.match(/\p{Cf}/gu) || []).length;
  const deEmoji = (texto.match(ZWJ_EN_EMOJI) || []).length;
  return todos - deEmoji;
}

/** Pasada 1: quita invisibles (todo Cf menos la unión dentro de emojis). */
export function quitarInvisibles(texto) {
  const marca = '\u0000';
  const t = texto.replace(ZWJ_EN_EMOJI, marca);
  const n = (t.match(/\p{Cf}/gu) || []).length;
  return { texto: t.replace(/\p{Cf}/gu, '').replace(/\u0000/g, '‍'), n };
}

/** Pasada 2: tipografía. `comillas`: rectas (por defecto) | angulares | igual (no se tocan). */
export function arreglarTipografia(texto, comillas = 'rectas') {
  const cambios = [];
  let t = texto;
  const aplicar = (id, re, a) => {
    const n = (t.match(re) || []).length;
    t = t.replace(re, a);
    if (n) cambios.push({ id, veces: n });
  };
  aplicar('espacios-raros', /[^\S\n\r\t ]/gu, (c) => (/\p{Zs}/u.test(c) ? ' ' : c));
  // La raya de inciso se cambia por coma, pero nunca en una línea que empieza con raya: eso es diálogo
  // («—Hola —dijo Ana—. ¿Vienes?») y ahí la raya es ortografía correcta del español, no una huella de IA.
  {
    let n = 0;
    t = t.split('\n').map((linea) => {
      if (/^[ \t]*[—―]/u.test(linea)) return linea;
      return linea.replace(/(?<=\S)[ \t]*[—―][ \t]*(?=\S)/gu, () => { n++; return ', '; });
    }).join('\n');
    if (n) cambios.push({ id: 'raya-de-inciso', veces: n });
  }
  if (comillas !== 'igual') {
    if (comillas === 'angulares') {
      aplicar('comillas-curvas', /“([^”\n]*)”/gu, '«$1»');
      aplicar('comillas-curvas', /„([^“”\n]*)[“”]/gu, '«$1»');
    }
    aplicar('comillas-curvas', /[“”„‟]/gu, '"');
    aplicar('comillas-curvas', /[‘’‚‛]/gu, "'");
  }
  aplicar('puntos-suspensivos', /…/gu, '...');
  aplicar('vinetas', /^([ \t]*)[•▪◦‣●■□➤►][ \t]*/gmu, '$1- ');
  aplicar('espacio-antes-de-signo', /(?<=\S)[ \t]+(?=[,;:](?:\s|$)|\.(?:\s|$)|[?!](?:\s|$))/gu, '');
  aplicar('espacios-dobles', /(?<=\S)[ \t]{2,}/gu, ' ');
  // Después de cambiar rayas por comas pueden quedar «, ,» o «,.»: se juntan.
  t = t.replace(/,\s*,/g, ',').replace(/,\s*([.;:!?])/g, '$1');
  // Agrupa los cambios del mismo id.
  const agrupados = {};
  for (const c of cambios) agrupados[c.id] = (agrupados[c.id] || 0) + c.veces;
  return { texto: t, cambios: Object.entries(agrupados).map(([id, veces]) => ({ id, veces })) };
}
