// Baut die Fassung für GitHub Pages nach dist/: nur Dateien, kein Server.
import { createHash } from 'node:crypto';
import { cp, mkdir, readdir, readFile, rm, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..'), at = (...p) => path.join(root, ...p), out = (...p) => at('dist', ...p);
await rm(out(), { recursive: true, force: true });
await cp(at('public'), out(), { recursive: true });
await cp(at('shared'), out('shared'), { recursive: true });
await mkdir(out('server')); await mkdir(out('vendor')); await mkdir(out('fonts'));
for (const f of ['room', 'engine', 'bot', 'cards', 'hub']) await cp(at('server', `${f}.js`), out('server', `${f}.js`));
await cp(at('node_modules/peerjs/LICENSE'), out('vendor/peerjs.LICENSE.txt'));
await writeFile(out('vendor/peerjs.min.js'), (await readFile(at('node_modules/peerjs/dist/peerjs.min.js'), 'utf8')).replace(/\n?\/\/# sourceMappingURL=.*/g, ''));
await cp(at('node_modules/@fontsource-variable/archivo/files/archivo-latin-wdth-normal.woff2'), out('fonts/archivo-latin-wdth-normal.woff2'));
await cp(at('node_modules/@fontsource-variable/archivo/LICENSE'), out('fonts/LICENSE.txt'));

// GitHub Pages lässt Browser Dateien zehn Minuten behalten. Jede Fassung bekommt deshalb eigene Adressen (?v=…),
// damit nie alte und neue Dateien gemischt werden. Die Seite vergleicht sich beim Öffnen mit version.txt.
const code = (await readdir(out(), { recursive: true })).filter((f) => /\.(js|css|html)$/.test(f)).sort(), sum = createHash('sha1');
for (const f of code) sum.update(await readFile(out(f)));
const version = sum.digest('hex').slice(0, 10);
for (const f of code.filter((x) => x.endsWith('.js') && !x.startsWith('vendor'))) {
  await writeFile(out(f), (await readFile(out(f), 'utf8')).replace(/((?:from |import\()')(\.[^'?]+\.js)'/g, `$1$2?v=${version}'`));
}
await writeFile(out('version.txt'), version);

// Der Spielstand kommt von anderen Browsern: fremde Skripte sind deshalb ganz verboten.
const csp = ["default-src 'self'", "script-src 'self'", "style-src 'self' 'unsafe-inline'", "img-src 'self' data:", "connect-src 'self' https://0.peerjs.com wss://0.peerjs.com", "object-src 'none'", "base-uri 'none'", "form-action 'none'"].join('; ');
// Pages liegt in einem Unterordner, deshalb relative Pfade.
const html = (await readFile(out('index.html'), 'utf8')).replace(/(href|src)="\/([^"]+\.(?:js|css))"/g, `$1="./$2?v=${version}"`).replace(/(href|src)="\//g, '$1="./'), mark = '<meta charset="utf-8">';
if (!html.includes(mark)) throw new Error('index.html hat sich geändert');
await writeFile(out('index.html'), html.replace(mark, `${mark}\n  <meta http-equiv="Content-Security-Policy" content="${csp}">\n  <meta name="pip-mode" content="p2p">\n  <meta name="pip-version" content="${version}">\n  <meta name="referrer" content="no-referrer">`));
await writeFile(out('.nojekyll'), '');
console.log('Fertig: dist/');
