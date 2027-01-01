// Verbindung zum Spiel. Zwei Betriebsarten hinter derselben Schnittstelle (wie WebSocket):
//  - mit Node-Server: ein normaler WebSocket
//  - auf GitHub Pages: der Raum läuft im Browser des Gastgebers, alle anderen verbinden sich per WebRTC direkt mit ihm
export const p2p = document.querySelector('meta[name="pip-mode"]')?.content === 'p2p';

const PREFIX = 'pleite-in-paris-', SAVE = 'pip-host', PING = '{"t":"ping"}';
const GUEST_TIMEOUT = 20_000, HOST_TIMEOUT = 25_000, OPEN_TIMEOUT = 20_000, MAX_GUESTS = 30;

export function openSocket(first) {
  if (!p2p) return new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const pipe = new Pipe();
  start(pipe, first).catch((e) => { console.error(e); pipe.error('Die Verbindung klappt gerade nicht. Versuch es noch einmal.'); pipe.close(); });
  return pipe;
}

/** Sieht von außen aus wie ein WebSocket. */
class Pipe {
  readyState = 0;
  transport = null;
  open(transport) { if (this.readyState) return; this.transport = transport; this.readyState = 1; this.onopen?.(); }
  send(raw) { if (this.readyState === 1) this.transport.send(raw); }
  receive(raw) { if (this.readyState < 2) this.onmessage?.({ data: raw }); }
  error(text, fatal = false) { this.receive(JSON.stringify({ t: 'error', text, fatal })); }
  close() { if (this.readyState === 3) return; this.readyState = 3; this.transport?.close(); this.onclose?.(); }
}

async function start(pipe, first) {
  await loadPeer();
  if (first.t === 'create') {
    closeHosted();
    await host(pipe);
  } else {
    const saved = readSave();
    if (hosted?.room.code === first.code) local(pipe);
    else if (saved?.code === first.code && await lock(first.code)) await host(pipe, saved);
    else guest(pipe, first);
  }
}

let loading;
const loadPeer = () => loading ??= new Promise((ok, no) => {
  const s = document.createElement('script');
  s.src = new URL('vendor/peerjs.min.js', document.baseURI).href;
  s.onload = ok;
  s.onerror = () => { loading = null; no(new Error('PeerJS fehlt')); };
  document.head.append(s);
});

// ---------- Gastgeber ----------
let hosted = null;
export const hosting = () => !!hosted;
/** Mitspieler, die gerade an diesem Browser hängen. */
export const guestCount = () => hosted?.guests.size ?? 0;
const readSave = () => { try { return JSON.parse(localStorage.getItem(SAVE)); } catch { return null; } };

/** Nur ein Fenster darf denselben Raum betreiben. Das Schloss fällt weg, sobald das Fenster zu ist. */
function lock(code) {
  if (!navigator.locks) return Promise.resolve(true);
  return new Promise((done) => {
    navigator.locks.request(PREFIX + code, { ifAvailable: true }, (l) => {
      done(!!l);
      return l ? new Promise((release) => { unlock = release; }) : undefined;
    });
  });
}
let unlock = null;

async function host(pipe, saved) {
  const [{ Room }, hub] = await Promise.all([import('./server/room.js'), import('./server/hub.js')]);
  const room = saved ? Room.restore(saved) : new Room(hub.newCode());
  if (!saved) await lock(room.code);
  const h = hosted = { room, hub, guests: new Set(), peer: null, closed: false, timers: [], last: Date.now() };
  const save = () => { if (!h.closed) try { localStorage.setItem(SAVE, JSON.stringify(room.snapshot())); } catch { /* Speicher voll: Spiel läuft trotzdem */ } };
  let pending;
  room.onChange = () => { clearTimeout(pending); pending = setTimeout(save, 200); };
  h.save = save;
  h.timers.push(setInterval(() => {
    const now = Date.now(), slept = now - h.last > 12_000;   // Gerät war im Ruhezustand: allen neue Zeit geben
    h.last = now;
    for (const g of h.guests) {
      g.budget = hub.BUDGET;
      if (slept) g.seen = now;
      if (now - g.seen > HOST_TIMEOUT) g.close(); else g.send(PING);
    }
  }, 5000));
  listen(h);
  keepAwake();
  local(pipe);
}

const rooms = (h) => ({ create: () => h.room, find: (code) => (code === h.room.code ? h.room : null) });

/** Der Gastgeber selbst spielt ohne Umweg über das Netz mit. */
function local(pipe) {
  const h = hosted, seat = { send: (raw) => queueMicrotask(() => pipe.receive(raw)), close: () => pipe.close() };
  const refill = setInterval(() => { seat.budget = h.hub.BUDGET; }, 5000);
  pipe.open({
    send: (raw) => h.hub.onMessage(seat, raw, rooms(h)),
    close: () => { clearInterval(refill); seat.room?.disconnect(seat); },
  });
}

