/* Cambia la versión de ARCAPAY en todos los archivos que la llevan y la clave de caché de sw.js.
   Uso: node herramientas/version.mjs 1.30.0   ·   sin número solo revisa que todos coincidan. */
import fs from 'node:fs';
const raiz = new URL('../', import.meta.url), nueva = process.argv[2];
if (nueva && !/^\d+\.\d+\.\d+$/.test(nueva)) throw new Error('Escribe la versión como 1.30.0');
const partes = fs.readdirSync(new URL('app/', raiz)).filter((f) => f.endsWith('.js') && !['nucleo.js', 'envios.js'].includes(f));
const donde = [['index.html', /(\?v=)(\d+\.\d+\.\d+)/g, 3], ['sw.js', /(const VERSION = ')(\d+\.\d+\.\d+)/g, 1], ['app/nucleo.js', /(const APP_VERSION = ')(\d+\.\d+\.\d+)/g, 1],
  ...partes.map((f) => ['app/' + f, new RegExp(`(trozo\\('${f.slice(0, -3)}', ')(\\d+\\.\\d+\\.\\d+)`, 'g'), 1])];
const vistas = new Set();
for (const [f, re, n] of donde) {
  const u = new URL(f, raiz), t = fs.readFileSync(u, 'utf8'), l = [...t.matchAll(re)];
  if (l.length !== n) throw new Error(`${f}: se esperaban ${n} versiones y hay ${l.length}`);
  l.forEach((m) => vistas.add(nueva || m[2]));
  if (nueva) fs.writeFileSync(u, t.replace(re, `$1${nueva}`));
}
const sw = new URL('sw.js', raiz), t = fs.readFileSync(sw, 'utf8');
for (const f of [...partes, 'nucleo.js', 'envios.js', 'estilos.css']) if (!t.includes(`'${f}'`)) throw new Error(`Falta ${f} en la lista PARTES de sw.js`);
if (nueva) fs.writeFileSync(sw, t.replace(/cg-shell-v(\d+)/, (x, k) => 'cg-shell-v' + (+k + 1)));
if (vistas.size !== 1) throw new Error('Hay versiones distintas: ' + [...vistas].join(', '));
console.log('Todo en la versión ' + [...vistas][0]);
