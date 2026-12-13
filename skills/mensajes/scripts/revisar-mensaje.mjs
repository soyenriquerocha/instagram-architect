#!/usr/bin/env node
// Copyright (c) 2026 Enrique Rocha (@soyenriquerocha) · tododeia.com
// SPDX-License-Identifier: MIT
//
// revisar-mensaje.mjs: revisa un mensaje privado de Instagram antes de que la persona lo mande: que tenga un motivo
// real, un solo destinatario, el largo justo, una sola pregunta, sin enlaces fuera de una entrega, sin huecos sin
// llenar y sin vender en el primer contacto. Solo librería estándar de Node >= 20, sin red.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { sinAcentos, palabras } from './_texto.mjs';

const AYUDA = `revisar-mensaje.mjs: revisa un mensaje privado de Instagram.

Uso:
  node revisar-mensaje.mjs --archivo mensaje.md --situacion entrega|respuesta|acercamiento|colaboracion [--seguimiento 1|2] [--json]
  cat mensaje.md | node revisar-mensaje.mjs --situacion … [--json]

Formato de mensaje.md:
  Para: @usuario
  Motivo: qué hizo esa persona para que le escribas (comentó GUIA, respondió una historia, te escribió…)

  El texto del mensaje, tal como se va a mandar.

Revisiones: largo · una-pregunta · enlace · motivo · plantilla · venta-directa · promesas · masa.

Salida: 0 = se puede mandar (con el «sí» de la persona) · 1 = no pasa · 2 = error de uso.`;

// ---------------------------------------------------------------------------------------------------------------
// Constantes (cada una con su porqué)
// ---------------------------------------------------------------------------------------------------------------

const SITUACIONES = ['entrega', 'respuesta', 'acercamiento', 'colaboracion'];
// Primer mensaje: 45 palabras. Es lo que cabe en la vista previa de la bandeja y se lee sin abrir de más.
const PRIMER_MENSAJE_MAX = 45;
// Una propuesta de colaboración necesita tres frases (qué viste, la idea, el siguiente paso): 70 palabras.
const COLABORACION_MAX = 70;
// Un seguimiento es un recordatorio con algo nuevo, no otro mensaje completo: 30 palabras.
const SEGUIMIENTO_MAX = 30;
// Una sola pregunta: con dos, la persona contesta una (o ninguna).
const PREGUNTAS_MAX = 1;
// Días de seguimiento que la skill propone (aquí solo se documentan): a los 3, cuando todavía se acuerda de ti; a los
// 8, una semana laboral después. Más allá es insistir.
export const SEGUIMIENTO_DIAS = [3, 8];

