/** Demuestra lo que el prototipo ACEPTA aunque un negocio real debería cuestionarlo.
 * Usa un entorno efímero propio (no es la ejecución de las evidencias principales).
 * No imprime ni guarda claves privadas. */
import { mkdirSync, writeFileSync } from 'node:fs';
import * as a from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { firmar, proponerBloque, emitirVoto, arbolMerkle, crearPrueba, nuevaIdentidad } from '../src/core.mjs';

const e = crearEntorno();
const { red, actores, organizaciones, validadores } = e.contexto;
const base = e.definicion.eventos;
const firmarComo = (org, evento) => ({ evento, firma: firmar(evento, e.identidades[org].actor.privada, `EVENTO:${red}`) });
const certificar = eventos => {
  const cadena = [];
  for (let i = 0; i < eventos.length; i += 2) {
    const bloque = proponerBloque(eventos.slice(i, i + 2).map(ev => firmarComo(ev.emisor, ev)), cadena.at(-1), red);
    bloque.votos = organizaciones.map(o => emitirVoto(`v_${o}`, e.identidades[o].validador.privada, bloque.hash, red));
    cadena.push(bloque);
  }
  return cadena;
};
const filas = [];
const sondeo = (id, descripcion, aceptado, consecuencia) => filas.push({ id, descripcion, aceptado, consecuencia });

const rol = { ...base[0], id: 'CA-X01', emisor: 'exportador' };
sondeo('L1', 'El exportador firma un REGISTRO (tarea del productor)',
  a.validarEvento(rol, organizaciones) && a.verificarAutoria(firmarComo('exportador', rol), actores, red),
  'No hay autorización por rol y tipo de evento.');
const inflado = { ...base[0], cantidad: 15000 };
sondeo('L2', 'El productor declara 15000 sacos en lugar de 150 y firma',
  a.validarEvento(inflado, organizaciones) && a.verificarAutoria(firmarComo('productor', inflado), actores, red),
  'La firma atribuye la declaración; no verifica el cacao físico.');
const incoherente = base.map(ev => ev.id === 'CA-003' ? { ...ev, cantidad: 170 } : ev);
sondeo('L3', 'Recepción de 170 sacos tras un despacho de 150, certificada por quórum',
  a.validarCadena(certificar(incoherente), e.contexto).ok, 'No se concilian cantidades entre eventos.');
const desorden = [base[2], base[1], base[0], ...base.slice(3)];
sondeo('L4', 'Recepción registrada antes que despacho y registro',
  a.validarCadena(certificar(desorden), e.contexto).ok, 'No se controla la secuencia del lote ni las fechas.');

const clave = nuevaIdentidad();
const trucado = Object.fromEntries(['productor', 'cooperativa', 'transportista'].map(o => [`v_${o}`, { organizacion: o, publica: clave.publica }]));
const hash = e.cadena[0].hash;
const voto = emitirVoto('v_productor', clave.privada, hash, red);
const tresVotos = Object.keys(trucado).map(validador => ({ ...voto, validador }));
sondeo('L5', 'Una sola clave registrada a nombre de tres organizaciones (misma firma repetida)',
  a.evaluarQuorum(tresVotos, trucado, hash, red).aceptado, 'La independencia depende de quién administra el registro.');

const falso = crearEntorno();
falso.definicion.eventos[0].cantidad = 999;
const falsa = (() => {
  const txs = falso.definicion.eventos.map(ev => ({ evento: ev, firma: firmar(ev, falso.identidades[ev.emisor].actor.privada, `EVENTO:${red}`) }));
  const cadena = [];
  for (let i = 0; i < txs.length; i += 2) {
    const bl = proponerBloque(txs.slice(i, i + 2), cadena.at(-1), red);
    bl.votos = organizaciones.map(o => emitirVoto(`v_${o}`, falso.identidades[o].validador.privada, bl.hash, red));
    cadena.push(bl);
  }
  return cadena;
})();
const cpFalso = { red, bloques: falsa.length, ultimoHash: falsa.at(-1).hash };
sondeo('L6', 'Historial falso con registro público y checkpoint sustituidos',
  a.validarCadena(falsa, falso.contexto, cpFalso).ok, 'Sin referencias confiables no hay garantía.');
sondeo('L6-control', 'El mismo historial falso contra el registro y checkpoint originales',
  a.validarCadena(falsa, e.contexto, e.checkpoint).ok, 'Las referencias originales sí lo rechazan.');

const tres = e.transacciones.slice(0, 3);
const raiz3 = arbolMerkle(tres).raiz;
const cuatro = [...tres, tres[2]];
sondeo('L7', 'Prueba que sitúa la tercera hoja en una cuarta posición inexistente (árbol impar)',
  arbolMerkle(cuatro).raiz === raiz3 && a.verificarInclusion(tres[2], crearPrueba(cuatro, 3), raiz3),
  'La raíz no autentica el número de hojas; los bloques del caso (2 hojas) no presentan nivel impar.');
const sinFirma = [{ ...e.transacciones[0], firma: 'AAAA' }, e.transacciones[1]];
const incluida = a.verificarInclusion(sinFirma[0], crearPrueba(sinFirma, 0), arbolMerkle(sinFirma).raiz);
sondeo('L8', 'Transacción con firma inválida incluida respecto de una raíz que la contiene',
  incluida && !a.verificarAutoria(sinFirma[0], actores, red), 'Inclusión no implica autoría.');

mkdirSync(new URL('../salidas/', import.meta.url), { recursive: true });
writeFileSync(new URL('../salidas/limitaciones.json', import.meta.url), JSON.stringify({ nota: 'Entorno efímero independiente', sondeos: filas }, null, 2) + '\n');
for (const f of filas) console.log(`${f.id} ${f.aceptado ? 'ACEPTADO ' : 'RECHAZADO'} | ${f.descripcion} | ${f.consecuencia}`);
