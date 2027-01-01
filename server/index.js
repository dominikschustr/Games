import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { networkInterfaces } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { WebSocketServer } from 'ws';
import { Room, cleanName } from './room.js';

const PORT = Number(process.env.PORT) || 3011;
const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8', '.svg': 'image/svg+xml', '.woff2': 'font/woff2' };
const MOUNTS = {
  '/shared/': path.join(ROOT, 'shared'),
  '/fonts/bagel/': path.join(ROOT, 'node_modules/@fontsource/bagel-fat-one/files'),
  '/fonts/familjen/': path.join(ROOT, 'node_modules/@fontsource-variable/familjen-grotesk/files'),
};

const server = createServer(async (req, res) => {
  let url;
  try { url = decodeURIComponent(new URL(req.url, 'http://x').pathname); } catch { res.writeHead(400).end(); return; }
  if (url === '/health') { res.end('ok'); return; }
  let base = path.join(ROOT, 'public'), rel = url;
  for (const [prefix, dir] of Object.entries(MOUNTS)) if (url.startsWith(prefix)) { base = dir; rel = url.slice(prefix.length); }
  if (url === '/' || /^\/r\/[a-z0-9]{5}$/i.test(url)) rel = 'index.html';
  const file = path.join(base, rel);
  if (!file.startsWith(base + path.sep)) { res.writeHead(403).end(); return; }
  try {
    const body = await readFile(file);
    res.writeHead(200, {
      'content-type': TYPES[path.extname(file)] || 'application/octet-stream',
      'cache-control': file.endsWith('.woff2') ? 'public, max-age=31536000, immutable' : 'no-cache',
      'x-content-type-options': 'nosniff',
      'x-frame-options': 'DENY',
      'referrer-policy': 'no-referrer',
    });
    res.end(body);
  } catch { res.writeHead(404, { 'content-type': 'text/plain; charset=utf-8' }).end('Hier ist nichts. Nicht mal eine Taube.'); }
});

const rooms = new Map();
const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
function newCode() {
  let code;
  do code = Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join(''); while (rooms.has(code));
  return code;
}

// Nur die eigene Seite darf sich verbinden.
const sameOrigin = ({ req }) => {
  if (!req.headers.origin) return true;
  try { return new URL(req.headers.origin).host === req.headers.host; } catch { return false; }
};
const MAX_CONNECTIONS = 1000;
const wss = new WebSocketServer({ server, path: '/ws', maxPayload: 8 * 1024, verifyClient: (info) => wss.clients.size < MAX_CONNECTIONS && sameOrigin(info) });
wss.on('connection', (ws) => {
  ws.alive = true;
  ws.budget = 40;
  ws.on('pong', () => { ws.alive = true; });
  ws.on('error', () => {});
  const fail = (text, fatal = false) => ws.send(JSON.stringify({ t: 'error', text, fatal }));

  ws.on('message', (raw) => {
    if (ws.budget-- <= 0) return;
    let m;
    try { m = JSON.parse(raw); } catch { return; }
    if (!m || typeof m !== 'object') return;
    try {
      if (m.t === 'create' || m.t === 'join') {
        if (ws.room) return;
        let room;
        if (m.t === 'create') {
          if (rooms.size >= 500) return fail('Paris ist gerade voll. Versuch es später noch einmal.');
          room = new Room(newCode());
          rooms.set(room.code, room);
        } else {
          room = rooms.get(String(m.code || '').toLowerCase());
          if (!room) return fail('Diesen Raum gibt es nicht (mehr).', true);
        }
        const err = room.join(ws, { name: cleanName(m.name), char: m.char, token: m.token, rejoin: !!m.rejoin });
        if (err) fail(err, !!m.rejoin);
      } else if (ws.room) ws.room.handle(ws, m);
    } catch (e) {
      console.error(e);
      fail('Da ist etwas schiefgelaufen.');
    }
  });
  ws.on('close', () => ws.room?.disconnect(ws));
});

setInterval(() => {
  for (const ws of wss.clients) {
    ws.budget = Math.min(40, ws.budget + 40);
    if (ws.tick = ((ws.tick || 0) + 1) % 5) continue;
    if (!ws.alive) { ws.terminate(); continue; }
    ws.alive = false;
    ws.ping();
  }
}, 5000);
setInterval(() => { for (const r of rooms.values()) if (r.expired()) { r.close(); rooms.delete(r.code); } }, 60_000);

// Hoster schicken bei einem Update SIGTERM: Spieler informieren, sauber beenden.
for (const sig of ['SIGTERM', 'SIGINT']) process.on(sig, () => {
  for (const ws of wss.clients) {
    if (ws.readyState === 1) ws.send(JSON.stringify({ t: 'error', text: 'Der Server startet neu. Öffnet gleich einen neuen Raum.', fatal: true }));
    ws.close(1001);
  }
  server.close(() => process.exit(0));
  setTimeout(() => process.exit(0), 3000).unref();
});

server.listen(PORT, () => {
  console.log(`\n  Pleite in Paris läuft:\n  Dieser Rechner:  http://localhost:${PORT}`);
  for (const n of Object.values(networkInterfaces()).flat()) {
    if (n.family === 'IPv4' && !n.internal) console.log(`  Gleiches WLAN:   http://${n.address}:${PORT}`);
  }
  console.log('');
});
