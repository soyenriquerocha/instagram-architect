// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// _texto.mjs: utilidades de español que comparten los scripts de reel, caption, responder, mensajes y humanizar.
// Es el mismo archivo, byte a byte, en cada skill (así cada una sobrevive sola a «exportar»). La copia canónica
// vive en skills/reel/scripts/_texto.mjs; tests/texto.test.mjs exige que las demás sean idénticas.
// Solo librería estándar. No es un script de línea de comandos: se importa.

// Vocales para contar sílabas. Las débiles con tilde (í, ú) cuentan como fuertes: rompen el diptongo (hiato), como
// en «día» o «baúl». La «ü» es débil y suena (pingüino).
const FUERTES = 'aeoáéóíú';
const DEBILES = 'iuü';

// Préstamos del inglés que se dicen como en inglés dentro del español de redes. Tabla corta a propósito: solo las
// palabras que salen todos los días en Instagram; el resto se cuenta con las reglas del español.
const PRESTAMOS = {
  reel: 1, reels: 1, like: 1, likes: 1, post: 1, posts: 1, story: 2, stories: 2, feed: 1, live: 1, lives: 1,
  online: 2, hashtag: 2, hashtags: 2, link: 1, links: 1, followers: 3, coach: 1, look: 1, tips: 1,
};

/** Minúsculas sin tildes ni diéresis. La «ñ» se conserva (no es una tilde: es otra letra). */
export function sinAcentos(s) {
  return String(s ?? '')
    .toLowerCase()
    .replace(/ñ/g, '\u0000')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/\u0000/g, 'ñ');
}

/** Palabras y números (con separadores de miles o decimales pegados: 12,500 · 3.5). */
export function palabras(s) {
  return String(s ?? '').match(/[\p{L}\p{N}]+(?:[.,]\d+)*/gu) || [];
}