/** Meldet den Raum beim Vermittler an, damit Mitspieler ihn über den Code finden. */
function listen(h) {
  if (h.closed) return;
  const peer = h.peer = new window.Peer(PREFIX + h.room.code), again = (ms) => { clearTimeout(h.retry); h.retry = setTimeout(() => { if (h.closed) return; peer.destroyed ? listen(h) : peer.disconnected && peer.reconnect(); }, ms); };
  peer.on('connection', (conn) => {
    if (h.guests.size >= MAX_GUESTS) { conn.close(); return; }
    const g = {
      seen: Date.now(),
      send: (raw) => { if (conn.open) conn.send(raw); },
      close: () => { if (!h.guests.delete(g)) return; g.room?.disconnect(g); setTimeout(() => conn.close(), 300); },
    };
    h.guests.add(g);
    conn.on('data', (raw) => { g.seen = Date.now(); if (typeof raw === 'string' && raw !== PING) h.hub.onMessage(g, raw, rooms(h)); });
    conn.on('close', g.close);
    conn.on('error', g.close);
  });
  peer.on('disconnected', () => again(1500));
  peer.on('close', () => again(2500));
  // Nach dem Neuladen ist der alte Name beim Vermittler oft noch ein paar Sekunden belegt.
  peer.on('error', (e) => { if (['unavailable-id', 'network', 'server-error', 'socket-error', 'socket-closed'].includes(e.type)) again(2500); });
}

export function closeHosted() {
  const h = hosted;
  if (!h) return;
  hosted = null;
  h.closed = true;
  clearTimeout(h.retry);
  h.timers.forEach(clearInterval);
  localStorage.removeItem(SAVE);
  for (const g of h.guests) g.send(JSON.stringify({ t: 'error', text: 'Der Gastgeber hat den Raum geschlossen.', fatal: true }));
  h.room.close();
  setTimeout(() => h.peer?.destroy(), 600);
  unlock?.(); unlock = null;
  awake?.release().catch(() => {}); awake = null;
}

let awake = null;
async function keepAwake() {
  if (!hosted || document.visibilityState !== 'visible') return;
  try { awake = await navigator.wakeLock?.request('screen') ?? null; } catch { /* z. B. Energiesparmodus */ }
}
if (p2p) {
  document.addEventListener('visibilitychange', keepAwake);
  addEventListener('pagehide', () => hosted?.save());
  addEventListener('beforeunload', (e) => { if (guestCount() && hosted.room.game) e.preventDefault(); });
}

// ---------- Mitspieler ----------
let misses = 0;
function guest(pipe, first) {
  const peer = new window.Peer();
  let conn, beat, seen = Date.now();
  const stop = () => { clearInterval(beat); clearTimeout(slow); peer.destroy(); };
  const slow = setTimeout(() => {
    if (!first.rejoin) pipe.error('Der Raum antwortet nicht. Manche Netzwerke, zum Beispiel in Firmen, blockieren direkte Verbindungen.');
    drop();
  }, OPEN_TIMEOUT);
  const drop = () => { stop(); pipe.close(); };
  pipe.transport = { close: stop, send: () => {} };
  peer.on('open', () => {
    conn = peer.connect(PREFIX + first.code, { reliable: true });
    conn.on('open', () => {
      clearTimeout(slow);
      misses = 0; seen = Date.now();
      pipe.open({ send: (raw) => { if (conn.open) conn.send(raw); }, close: stop });
      beat = setInterval(() => { if (Date.now() - seen > GUEST_TIMEOUT) drop(); else conn.send(PING); }, 5000);
    });
    conn.on('data', (raw) => { seen = Date.now(); if (typeof raw === 'string' && raw !== PING) pipe.receive(raw); });
    conn.on('close', drop);
    conn.on('error', drop);
  });
  peer.on('error', (e) => {
    if (e.type === 'peer-unavailable') {
      // Beim Wiederverbinden lädt der Gastgeber vielleicht nur neu, deshalb erst nach einigen Versuchen aufgeben.
      if (!first.rejoin || ++misses > 10) { misses = 0; pipe.error('Diesen Raum gibt es nicht (mehr). Der Gastgeber muss die Seite offen haben.', true); stop(); return; }
    } else if (pipe.readyState === 1) return;    // nur der Vermittler ist weg, die direkte Verbindung steht
    drop();
  });
}

// ---------- Neue Fassung ----------
/** Holt die neue Fassung, falls der Browser noch eine alte zwischengespeichert hat. */
export async function update() {
  const mine = document.querySelector('meta[name="pip-version"]')?.content;
  if (!mine) return;
  try {
    const now = (await (await fetch('version.txt', { cache: 'no-store' })).text()).trim();
    if (!/^[0-9a-f]{10}$/.test(now) || now === mine || new URLSearchParams(location.search).get('v') === now) return;
    location.replace(`${location.pathname}?v=${now}${location.hash}`);
  } catch { /* offline: mit der vorhandenen Fassung weiterspielen */ }
}
