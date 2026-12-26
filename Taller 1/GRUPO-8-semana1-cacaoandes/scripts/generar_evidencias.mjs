/** Reproduce toda la práctica y reúne en evidencias/ los resultados de una misma sesión. */
import { spawnSync } from 'node:child_process';
import { mkdirSync, rmSync, writeFileSync, copyFileSync, readFileSync, readdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { join, dirname } from 'node:path';

const raiz = fileURLToPath(new URL('..', import.meta.url));
const salidas = join(raiz, 'salidas');
const destino = join(raiz, 'evidencias', 'ejecucion');
rmSync(salidas, { recursive: true, force: true });
rmSync(destino, { recursive: true, force: true });
mkdirSync(join(destino, 'consola'), { recursive: true });
const pruebas = readdirSync(join(raiz, 'test')).filter(f => f.endsWith('.test.mjs')).sort().map(f => `test/${f}`);
const pasos = [
  ['01_diagnostico', ['scripts/diagnostico.mjs']],
  ['02_pruebas_base', ['--test', 'test/base.test.mjs']],
  ...['E', 'F', 'M', 'Q', 'C', 'R'].map(g => [`03_grupo_${g}`, ['scripts/ejecutar.mjs', `--grupo=${g}`]]),
  ['04_ejecucion_completa', ['scripts/ejecutar.mjs']],
  ['05_pruebas_automaticas', ['--test', ...pruebas]],
  ['06_trazabilidad_CAC-201', ['scripts/trazabilidad.mjs', 'CAC-201']],
  ['07_trazabilidad_CAC-202', ['scripts/trazabilidad.mjs', 'CAC-202']],
  ['08_escenarios', ['scripts/escenarios.mjs']],
  ['09_mutaciones', ['scripts/control_mutaciones.mjs']],
  ['10_limitaciones', ['scripts/sondeo_limitaciones.mjs']],
];
const inicio = new Date().toISOString();
const git = args => spawnSync('git', args, { cwd: raiz, encoding: 'utf8' }).stdout?.trim() ?? '';
const codigo = ['src', 'scripts', 'test', 'datos'];
const commitCodigo = git(['log', '-1', '--format=%h', '--', ...codigo]) || 'sin git';
const cambiosSinConfirmar = git(['status', '--porcelain', '--', ...codigo]) !== '';
const resumen = [];
for (const [nombre, args] of pasos) {
  const r = spawnSync(process.execPath, args, { cwd: raiz, encoding: 'utf8' });
  const salida = `${r.stdout}${r.stderr}`.split(raiz).join('./');
  writeFileSync(join(destino, 'consola', `${nombre}.txt`), `$ node ${args.join(' ')}\n${salida}[código de salida: ${r.status}]\n`);
  resumen.push({ paso: nombre, comando: `node ${args.join(' ')}`, codigo: r.status });
  console.log(`${r.status === 0 ? 'OK   ' : 'FALLO'} ${nombre}`);
}
const archivos = ['resultados.json', 'cadena.json', 'inclusion.json', 'referencias/registro_publico.json',
  'referencias/checkpoint.json', 'nodos/productor.json', 'nodos/cooperativa.json', 'nodos/transportista.json',
  'nodos/exportador.json', 'escenarios.json', 'negativos/cadena_modificada.json', 'negativos/cadena_recalculada.json',
  'negativos/cadena_truncada.json', 'mutaciones.json', 'limitaciones.json'];
// El respaldo cifrado no se copia: su contraseña solo existe en memoria y no sirve fuera de la ejecución.
for (const f of archivos) {
  mkdirSync(dirname(join(destino, f)), { recursive: true });
  copyFileSync(join(salidas, f), join(destino, f));
}
const sha = f => createHash('sha256').update(readFileSync(join(destino, f))).digest('hex');
const consolas = resumen.map(p => `consola/${p.paso}.txt`);
writeFileSync(join(destino, 'manifiesto.json'), JSON.stringify({ inicio, fin: new Date().toISOString(),
  commitCodigo, cambiosSinConfirmar,
  node: process.versions.node, plataforma: process.platform, pasos: resumen,
  sha256: Object.fromEntries([...archivos, ...consolas].map(f => [f, sha(f)])) }, null, 2) + '\n');
if (resumen.some(p => p.codigo !== 0)) process.exitCode = 1;
console.log(`Evidencias en evidencias/ejecucion/`);