const URL = /(https?:\/\/|www\.)\S+|\b[\w-]+\.(com|mx|net|org|co|io|shop|store|link|ly|me|app)(\/\S*)?\b/i;
// Vender en el primer contacto: precio, dinero o pedir una reunión antes de que haya conversación.
const VENTA = /(\$\s?\d|\b\d[\d.,]*\s*(pesos|dolares|usd|mxn|euros)\b|\b(precio|precios|cuesta|costo|tarifa|cotizacion|descuento|promocion|oferta especial)\b|\b(agenda(r|mos)?|agendemos)\b.*\b(llamada|reunion|cita|zoom|videollamada)\b|\b(llamada|reunion|videollamada|zoom) de \d+|\bcalendly\b|\b(somos|soy) (una |un )?(agencia|empresa|consultora|equipo)\b|\bagencia (lider|numero uno|#1)\b|\b(paquete|paquetes|plan|planes) (de|desde|mensual)\b|\bnuestros servicios\b|\bte (lo )?garantizo\b)/;
// Pedir la compra en imperativo («compra mi curso», «cómprame», «inscríbete», «aparta tu lugar»). «compra» solo cuenta
// si no lleva artículo o posesivo delante, para no confundir el verbo con el sustantivo («gracias por tu compra»).
const COMPRA = /((?<!\b(?:tu|su|mi|la|una|esta|esa|primera|de|por) )\bcompra(?:lo|la|los|las|me)? (?:mi|mis|el|la|los|las|nuestro|nuestra|nuestros|nuestras|ya|hoy|ahora|aqui)\b|\bcomprame\b|\bcompr(?:alo|ala|alos|alas)\b|\badquiere(?:lo|la|los|las)?\b|\binscribe(?:te|se)\b|\binscribanse\b|\b(?:apart|reserv)(?:a|en) (?:tu|su|ya tu|ya su) (?:lugar|cupo|plaza|espacio)\b)/;
// Envío en masa: varios destinatarios o palabras de lista en «Para:».
// Promesas que no se pueden cumplir. Es la misma lista que revisar-caption.mjs (skill caption), copiada aquí a
// propósito: cada skill tiene que funcionar sola después de «exportar». Si cambias una, cambia la otra (un test lo
// comprueba).
export const PROMESAS = [
  /garantizad[oa]s?/, /resultados? asegurados?/, /dinero facil/, /sin esfuerzo/, /100 ?% (seguro|efectivo|garantizado)/,
  /hazte (rico|millonario|viral)/, /exito asegurado/,
  /\bte (lo )?garantizo\b/, /\bgarantia de (resultados|seguidores|ventas)\b/,
  /\b\d[\d.,]*k? (seguidores|ventas|clientes|vistas)\b[^.!?\n]{0,30}\ben \d+ (dias|semanas|meses|horas)\b/,
  /\b(gana|ganar|ganaras|baja|bajar|bajaras|factura|facturar|facturaras|duplica|triplica)\b[^.!?\n]{0,40}\ben \d+ (dias|semanas|horas)\b/,
  /\ben \d+ (dias|semanas|horas)\b[^.!?\n]{0,40}\b(gana|ganar|ganaras|baja|bajar|bajaras|factura|facturar|facturaras|duplica|triplica)/,
];
const MASA = /\b(lista|todos|todas|masivo|masiva|seguidores|difusion|varios|grupo)\b/;
const MOTIVO_VACIO = /^(nada|ninguno|ninguna|no se|n\/a|na|-|\.|sin motivo)$/;

// ---------------------------------------------------------------------------------------------------------------

function salirUso(msg) {
  process.stderr.write(`revisar-mensaje.mjs: ${msg}\nPrueba: node revisar-mensaje.mjs --help\n`);
  process.exit(2);
}

/** Separa las líneas de cabecera (Para:, Motivo:…) del cuerpo del mensaje. */
export function leerMensaje(texto) {
  const cab = {};
  const cuerpo = [];
  let enCabecera = true;
  for (const l of String(texto ?? '').replace(/\r\n/g, '\n').split('\n')) {
    const m = l.match(/^\s*(para|motivo|situacion|situación|seguimiento|fecha)\s*:\s*(.*)$/i);
    if (enCabecera && m) { cab[sinAcentos(m[1])] = m[2].trim(); continue; }
    if (enCabecera && !l.trim()) continue;
    if (/^\s*#/.test(l)) continue;
    enCabecera = false;
    cuerpo.push(l);
  }
  return { cabecera: cab, cuerpo: cuerpo.join('\n').trim() };
}

/** Revisa el mensaje y devuelve las revisiones. */
export function revisar(texto, { situacion, seguimiento = 0 } = {}) {
  const { cabecera, cuerpo } = leerMensaje(texto);
  const n = sinAcentos(cuerpo);
  const r = [];
  const add = (id, pasa, detalle) => r.push({ id, nivel: pasa ? 'pasa' : 'falla', detalle });

  const nPal = palabras(cuerpo).length;
  const max = seguimiento ? SEGUIMIENTO_MAX : situacion === 'colaboracion' ? COLABORACION_MAX : PRIMER_MENSAJE_MAX;
  add('largo', nPal > 0 && nPal <= max, nPal === 0 ? 'El mensaje está vacío.' : `${nPal} palabras (máximo ${max}${seguimiento ? ' para un seguimiento' : ''}).`);

  const preguntas = (cuerpo.match(/\?/g) || []).length;
  add('una-pregunta', preguntas <= PREGUNTAS_MAX, `${preguntas} pregunta(s)${preguntas > PREGUNTAS_MAX ? '; deja una sola' : ''}.`);

  const url = cuerpo.match(URL);
  add('enlace', !url || situacion === 'entrega', url ? (situacion === 'entrega' ? 'El enlace es lo prometido: bien.' : `Trae un enlace («${url[0]}»); solo va en una entrega.`) : 'Sin enlaces.');

  const motivo = cabecera.motivo ?? '';
  const motivoOk = motivo && !MOTIVO_VACIO.test(sinAcentos(motivo));
  add('motivo', motivoOk, motivoOk ? `Motivo: ${motivo}` : 'Falta la línea «Motivo:» con lo que hizo esa persona. Sin motivo no hay mensaje.');

  const hueco = cuerpo.match(/\[[^\]]*\]|\bX{3,}\b|<[^>]+>|«…»/);
  add('plantilla', !hueco, hueco ? `Hay un hueco sin llenar («${hueco[0]}»).` : 'Sin huecos.');

  const aplicaVenta = ['acercamiento', 'colaboracion'].includes(situacion) && !seguimiento;
  const venta = aplicaVenta ? (n.match(VENTA) || n.match(COMPRA)) : null;
  add('venta-directa', !venta, venta ? `Vende en el primer mensaje («${venta[0]}»): primero conversación, después precio o llamada.` : aplicaVenta ? 'No vende en el primer mensaje.' : 'No aplica.');

  // Promesas garantizadas: en cualquier situación (también en una respuesta o una entrega).
  const promesa = PROMESAS.map((re) => n.match(re)).find(Boolean);
  add('promesas', !promesa, promesa ? `Promete lo que no se puede asegurar («${promesa[0]}»).` : 'Sin promesas garantizadas.');

  const para = cabecera.para ?? '';
  const destinatarios = (para.match(/@[\w.]+/g) || []).length;
  const masa = destinatarios > 1 || /[,;]/.test(para) || MASA.test(sinAcentos(para));
  add('masa', !masa && destinatarios === 1, masa ? `«Para: ${para}» no es una persona: cada mensaje es para una sola.` : destinatarios === 1 ? `Para: ${para}` : 'Falta la línea «Para: @usuario».');

  const fallas = r.filter((x) => x.nivel === 'falla').length;
  return { situacion, seguimiento, palabras: nPal, revisiones: r, fallas, veredicto: fallas ? 'corregir' : 'listo' };
}

function main(argv) {
  const args = { archivo: null, situacion: null, seguimiento: 0, json: false };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const valor = () => { const v = argv[++i]; if (v == null) salirUso(`falta el valor de ${a}`); return v; };
    if (a === '--help' || a === '-h') { process.stdout.write(AYUDA + '\n'); process.exit(0); }
    else if (a === '--archivo') args.archivo = valor();
    else if (a === '--situacion') args.situacion = sinAcentos(valor());
    else if (a === '--seguimiento') args.seguimiento = Number(valor());
    else if (a === '--json') args.json = true;
    else salirUso(`opción desconocida: ${a}`);
  }
  if (!SITUACIONES.includes(args.situacion)) salirUso(`--situacion debe ser una de: ${SITUACIONES.join(', ')}`);
  if (![0, 1, 2].includes(args.seguimiento)) salirUso('--seguimiento debe ser 1 o 2');
  let texto = null;
  if (args.archivo) {
    try { texto = fs.readFileSync(args.archivo, 'utf8'); } catch (e) { salirUso(`no pude leer ${args.archivo}: ${e.message}`); }
  } else if (!process.stdin.isTTY) {
    try { texto = fs.readFileSync(0, 'utf8'); } catch { texto = null; }
  }
  if (!texto || !texto.trim()) salirUso('no recibí ningún mensaje (usa --archivo o mándalo por stdin)');
  const r = revisar(texto, { situacion: args.situacion, seguimiento: args.seguimiento });
  if (args.json) process.stdout.write(JSON.stringify(r, null, 2) + '\n');
  else {
    for (const x of r.revisiones) process.stdout.write(`${x.nivel === 'falla' ? 'FALLA' : 'pasa '} · ${x.id} · ${x.detalle}\n`);
    process.stdout.write(`Veredicto: ${r.veredicto}.${r.fallas ? '' : ' Se manda solo con el «sí» de la persona, uno por uno.'}\n`);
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
