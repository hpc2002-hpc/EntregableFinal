/** Control de las comprobaciones: se debilita a propósito una regla (solo en memoria)
 * y se confirma que algún caso original lo detecta. src/actividad.mjs no se modifica. */
import { writeFileSync, mkdirSync } from 'node:fs';
import * as actividad from '../src/actividad.mjs';
import { crearEntorno } from '../src/entorno.mjs';
import { casosDeActividad } from '../src/casos_prueba.mjs';
import { verificarFirma, examinarVotos, inspeccionarCadena, restaurarClave } from '../src/core.mjs';

const e = crearEntorno();
const campos = ['id', 'lote', 'tipo', 'emisor', 'cantidad', 'fecha'];
const mutaciones = [
  ['validarEvento', 'Fecha comprobada solo con Date.parse', 'E04', (ev, orgs) =>
    actividad.validarEvento({ ...ev, fecha: Number.isNaN(Date.parse(ev.fecha)) ? ev.fecha : '2026-01-01T00:00:00.000Z' }, orgs)],
  ['validarEvento', 'Se ignoran campos adicionales', 'E05', (ev, orgs) =>
    actividad.validarEvento(Object.fromEntries(campos.map(k => [k, ev[k]])), orgs)],
  ['verificarAutoria', 'Se acepta la clave de cualquier actor registrado', 'F03', (tx, actores, red) =>
    Object.values(actores).some(x => verificarFirma(tx.evento, tx.firma, x.publica, `EVENTO:${red}`))],
  ['verificarAutoria', 'Se ignora la red recibida', 'F04', (tx, actores) => actividad.verificarAutoria(tx, actores, e.contexto.red)],
  ['verificarInclusion', 'Se acepta cualquier prueba presente', 'M02', (tx, prueba) => Boolean(prueba)],
  ['evaluarQuorum', 'Se ignoran los votos erróneos', 'Q06', (v, r, h, red) => {
    const x = examinarVotos(v, r, h, red); return { ...x, aceptado: x.votosValidos >= 3 && x.organizaciones >= 3 }; }],
  ['evaluarQuorum', 'No se exigen tres organizaciones', 'Q05', (v, r, h, red) => {
    const x = examinarVotos(v, r, h, red); return { ...x, aceptado: !x.errores.length && x.votosValidos >= 3 }; }],
  ['validarCadena', 'No se entrega el checkpoint', 'C04', (cadena, ctx) => inspeccionarCadena(cadena, ctx, actividad, null)],
  ['recuperarCapacidad', 'No se compara la huella autorizada', 'R03', (resp, pass) => {
    try { restaurarClave(resp, pass); return true; } catch { return false; } }],
];
const filas = mutaciones.map(([funcion, defecto, debeDetectar, debil]) => {
  const detectado = casosDeActividad({ ...actividad, [funcion]: debil }, e)
    .filter(k => { try { return k.ejecutar() !== k.esperado; } catch { return true; } })
    .map(k => k.nombre.split(' ')[0]);
  return { funcion, defecto, debeDetectar, detectado, estado: detectado.includes(debeDetectar) ? 'OK' : 'ERROR' };
});
mkdirSync(new URL('../salidas/', import.meta.url), { recursive: true });
writeFileSync(new URL('../salidas/mutaciones.json', import.meta.url), JSON.stringify(filas, null, 2) + '\n');
for (const f of filas) console.log(`[${f.estado}] ${f.funcion}: ${f.defecto} -> detectado por ${f.detectado.join(', ') || 'ninguno'}`);
if (filas.some(f => f.estado !== 'OK')) process.exitCode = 1;
