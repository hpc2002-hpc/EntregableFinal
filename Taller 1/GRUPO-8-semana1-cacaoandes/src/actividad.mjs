/** Complete únicamente estas seis funciones apoyándose en el laboratorio guiado.
 * Se conservan los parámetros y los tipos de retorno indicados en docs/CONTRATO.md.
 * Las herramientas criptográficas están implementadas en core.mjs.
 */
import {
  verificarFirma, examinarVotos, verificarPrueba, inspeccionarCadena,
  restaurarClave, huella, firmar,
} from './core.mjs';
import { createPublicKey } from 'node:crypto';

// Devuelva boolean. Compruebe campos, tipos, fecha, cantidad y emisor.
export function validarEvento(evento, organizaciones) {
  if (evento === null || typeof evento !== 'object' || Array.isArray(evento)) return false;
  if (!Array.isArray(organizaciones)) return false;
  // Exactamente los seis campos del contrato: ni faltantes ni adicionales.
  const campos = ['id', 'lote', 'tipo', 'emisor', 'cantidad', 'fecha'];
  const claves = Object.keys(evento);
  if (claves.length !== campos.length || !campos.every(c => claves.includes(c))) return false;
  const { id, lote, tipo, emisor, cantidad, fecha } = evento;
  if (![id, lote, emisor].every(v => typeof v === 'string' && v.length > 0)) return false;
  if (!organizaciones.includes(emisor)) return false;
  if (!['REGISTRO', 'DESPACHO', 'RECEPCION'].includes(tipo)) return false;
  if (!Number.isSafeInteger(cantidad) || cantidad <= 0) return false;
  if (typeof fecha !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}\.\d{3}Z$/.test(fecha)) return false;
  // Date acepta fechas como 30 de febrero y las desplaza: se exige ida y vuelta idéntica.
  const instante = new Date(fecha);
  return !Number.isNaN(instante.getTime()) && instante.toISOString() === fecha;
}

// Devuelva boolean. Verifique contra la clave autorizada y el dominio EVENTO:red.
export function verificarAutoria(tx, actores, red) {
  const emisor = tx?.evento?.emisor;
  // Solo propiedades propias del registro: la clave nunca se toma del mensaje.
  if (typeof emisor !== 'string' || !actores || !Object.hasOwn(actores, emisor)) return false;
  return verificarFirma(tx.evento, tx.firma, actores[emisor]?.publica, `EVENTO:${red}`);
}

// Devuelva objeto con aceptado, votosValidos, organizaciones y errores. Aplique la política 3 votos y 3 organizaciones.
export function evaluarQuorum(votos, validadores, hashBloque, red) {
  const { votosValidos, organizaciones, errores } = examinarVotos(votos, validadores, hashBloque, red);
  const aceptado = errores.length === 0 && votosValidos >= 3 && organizaciones >= 3;
  return { aceptado, votosValidos, organizaciones, errores };
}

// Devuelva boolean. Compruebe la transacción contra la raíz recibida.
export function verificarInclusion(tx, prueba, raiz) {
  // La raíz se usa tal como llega; verificarPrueba devuelve false ante entradas mal formadas.
  return verificarPrueba(tx, prueba, raiz);
}

// Devuelva objeto con ok y errores. Reutilice inspeccionarCadena con sus tres reglas.
export function validarCadena(cadena, contexto, checkpoint = null) {
  const reglas = { validarEvento, verificarAutoria, evaluarQuorum };
  return inspeccionarCadena(cadena, contexto, reglas, checkpoint);
}

// Devuelva boolean. Restaure, compare identidad y pruebe una firma de desafío. Los errores deben devolver false.
export function recuperarCapacidad(respaldo, contrasena, huellaEsperada, desafio) {
  try {
    const privada = restaurarClave(respaldo, contrasena);
    // La identidad se compara antes de usar la clave recuperada.
    if (huella(privada) !== huellaEsperada) return false;
    const dominio = 'RECUPERACION:AULA-S1';
    const firma = firmar(desafio, privada, dominio);
    return verificarFirma(desafio, firma, createPublicKey(privada), dominio);
  } catch { return false; }
}
