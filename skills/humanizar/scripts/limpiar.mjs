#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// limpiar.mjs: primera mano de humanizar. Cuatro pasadas sobre un texto en español: (1) invisibles, (2) tipografía,
// (3) muletillas y palabras del léxico que tienen cambio automático, (4) estructuras de plantilla, que solo se marcan
// (las reescribe una persona o el modelo a mano, nunca otra plantilla). Solo librería estándar.
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { cargarLexico, cargarMemoria, buscarLexico, buscarEstructuras, quitarInvisibles, arreglarTipografia,
  lineaDe, plano, LEXICO_POR_DEFECTO } from './_lexico.mjs';
import { frases, silabasDe } from './_texto.mjs';

// Coeficiente de variación (desviación / promedio) del largo de las frases en sílabas por debajo del cual se marcan
// «frases parejas». Con 0,30 la señal «ritmo» de detectar.mjs queda cerca de 1 sobre 10: nadie habla tan parejo.
const CV_PAREJO = 0.3;
// Frases mínimas para juzgar el ritmo (las mismas 5 de detectar.mjs): con menos, una sola frase mueve todo el número.
const FRASES_MIN_RITMO = 5;

const AYUDA = `limpiar.mjs: quita lo que suena a IA de un texto en español (primera mano de humanizar)

Uso:
  node limpiar.mjs --archivo <texto.txt|md> [opciones]
  cat texto.txt | node limpiar.mjs [opciones]

Opciones:
  --archivo <ruta>     Texto a limpiar (si no lo das, lo lee de la entrada estándar).
  --salida <ruta>      Guarda ahí el texto limpio.
  --memoria <ruta>     memoria/lexico.json de la persona: «permitidas» no se tocan, «vetadas» se marcan siempre,
                       «comillas» decide qué hacer con las curvas (rectas | angulares | igual).
  --lexico <ruta>      Otro léxico (por defecto, assets/lexico.json de la skill).
  --solo-reporte       No imprime el texto limpio, solo lo que cambió y lo marcado.
  --json               Salida en JSON: { texto, cambios, marcas, resumen }.
  --help               Esta ayuda.

Pasadas: 1) invisibles · 2) tipografía · 3) muletillas y palabras con cambio automático (respeta mayúscula inicial
y no toca enlaces, arrobas, etiquetas ni citas) · 4) estructuras de plantilla, frases demasiado parejas, muletillas
sin cambio automático y vetadas: se marcan con su línea y un consejo, sin reescribir.

Salida: 0 = no queda nada marcado · 1 = quedan marcas por atender · 2 = error de uso.`;

function salirUso(msg) {
  process.stderr.write(`Error: ${msg}\nPrueba con --help.\n`);
  process.exit(2);
}

function leerArgs(argv) {
  const o = { json: false, soloReporte: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => {
      const v = argv[++i];
      if (v === undefined || v.startsWith('--')) salirUso(`a ${a} le falta el valor`);
      return v;
    };
    if (a === '--help' || a === '-h') o.ayuda = true;
    else if (a === '--json') o.json = true;
    else if (a === '--solo-reporte') o.soloReporte = true;
    else if (a === '--archivo') o.archivo = valor();
    else if (a === '--salida') o.salida = valor();
    else if (a === '--memoria') o.memoria = valor();
    else if (a === '--lexico') o.lexico = valor();
    else salirUso(`no conozco la opción «${a}»`);
  }
  return o;
}

function leerEntrada(o) {
  if (o.archivo) {
    try {
      return fs.readFileSync(o.archivo, 'utf8');
    } catch {
      salirUso(`no pude leer ${o.archivo}`);
    }
  }
  if (process.stdin.isTTY) salirUso('dame un texto con --archivo o por la entrada estándar');
  try {
    return fs.readFileSync(0, 'utf8');
  } catch {
    return '';
  }
}

