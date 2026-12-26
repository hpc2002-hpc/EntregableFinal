/** Casos positivos y negativos del reto sobre los archivos de UNA misma ejecución (salidas/).
 * Solo usa información pública: no genera ni necesita claves privadas. */
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import * as a from '../src/actividad.mjs';
import { sha256, arbolMerkle, hashCabecera } from '../src/core.mjs';

const url = ruta => new URL(`../salidas/${ruta}`, import.meta.url);
const leer = ruta => JSON.parse(readFileSync(url(ruta), 'utf8'));
const guardar = (ruta, valor) => writeFileSync(url(ruta), JSON.stringify(valor, null, 2) + '\n');
const cadena = leer('cadena.json');
const c = leer('referencias/registro_publico.json');
const cp = leer('referencias/checkpoint.json');
const inc = leer('inclusion.json');
const copia = v => structuredClone(v);
const filas = [];
const caso = (id, requisito, descripcion, esperado, obtenido, detalle) => filas.push({
  id, requisito, tipo: esperado ? 'positivo' : 'negativo', descripcion, esperado, obtenido,
  estado: esperado === obtenido ? 'OK' : 'ERROR', ...(detalle ? { detalle } : {}) });

// Autoría
const tx = cadena[0].transacciones[0];
caso('S-F1', 'Autoría', 'Mensaje original con su firma', true, a.verificarAutoria(tx, c.actores, c.red));
const txMod = copia(tx); txMod.evento.cantidad = 151;
caso('S-F2', 'Autoría', 'Misma firma, cantidad 150 cambiada a 151', false, a.verificarAutoria(txMod, c.actores, c.red));

// Inclusión
const raiz = inc.raiz;
caso('S-M1', 'Inclusión', 'Primera transacción con la prueba recibida', true, a.verificarInclusion(inc.transaccion, inc.prueba, raiz));
const t2 = copia(inc.transaccion); t2.evento.cantidad = 151;
caso('S-M2', 'Inclusión', 'Transacción modificada', false, a.verificarInclusion(t2, inc.prueba, raiz));
const p2 = copia(inc.prueba); p2.hermanos[0].hash = 'f'.repeat(64);
caso('S-M3', 'Inclusión', 'Hermano de la prueba alterado', false, a.verificarInclusion(inc.transaccion, p2, raiz));
caso('S-M4', 'Inclusión', 'Raíz de referencia de otro bloque', false, a.verificarInclusion(inc.transaccion, inc.prueba, cadena[1].cabecera.raizMerkle));

// Quórum
const b = cadena[0];
const quorum = (id, descripcion, esperado, votos, registro = c.validadores) => {
  const r = a.evaluarQuorum(votos, registro, b.hash, c.red);
  caso(id, 'Quórum', descripcion, esperado, r.aceptado, r);
};
quorum('S-Q1', 'Cuatro validadores disponibles', true, b.votos);
quorum('S-Q2', 'Tres validadores disponibles', true, b.votos.slice(0, 3));
quorum('S-Q3', 'Dos validadores disponibles', false, b.votos.slice(0, 2));
quorum('S-Q4', 'Un voto repetido', false, [b.votos[0], b.votos[0], b.votos[1]]);
quorum('S-Q5', 'Tres votos correctos más uno repetido', false, [...b.votos.slice(0, 3), b.votos[0]]);
const unico = copia(c.validadores);
for (const v of Object.values(unico)) v.organizacion = 'operador_unico';
quorum('S-Q6', 'Tres claves atribuidas a una sola organización', false, b.votos.slice(0, 3), unico);
quorum('S-Q7', 'Voto válido emitido para otro bloque (bloque 1) junto a tres correctos', false, [...b.votos.slice(0, 3), cadena[1].votos[3]]);
quorum('S-Q8', 'Validador desconocido junto a tres correctos', false, [...b.votos.slice(0, 3), { ...b.votos[3], validador: 'desconocido' }]);

// Historial
const historial = (id, descripcion, esperado, valor, referencia) => {
  const r = a.validarCadena(valor, c, referencia);
  caso(id, 'Historial', descripcion, esperado, r.ok, r);
};
historial('S-C1', 'Historial completo con checkpoint', true, cadena, cp);
const alterada = copia(cadena); alterada[0].transacciones[0].evento.cantidad = 160;
historial('S-C2', 'Cantidad modificada sin recalcular hashes', false, alterada, cp);
const recalculada = copia(alterada);
for (const [i, bl] of recalculada.entries()) {
  bl.cabecera.anterior = i ? recalculada[i - 1].hash : '0'.repeat(64);
  bl.cabecera.raizMerkle = arbolMerkle(bl.transacciones).raiz;
  bl.hash = hashCabecera(bl.cabecera);
}
historial('S-C3', 'Cantidad modificada y hashes recalculados', false, recalculada, null);
const truncada = cadena.slice(0, -1);
historial('S-C4', 'Sin el último bloque, contrastada con el checkpoint', false, truncada, cp);
historial('S-C5', 'Sin el último bloque y SIN checkpoint (limitación)', true, truncada, null);
const cpFalso = { red: c.red, bloques: truncada.length, ultimoHash: truncada.at(-1).hash };
historial('S-C6', 'Sin el último bloque con checkpoint SUSTITUIDO (limitación)', true, truncada, cpFalso);

mkdirSync(url('negativos/'), { recursive: true });
guardar('negativos/cadena_modificada.json', alterada);
guardar('negativos/cadena_recalculada.json', recalculada);
guardar('negativos/cadena_truncada.json', truncada);

// Copias de los participantes contra referencias confiables
const resumenCadena = sha256(readFileSync(url('cadena.json')));
const copias = c.organizaciones.map(org => ({ nodo: org,
  sha256: sha256(readFileSync(url(`nodos/${org}.json`))),
  validaConCheckpoint: a.validarCadena(leer(`nodos/${org}.json`), c, cp).ok }));
for (const n of copias) caso(`S-N-${n.nodo}`, 'Réplica', `Copia de ${n.nodo} idéntica y válida`, true, n.sha256 === resumenCadena && n.validaConCheckpoint);
caso('S-N-divergente', 'Réplica', 'Una copia divergente (truncada) contrastada con el checkpoint', false, a.validarCadena(truncada, c, cp).ok);

const correctas = filas.filter(f => f.estado === 'OK').length;
guardar('escenarios.json', { checkpoint: cp, copias, total: filas.length, correctas, casos: filas });
for (const f of filas) console.log(`[${f.estado}] ${f.id} (${f.tipo}) ${f.descripcion}: ${f.obtenido ? 'ACEPTA' : 'RECHAZA'}`
  + (f.detalle?.errores?.length ? ` -> ${[...new Set(f.detalle.errores)].join(' ')}` : '')
  + (f.requisito === 'Quórum' ? ` [votos válidos ${f.detalle.votosValidos}, organizaciones ${f.detalle.organizaciones}]` : ''));
console.log(`\nEscenarios con el resultado esperado: ${correctas}/${filas.length}`);
if (correctas !== filas.length) process.exitCode = 1;