/** Oraciones. Corta en . ? ! … y saltos de línea; ¿ y ¡ no cortan. No corta dentro de números (12,500 o 3.5). */
export function frases(s) {
  return String(s ?? '')
    .split(/(?<!\d)[.?!…]+(?!\d)|(?<=\d)[.?!…]+(?=\s|$)|\n+/)
    .map((f) => f.replace(/^[\s¿¡"«»“”'-]+/, '').trim())
    .filter((f) => /[\p{L}\p{N}]/u.test(f));
}

/** Sílabas de una palabra en español. */
export function silabas(palabra) {
  let w = String(palabra ?? '').toLowerCase().normalize('NFC').replace(/[^a-záéíóúüñ]/g, '');
  if (!w) return 0;
  if (PRESTAMOS[w]) return PRESTAMOS[w];
  // «qu» y «gu» antes de e/i: la «u» no suena (queso, guitarra). Con «ü» sí suena y se queda.
  w = w.replace(/qu(?=[eéií])/g, 'q').replace(/gu(?=[eéií])/g, 'g');
  // «y» al final suena como «i» (muy, hoy, rey) y la palabra «y» sola es una vocal.
  w = w.replace(/y$/, 'i');
  let n = 0;
  let prev = null;
  for (const c of w) {
    const esVocal = FUERTES.includes(c) || DEBILES.includes(c);
    if (!esVocal) { prev = null; continue; }
    if (prev === null) n++;
    else if (FUERTES.includes(prev) && FUERTES.includes(c)) n++; // dos fuertes seguidas: hiato (le-er, po-e-ta)
    // fuerte + débil, débil + fuerte o débil + débil sin tilde: diptongo, misma sílaba (ciu-dad, cons-truir)
    prev = c;
  }
  return Math.max(1, n);
}

const UNIDADES = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once',
  'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte'];
const DECENAS = ['', '', 'veinti', 'treinta', 'cuarenta', 'cincuenta', 'sesenta', 'setenta', 'ochenta', 'noventa'];
const CENTENAS = ['', 'ciento', 'doscientos', 'trescientos', 'cuatrocientos', 'quinientos', 'seiscientos',
  'setecientos', 'ochocientos', 'novecientos'];
// Tope de numeroEnPalabras: 999 999 999. Más que eso no aparece en un guion de Instagram y se lee como cifra suelta.
const NUMERO_MAX = 999_999_999;

// Delante de «mil» y «millones», «uno» se acorta: «veintiún mil», «un millón».
const apocope = (t) => t.replace(/uno$/, 'ún').replace(/^ún$/, 'un');

/** 12500 → «doce mil quinientos». Enteros de 0 a 999 999 999; fuera de rango devuelve null. */
export function numeroEnPalabras(n) {
  n = Number(n);
  if (!Number.isInteger(n) || n < 0 || n > NUMERO_MAX) return null;
  if (n <= 20) return UNIDADES[n];
  if (n < 30) return 'veinti' + UNIDADES[n - 20];
  if (n < 100) return DECENAS[Math.floor(n / 10)] + (n % 10 ? ' y ' + UNIDADES[n % 10] : '');
  if (n === 100) return 'cien';
  if (n < 1000) return CENTENAS[Math.floor(n / 100)] + (n % 100 ? ' ' + numeroEnPalabras(n % 100) : '');
  if (n < 1e6) {
    const miles = Math.floor(n / 1000);
    const resto = n % 1000;
    return (miles === 1 ? 'mil' : apocope(numeroEnPalabras(miles)) + ' mil') + (resto ? ' ' + numeroEnPalabras(resto) : '');
  }
  const millones = Math.floor(n / 1e6);
  const resto = n % 1e6;
  return (millones === 1 ? 'un millón' : apocope(numeroEnPalabras(millones)) + ' millones') +
    (resto ? ' ' + numeroEnPalabras(resto) : '');
}

/** Cómo se dice en voz alta un número escrito: «12,500» → «doce mil quinientos», «3.5» → «tres coma cinco». */
export function numeroDicho(token) {
  const t = String(token);
  // Separador seguido de exactamente 3 cifras: es de miles (12,500 · 1.500.000). Si no, es decimal (3,5 · 2.75).
  if (/^\d{1,3}([.,]\d{3})+$/.test(t)) return numeroEnPalabras(parseInt(t.replace(/[.,]/g, ''), 10)) ?? t;
  const m = t.match(/^(\d+)[.,](\d+)$/);
  if (m) return `${numeroEnPalabras(parseInt(m[1], 10)) ?? m[1]} coma ${numeroEnPalabras(parseInt(m[2], 10)) ?? m[2]}`;
  if (/^\d+$/.test(t)) return numeroEnPalabras(parseInt(t, 10)) ?? t;
  return t;
}

/** Sílabas de un texto completo, leyendo números y «%» como se dicen. */
export function silabasDe(texto) {
  const t = String(texto ?? '').replace(/%/g, ' por ciento ');
  let total = 0;
  for (const w of palabras(t)) {
    if (/^\d/.test(w)) {
      const dicho = numeroDicho(w);
      // Si un número no se puede leer (muy largo o raro), contamos una sílaba por cifra: es lo que tarda en decirse.
      total += /^\d/.test(dicho) ? w.replace(/\D/g, '').length : palabras(dicho).reduce((a, x) => a + silabas(x), 0);
    } else {
      total += silabas(w);
    }
  }
  return total;
}

// Números dichos con letra que cuentan como dato concreto. No es una lista escrita a mano: se arma leyendo en voz
// alta, con numeroEnPalabras, todos los enteros de 2 a 999 y quedándose con cada palabra (dos, quince, veintitrés,
// cuarenta, doscientos…), más «mil», «millón», «millones» y «docena(s)», que son cantidades por sí solas. «un», «una»,
// «uno» y la «y» de «treinta y dos» quedan fuera: casi siempre son artículo o conjunción y marcarían todo como dato.
const NUMEROS_DICHOS = (() => {
  const s = new Set(['mil', 'millon', 'millones', 'docena', 'docenas']);
  for (let n = 2; n < 1000; n++) for (const w of palabras(numeroEnPalabras(n))) s.add(sinAcentos(w));
  for (const fuera of ['y', 'un', 'una', 'uno']) s.delete(fuera);
  return s;
})();

/** ¿Es un número dicho con letra («quince», «doscientos», «mil»)? Compara sin tildes. */
export function esNumeroDicho(palabra) {
  return NUMEROS_DICHOS.has(sinAcentos(palabra));
}
const MONEDA = /^(pesos?|dolares?|euros?|soles?|quetzales?|bolivares?|colones?|reales?|usd|mxn|cop|ars|clp|pen|eur)$/;
const TIEMPO = /^(segundos?|minutos?|horas?|dias?|semanas?|mes|meses|anos?|trimestres?)$/;

/** Marcadores concretos: lo que hace que un texto hable de algo que pasó y no de una idea en el aire. */
export function marcadoresConcretos(texto) {
  const t = String(texto ?? '');
  const out = [];
  const toks = [...t.matchAll(/[\p{L}\p{N}]+(?:[.,]\d+)*%?/gu)];
  toks.forEach((m, i) => {
    const w = m[0];
    const a = sinAcentos(w);
    const sig = toks[i + 1] ? sinAcentos(toks[i + 1][0]) : '';
    const antes = t.slice(Math.max(0, m.index - 2), m.index);
    if (/^\d/.test(w)) {
      if (/%$/.test(w) || /^(por)$/.test(sig) && toks[i + 2] && sinAcentos(toks[i + 2][0]) === 'ciento') out.push({ tipo: 'porcentaje', texto: w });
      else if (/\$\s*$/.test(antes) || MONEDA.test(sig)) out.push({ tipo: 'dinero', texto: w });
      else if (TIEMPO.test(sig)) out.push({ tipo: 'tiempo', texto: `${w} ${toks[i + 1][0]}` });
      else out.push({ tipo: 'cifra', texto: w });
      return;
    }
    if (NUMEROS_DICHOS.has(a)) {
      if (MONEDA.test(sig)) out.push({ tipo: 'dinero', texto: `${w} ${toks[i + 1][0]}` });
      else if (TIEMPO.test(sig)) out.push({ tipo: 'tiempo', texto: `${w} ${toks[i + 1][0]}` });
      else out.push({ tipo: 'numero-en-palabra', texto: w });
      return;
    }
    // Nombre propio: mayúscula inicial que no abre oración ni línea (después de . ? ! … : o al inicio no cuenta).
    if (i > 0 && /^\p{Lu}\p{Ll}/u.test(w)) {
      const previo = t.slice(0, m.index).replace(/[\s"«“¿¡(]+$/u, '');
      if (previo && !/[.?!…:\n]$/.test(previo)) out.push({ tipo: 'nombre-propio', texto: w });
    }
  });
  for (const m of t.matchAll(/«([^»]{2,})»|“([^”]{2,})”|"([^"]{2,})"/g)) out.push({ tipo: 'cita', texto: m[1] ?? m[2] ?? m[3] });
  return out;
}

// Familias de pedido: lo que la pieza le pide a quien la ve. Se buscan sobre el texto sin tildes, con tuteo,
// voseo y usted. Una pieza con dos familias distintas pide dos cosas y no consigue ninguna.
const FAMILIAS_PEDIDO = {
  comentar: /\b(comenta(me|lo|la)?|comenten|comente|escribe(lo)? (abajo|en (los )?comentarios)|escribi (abajo|en los comentarios)|deja(me)? (en|tu) (los )?comentario|dejame abajo|cuentame (abajo|en (los )?comentarios))\b/,
  guardar: /\b(guarda(lo|la|los|las|te)?|guardalo|guardenlo|guardes este|guardate)\b/,
  compartir: /\b(comparte(lo|la)?|compartilo|compartan|manda(se)?lo a|mandaselo|enviaselo|pasaselo|pasale (esto|este))\b/,
  seguir: /\b(sigueme|siguenos|seguime|sigan(me)?|sigue (la cuenta|a @)|activa (las )?notificaciones)\b/,
  // «te lo mando por privado» es una promesa, no un pedido: solo cuenta cuando se le pide a la persona que escriba.
  mensaje: /\b(escribeme|escribime|escribanme|escribenos|mandame|mandanos|enviame) (un |por |al )?(dm|mensaje|privado|inbox|md)\b|\bmanda(me)? (un )?(dm|mensaje)\b/,
  enlace: /\b((link|enlace) (en (la |mi )?bio|de la bio|en mi perfil)|(da|haz|dale) clic|toca el (link|enlace)|entra al (link|enlace))\b/,
  etiquetar: /\b(etiqueta(la|lo)? a|etiquetala|etiquetalo|etiqueten|menciona a)\b/,
};

/** Pedidos que hace un texto: lista de {familia, texto}. */
export function pedidos(texto) {
  const n = sinAcentos(texto);
  const out = [];
  for (const [familia, re] of Object.entries(FAMILIAS_PEDIDO)) {
    const m = n.match(re);
    if (m) out.push({ familia, texto: m[0] });
  }
  return out;
}