const mayuscula = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const abreFrase = (antes) => {
  const t = antes.replace(/[ \t"«“¿¡(]+$/u, '');
  return t === '' || /[.!?…\n]$/.test(t);
};

/** Pasada 3: aplica los cambios automáticos del léxico, de atrás hacia adelante para no mover los índices. */
export function aplicarCambios(texto, lex, mem) {
  const aciertos = buscarLexico(texto, lex, mem);
  const cambios = [];
  let t = texto;
  for (const ac of [...aciertos].reverse()) {
    let nuevo = null;
    if (ac.tipo === 'muletilla' && ac.auto) {
      nuevo = ac.cambio;
      // Si la muletilla termina en «de» y casó con «del» o «de la/los/las», el artículo se conserva:
      // «en aras del bien común» → «para el bien común».
      const art = plano(ac.texto).match(/\s(?:del|de\s+(la|las|los|el))$/);
      if (art && nuevo) nuevo += ' ' + (art[1] || 'el');
    }
    if (ac.tipo === 'palabra' && ac.entrada.auto) {
      const i = (ac.entrada.ejemplos || []).findIndex((e) => e.toLowerCase() === ac.texto.toLowerCase());
      const c = (ac.entrada.cambio || [])[i];
      if (i >= 0 && typeof c === 'string') nuevo = c;
    }
    if (nuevo === null) continue;
    const antes = t.slice(0, ac.ini);
    let despues = t.slice(ac.fin);
    const eraMayuscula = /^\p{Lu}/u.test(ac.texto);
    const alInicio = abreFrase(antes);
    if (nuevo === '') {
      // Se borra la muletilla con la coma que la sigue; si abría la frase, la siguiente palabra hereda la mayúscula.
      despues = despues.replace(/^[ \t]*,?[ \t]*/, '');
      if (alInicio && (eraMayuscula || antes.trim() === '')) despues = mayuscula(despues);
      t = (alInicio ? antes : antes.replace(/[ \t]*$/, ' ')) + despues;
    } else {
      t = antes + (eraMayuscula ? mayuscula(nuevo) : nuevo) + despues;
    }
    cambios.push({ pasada: 3, id: ac.tipo === 'muletilla' ? `muletilla:${ac.familia}` : 'palabra', de: ac.texto,
      a: nuevo, linea: lineaDe(texto, ac.ini) });
  }
  t = t.replace(/(?<=\S)[ \t]{2,}/g, ' ').replace(/[ \t]+([,.;:])/g, '$1').replace(/,\s*,/g, ',');
  return { texto: t, cambios: cambios.reverse() };
}

/** Coeficiente de variación del largo de las frases en sílabas (null si hay menos de 5 frases). */
export function variacionDeFrases(texto) {
  const largos = frases(texto).map(silabasDe).filter((n) => n > 0);
  if (largos.length < FRASES_MIN_RITMO) return null;
  const m = largos.reduce((a, b) => a + b, 0) / largos.length;
  const d = Math.sqrt(largos.reduce((a, b) => a + (b - m) ** 2, 0) / largos.length);
  return m ? d / m : null;
}

/** Corre las cuatro pasadas. Devuelve { texto, cambios, marcas, resumen }. */
export function limpiar(original, { lexico = LEXICO_POR_DEFECTO, memoria } = {}) {
  const lex = cargarLexico(lexico);
  const mem = cargarMemoria(memoria);
  const cambios = [];
  const p1 = quitarInvisibles(original);
  if (p1.n) cambios.push({ pasada: 1, id: 'invisibles', veces: p1.n });
  const p2 = arreglarTipografia(p1.texto, mem.comillas ?? 'rectas');
  for (const c of p2.cambios) cambios.push({ pasada: 2, ...c });
  const p3 = aplicarCambios(p2.texto, lex, mem);
  cambios.push(...p3.cambios);
  const texto = p3.texto;

  const marcas = [];
  for (const ac of buscarLexico(texto, lex, mem)) {
    if (ac.tipo === 'vetada') marcas.push({ id: 'vetada', linea: lineaDe(texto, ac.ini), texto: ac.texto, consejo: 'La pusiste en «vetadas»: cámbiala.' });
    else if (ac.tipo === 'muletilla') marcas.push({ id: `muletilla:${ac.familia}`, linea: lineaDe(texto, ac.ini), texto: ac.texto,
      consejo: ac.cambio ? `Prueba «${ac.cambio}» o reescribe la frase.` : 'Quítala o reescribe la frase con lo que de verdad pasó.' });
    else marcas.push({ id: 'palabra', linea: lineaDe(texto, ac.ini), texto: ac.texto,
      consejo: ac.sugerencia ? `Más llano: ${ac.sugerencia}.` : 'Dilo con una palabra de todos los días.' });
  }
  marcas.push(...buscarEstructuras(texto, lex));
  const cv = variacionDeFrases(texto);
  if (cv !== null && cv < CV_PAREJO) {
    marcas.push({ id: 'frases-parejas', linea: 1, texto: `variación ${cv.toFixed(2)}`,
      consejo: 'Mezcla frases de 3 o 4 palabras con otras largas; así suena a alguien hablando.' });
  }
  marcas.sort((a, b) => a.linea - b.linea);
  return { texto, cambios, marcas, resumen: { cambios: cambios.length, marcas: marcas.length } };
}

function imprimir(r, soloReporte) {
  const l = [];
  l.push(`Cambios automáticos: ${r.cambios.length}`);
  for (const c of r.cambios) {
    if (c.pasada === 3) l.push(`  - línea ${c.linea}: «${c.de}» → ${c.a ? `«${c.a}»` : '(se quitó)'}`);
    else l.push(`  - ${c.id}: ${c.veces}`);
  }
  l.push(`Marcas por atender: ${r.marcas.length}`);
  for (const m of r.marcas) l.push(`  - línea ${m.linea} · ${m.id} · «${m.texto}» · ${m.consejo}`);
  if (!soloReporte) l.push('', '--- texto limpio ---', r.texto);
  process.stdout.write(l.join('\n') + '\n');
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
  const o = leerArgs(process.argv.slice(2));
  if (o.ayuda) {
    process.stdout.write(AYUDA + '\n');
    process.exit(0);
  }
  const texto = leerEntrada(o);
  if (!texto.trim()) salirUso('el texto está vacío');
  let r;
  try {
    r = limpiar(texto, { lexico: o.lexico, memoria: o.memoria });
  } catch (e) {
    salirUso(e.message);
  }
  if (o.salida) fs.writeFileSync(o.salida, r.texto);
  if (o.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else imprimir(r, o.soloReporte);
  process.exit(r.marcas.length ? 1 : 0);
}
