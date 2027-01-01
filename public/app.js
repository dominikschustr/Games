import {
  TILES, GROUPS, CHARACTERS, ITEMS, LEVELS, LEVEL_FACTOR, METROS, METRO_FARE, WORLD_EVENTS, STAGE, layout, groupTiles,
} from '/shared/board.js';
import { figure, avatar, panorama, pigeonSvg } from '/art.js';
import { sfx, isMuted, toggleMute } from '/sound.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fr = (n) => `${Number(n).toLocaleString('de-DE')}\u202f₣`;
const wait = (ms) => new Promise((r) => setTimeout(r, document.hidden ? 0 : ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMOTES = ['Oh là là!', 'Sacrebleu!', 'Non, non, non.', 'Merci, Geldbeutel!', 'Ich streike!', 'Bof.'];

const app = $('#app'), dialogRoot = $('#dialog-root');
const pos = layout();
let ws, me = null, room = null, game = null, chat = [], screen = '', unread = 0;
let tab = 'log', queue = [], playing = false, retry = 0, left = false;
let myChar = localStorage.getItem('pip-char') || Object.keys(CHARACTERS)[Math.floor(Math.random() * 8)];
const shown = {};          // Figurenposition, wie sie gerade auf dem Brett steht
const codeFromUrl = () => (location.pathname.match(/^\/r\/([a-z0-9]{5})$/i) || [])[1]?.toLowerCase();
const tokenKey = (c) => `pip-token-${c}`;

// ---------- Verbindung ----------
function connect(first) {
  if (ws && ws.readyState <= 1) { if (ws.readyState === 1) ws.send(JSON.stringify(first)); return; }
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss' : 'ws'}://${location.host}/ws`);
  const sock = ws;
  sock.onopen = () => { retry = 0; $('#offline')?.remove(); sock.send(JSON.stringify(first)); };
  sock.onmessage = (e) => receive(JSON.parse(e.data));
  sock.onclose = () => {
    if (sock !== ws || left) return;
    if (!me) { if (screen === 'home') toast('Keine Verbindung zum Server.'); return; }
    if (!$('#offline')) document.body.insertAdjacentHTML('beforeend', '<div id="offline" role="alert">Verbindung weg. Wir suchen ein WLAN im Café …</div>');
    setTimeout(() => rejoin(room.code), Math.min(8000, 500 * 2 ** retry++));
  };
}
const send = (m) => { if (ws?.readyState === 1) ws.send(JSON.stringify(m)); };
const act = (type, extra = {}) => send({ t: 'act', a: { type, ...extra } });
const rejoin = (code) => connect({ t: 'join', code, token: localStorage.getItem(tokenKey(code)), rejoin: true });

function receive(m) {
  if (m.t === 'joined') {
    me = m.id; chat = m.chat; left = false;
    localStorage.setItem(tokenKey(m.code), m.token);
    if (codeFromUrl() !== m.code) history.replaceState(null, '', `/r/${m.code}`);
  } else if (m.t === 'state') { queue.push(m); play(); }
  else if (m.t === 'chat') {
    chat.push(m.msg);
    if (tab !== 'chat' && m.msg.id !== me) unread++;
    renderChat();
  } else if (m.t === 'emote') bubble(m.id, EMOTES[m.n] || EMOTES[0]);
  else if (m.t === 'error') {
    toast(m.text);
    if (m.fatal) { const c = codeFromUrl(); if (c) localStorage.removeItem(tokenKey(c)); goHome(c); }
  }
}
function goHome(code = '') {
  left = true; me = null; game = null; room = null; queue = [];
  ws?.close(); ws = null;
  for (const k of Object.keys(shown)) delete shown[k];
  closeDialog();
  $('#offline')?.remove();
  history.replaceState(null, '', code ? `/r/${code}` : '/');
  renderHome();
}

// ---------- Ablauf: Ereignisse nacheinander abspielen, dann Stand zeigen ----------
async function play() {
  if (playing) return;
  playing = true;
  while (queue.length) {
    const s = queue.shift();
    const rush = queue.length > 4 || document.hidden;
    try {
      room = s;
      const prev = game;
      game = s.game;
      if (!game) { renderLobby(); continue; }
      if (screen !== 'game' || !prev) { buildGame(); s.events = s.events.filter((e) => e.k === 'turn'); }
      if (!rush) for (const e of s.events) { await animate(e); if (left) break; }
      if (left) break;
      for (const p of game.players) shown[p.id] = p.pos;
      renderGame();
    } catch (err) { console.error(err); }
  }
  playing = false;
}

async function animate(e) {
  const p = game.players.find((x) => x.id === e.p), mine = e.p === me;
  switch (e.k) {
    case 'dice': hideActions(); sfx.dice(); await rollDice(e.d); break;
    case 'move':
      for (const i of e.path) { shown[e.p] = i; placeTokens(e.p); sfx.step(); await wait(calm ? 30 : 165); }
      await wait(150); break;
    case 'jump': shown[e.p] = e.to; placeTokens(e.p); await wait(500); break;
    case 'jam': sfx.horn(); toast(`${p.name} steckt im Kreisel fest!`, '🚗'); break;
    case 'money': floatMoney(e); if (mine) (e.amt > 0 ? sfx.coin : sfx.pay)(); await wait(120); break;
    case 'card': sfx.card(); await showCard(e, avatar(p.char) + `<b>${esc(p.name)}</b>`, 2500); break;
    case 'world': sfx.world(); await showCard(e, '<b>Eilmeldung</b>', 2500, 'news'); break;
    case 'note': toast(e.text, e.icon); await wait(700); break;
    case 'item': if (mine) { sfx.buy(); toast(`In deiner Tasche: ${ITEMS[e.item].name}. ${ITEMS[e.item].text}`, ITEMS[e.item].icon); } break;
    case 'use': toast(`${p.name}: ${ITEMS[e.item].name}`, ITEMS[e.item].icon); break;
    case 'buy': sfx.buy(); flash(e.tile); break;
    case 'build': sfx.buy(); flash(e.tile); break;
    case 'pigeon': game.pigeon = e.to; sfx.coo(); placePigeon(); await wait(500); break;
    case 'bid': sfx.bid(); break;
    case 'offer': if (e.to === me) { sfx.turn(); toast(`${p.name} hat ein Angebot für dich.`, '🤝'); } break;
    case 'deal': sfx.coin(); break;
    case 'broke': sfx.sad(); await showCard({ icon: '🔑', title: `${p.name} ist pleite`, text: 'Ab sofort: Schlüsselanhänger am Trocadéro, drei für fünf Euro.' }, avatar(p.char), 2300, 'news'); break;
    case 'turn': if (mine) { sfx.turn(); document.title = 'Du bist dran! Pleite in Paris'; } else document.title = 'Pleite in Paris'; break;
    case 'win': document.title = 'Pleite in Paris'; sfx.win(); confetti(); break;
  }
}

// ---------- Startseite ----------
function renderHome() {
  screen = 'home';
  document.title = 'Pleite in Paris';
  const code = codeFromUrl() || '';
  app.innerHTML = `<main class="home" data-time="1">${panorama()}
    <div class="home-in">
      <h1 class="logo"><span>Pleite</span><small>in</small><span>Paris</span></h1>
      <p class="lead">Kauf Cafés, streike im richtigen Moment und nimm dich vor der Taube in Acht.</p>
      <form class="panel join">
        <label for="name">Dein Name</label>
        <input id="name" maxlength="16" autocomplete="nickname" required value="${esc(localStorage.getItem('pip-name') || '')}" placeholder="z. B. Amélie">
        <fieldset><legend>Deine Figur</legend><div class="chars">${charButtons()}</div></fieldset>
        <p class="char-name">${CHARACTERS[myChar].name}</p>
        ${code ? `<button class="btn big">Raum ${esc(code.toUpperCase())} beitreten</button><button type="button" class="btn ghost" data-new>Lieber eigenen Raum öffnen</button>`
    : `<button class="btn big">Neuen Raum öffnen</button>
        <div class="or"><input id="code" maxlength="5" placeholder="Raumcode" aria-label="Raumcode" autocapitalize="none" autocomplete="off"><button type="button" class="btn ghost" data-join>Beitreten</button></div>`}
      </form>
    </div></main>`;
  const go = (m) => {
    const name = $('#name').value.trim();
    if (!name) { $('#name').focus(); toast('Wie heißt du denn?'); return; }
    localStorage.setItem('pip-name', name);
    connect({ ...m, name, char: myChar });
  };
  $('form').onsubmit = (e) => { e.preventDefault(); go(code ? { t: 'join', code } : { t: 'create' }); };
  $('[data-new]')?.addEventListener('click', () => go({ t: 'create' }));
  const join = () => { const c = $('#code').value.trim().toLowerCase(); if (c.length === 5) go({ t: 'join', code: c }); else toast('Der Raumcode hat fünf Zeichen.'); };
  $('[data-join]')?.addEventListener('click', join);
  $('#code')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); join(); } });
  $('.chars').onclick = (e) => {
    const b = e.target.closest('[data-char]'); if (!b) return;
    pickChar(b.dataset.char);
    $$('.chars button').forEach((x) => x.setAttribute('aria-pressed', x === b));
    $('.char-name').textContent = CHARACTERS[myChar].name;
  };
}
const pickChar = (c) => { myChar = c; localStorage.setItem('pip-char', c); };
const charButtons = (sel = myChar, taken = []) => Object.entries(CHARACTERS).map(([k, c]) =>
  `<button type="button" data-char="${k}" aria-pressed="${k === sel}" aria-label="${c.name}" title="${c.name}" ${taken.includes(k) ? 'disabled' : ''}>${avatar(k)}</button>`).join('');

// ---------- Lobby ----------
function renderLobby() {
  screen = 'lobby';
  closeDialog();
  const host = room.host === me, mine = room.seats.find((s) => s.id === me), s = room.settings;
  const opt = (key, v, label) => `<button type="button" data-set="${key}" data-v="${v}" aria-pressed="${s[key] === v}" ${host ? '' : 'disabled'}>${label}</button>`;
  app.innerHTML = `<main class="home lobby" data-time="2">${panorama()}
    <div class="home-in wide">
      <header class="lobby-head"><h1 class="logo small"><span>Pleite</span><small>in</small><span>Paris</span></h1><button class="btn ghost light" data-leave>Raum verlassen</button></header>
      <div class="lobby-grid">
        <section class="panel">
          <h2>Wer spielt mit?</h2>
          <ul class="seats">${room.seats.map((p) => `<li class="${p.online ? '' : 'off'}">${avatar(p.char)}<span><b>${esc(p.name)}</b><small>${p.bot ? 'Computergegner' : p.id === room.host ? 'Gastgeber' : p.online ? CHARACTERS[p.char].name : 'offline'}</small></span>${host && p.id !== me ? `<button class="x" data-kick="${p.id}" aria-label="${esc(p.name)} entfernen">×</button>` : ''}</li>`).join('')}</ul>
          ${host && room.seats.length < 8 ? '<button class="btn ghost" data-bot>Computergegner dazu</button>' : ''}
          <h3>Deine Figur</h3><div class="chars">${charButtons(mine?.char, room.seats.filter((x) => x.id !== me).map((x) => x.char))}</div>
        </section>
        <section class="panel">
          <h2>Freunde einladen</h2>
          <div class="invite"><output>${esc(room.code.toUpperCase())}</output><button class="btn ghost" data-copy>Link kopieren</button></div>
          <h3>Spielart</h3><div class="seg">${opt('classic', true, 'Klassisch')}${opt('classic', false, 'Pariser Chaos')}</div><p class="muted hint">${s.classic ? 'Kaufen, ganze Viertel sammeln, gleichmäßig ausbauen.' : 'Mit Taube, Streiks, Gegenständen und Métro-Umstieg.'}</p>
          <h3>Startgeld</h3><div class="seg">${[800, 1200, 1800, 2500].map((v) => opt('money', v, fr(v))).join('')}</div>
          <h3>Spieldauer</h3><div class="seg">${[[15, '15 Runden'], [25, '25 Runden'], [40, '40 Runden'], [0, 'Bis zur Pleite']].map(([v, l]) => opt('rounds', v, l)).join('')}</div>
          <h3>Abgelehnte Häuser</h3><div class="seg">${opt('auctions', true, 'versteigern')}${opt('auctions', false, 'bleiben frei')}</div>
          ${host ? `<button class="btn big" data-start ${room.seats.length < 2 ? 'disabled' : ''}>${room.seats.length < 2 ? 'Es fehlt noch jemand' : 'Spiel starten'}</button>` : '<p class="waiting">Der Gastgeber startet das Spiel.</p>'}
        </section>
      </div>
    </div></main>`;
}
async function copyLink() {
  const url = `${location.origin}/r/${room.code}`;
  try { await navigator.clipboard.writeText(url); toast('Link kopiert. Ab damit in die Gruppe!', '🔗'); }
  catch { prompt('Link zum Kopieren:', url); }
}

// ---------- Spielfeld ----------
const TYPE_ICON = { start: '🚉', card: '🎭', metro: 'M', market: '🧺', trap: '', jam: '🚗', thief: '🕶️', ticket: '🧾' };
function tileHtml(t) {
  const p = pos[t.id];
  const style = `left:${p.x - STAGE.tw / 2}px;top:${p.y - STAGE.th / 2}px;${t.group ? `--g:${GROUPS[t.group].color}` : ''}`;
  const head = t.type === 'prop' ? `<span class="arr">${t.arr.replace(/(\d+)(er|e)/, '$1<sup>$2</sup>')} Arr<sup>t</sup></span>`
    : t.type === 'trap' ? `<span class="arr">${t.name === 'Louvre' ? '🖼️' : '🗼'}</span>` : `<span class="ico">${TYPE_ICON[t.type]}</span>`;
  const short = { 'Kreisel am Triumphbogen': 'Kreisel' }[t.name] || t.name;
  return `<button class="tile ${t.type}" data-tile="${t.id}" style="${style}" aria-label="${esc(t.name)}">${head}<span class="nm">${esc(short)}</span><span class="pr"></span><span class="own"></span></button>`;
}
function buildGame() {
  screen = 'game';
  tab = 'log'; unread = 0;
  app.innerHTML = `<main class="game">
    <section class="board-wrap" aria-label="Spielbrett">
      <div class="stage-box"><div class="stage" data-time="0">
        <div class="view">${panorama()}</div>
        ${TILES.map(tileHtml).join('')}
        <div class="pigeon" hidden>${pigeonSvg}</div>
        ${game.players.map((p) => `<div class="token" data-token="${p.id}" style="--pc:${CHARACTERS[p.char].color}">${figure(p.char)}</div>`).join('')}
      </div></div>
      <div class="banner"></div>
    </section>
    <section class="actions" aria-live="polite"><div class="dice" hidden><i class="die"></i><i class="die"></i></div><div class="act-body"></div></section>
    <aside class="side">
      <header class="side-head"><span class="round"></span><span class="tools"><button data-rules>Regeln</button><button data-mute></button><button data-quit>Aufgeben</button></span></header>
      <ul class="players"></ul>
      <section class="bag"></section>
      <section class="talk"><div class="tabs" role="tablist"><button role="tab" data-tab="log">Verlauf</button><button role="tab" data-tab="chat">Chat</button></div>
        <div class="feed"></div>
        <div class="emotes">${EMOTES.map((e, i) => `<button data-emote="${i}">${e}</button>`).join('')}</div>
        <form class="chatform"><input maxlength="200" placeholder="Nachricht" aria-label="Nachricht" autocomplete="off"><button class="btn small">Senden</button></form></section>
    </aside></main>`;
  for (const p of game.players) shown[p.id] = p.pos;
  $('.chatform').onsubmit = (e) => { e.preventDefault(); const i = $('.chatform input'); if (i.value.trim()) { send({ t: 'chat', text: i.value }); i.value = ''; setTab('chat'); } };
  new ResizeObserver(fit).observe($('.board-wrap'));
  fit();
}
function fit() {
  const w = $('.board-wrap'), b = $('.stage-box'), s = $('.stage');
  if (!w) return;
  const small = innerWidth < 900;
  const k = small ? Math.max(0.74, w.clientWidth / STAGE.w) : Math.min(w.clientWidth / STAGE.w, w.clientHeight / STAGE.h);
  s.style.transform = `scale(${k})`;
  b.style.width = `${STAGE.w * k}px`;
  b.style.height = `${STAGE.h * k}px`;
  placeActions();
}
function placeActions() {
  const a = $('.actions'), w = $('.board-wrap');
  if (!a) return;
  if (innerWidth < 900) { a.style.cssText = ''; return; }
  const r = w.getBoundingClientRect();
  a.style.left = `${r.left + r.width / 2}px`;
  a.style.top = `${r.top + r.height * 0.62}px`;
}

function placeTokens(follow) {
  const by = {};
  for (const p of game.players) {
    const el = $(`[data-token="${p.id}"]`);
    if (!el) continue;
    el.hidden = p.broke;
    if (!p.broke) (by[shown[p.id]] ??= []).push(el);
  }
  for (const [i, els] of Object.entries(by)) {
    const t = pos[i];
    els.forEach((el, k) => {
      const row = Math.floor(k / 3), inRow = Math.min(3, els.length - row * 3), off = ((k % 3) - (inRow - 1) / 2) * 27;
      const flat = t.ny !== 0;
      el.style.transform = `translate(${t.lx - t.nx * row * 26 + (flat ? off : 0)}px, ${t.ly - t.ny * row * 26 + (flat ? 0 : off)}px) translate(-50%, -50%)`;
    });
  }
  if (follow && innerWidth < 900) {
    const w = $('.board-wrap'), k = $('.stage-box').clientWidth / STAGE.w, t = pos[shown[follow]];
    w.scrollTo({ left: t.x * k - w.clientWidth / 2, top: t.y * k - w.clientHeight / 2, behavior: 'smooth' });
  }
}
function placePigeon() {
  const el = $('.pigeon');
  if (!el) return;
  el.hidden = game.pigeon === null;
  if (game.pigeon !== null) el.style.transform = `translate(${pos[game.pigeon].x - 25}px, ${Math.max(0, pos[game.pigeon].y - 62)}px)`;
}
const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
const dieFace = (n) => Array.from({ length: 9 }, (_, i) => `<b class="${PIPS[n].includes(i) ? 'on' : ''}"></b>`).join('');
async function rollDice(d) {
  const box = $('.dice');
  box.hidden = false;
  box.classList.add('roll');
  for (let k = 0; k < (calm ? 1 : 7); k++) { $$('.die', box).forEach((x) => { x.innerHTML = dieFace(1 + Math.floor(Math.random() * 6)); }); await wait(75); }
  $$('.die', box).forEach((x, i) => { x.innerHTML = dieFace(d[i]); });
  box.classList.remove('roll');
  await wait(300);
}
const hideActions = () => { $('.act-body').innerHTML = ''; };

// ---------- Stand zeichnen ----------
const byId = (id) => game.players.find((p) => p.id === id);
function renderGame() {
  if (screen !== 'game') buildGame();
  $('.stage').dataset.time = (game.round - 1) % 4;
  for (const t of TILES) {
    const s = game.tiles[t.id], el = $(`[data-tile="${t.id}"]`), o = s.owner && byId(s.owner);
    el.classList.toggle('pawned', s.pawned);
    el.classList.toggle('owned', !!o);
    el.classList.toggle('hot', game.event?.id === 'fashion' && game.event.group === t.group);
    el.style.setProperty('--pc', o ? CHARACTERS[o.char].color : 'transparent');
    $('.own', el).innerHTML = o ? figure(o.char) : '';
    $('.pr', el).textContent = !t.price ? '' : s.pawned ? 'verpfändet' : !o ? (t.type === 'trap' ? `${t.price} ₣` : `${t.price} ₣`) : t.type === 'trap' && room.settings.classic ? '8 × Wurf' : s.level ? LEVELS[s.level].icon.repeat(1) + ` ${s.rent} ₣` : `${s.rent} ₣`;
    el.classList.toggle('lvl', s.level > 0);
  }
  placeTokens(game.cur);
  placePigeon();
  $$('.token').forEach((el) => el.classList.toggle('active', el.dataset.token === game.cur && game.phase !== 'over'));
  $('.round').textContent = `Runde ${Math.min(game.round, game.maxRounds || Infinity)}${game.maxRounds ? ` von ${game.maxRounds}` : ''}`;
  $('[data-mute]').textContent = isMuted() ? 'Ton an' : 'Ton aus';
  $('[data-quit]').textContent = game.phase === 'over' || byId(me)?.broke ? 'Verlassen' : 'Aufgeben';
  const ev = game.event && WORLD_EVENTS[game.event.id];
  $('.banner').innerHTML = ev ? `<span>${ev.icon}</span> <b>${ev.name}</b> ${game.event.group ? `${ev.text} ${GROUPS[game.event.group].name}` : ev.text}` : '';
  $('.players').innerHTML = game.players.map((p) => {
    const seat = room.seats.find((s) => s.id === p.id);
    const groups = Object.entries(GROUPS).map(([g, v]) => { const n = groupTiles(g).filter((i) => game.tiles[i].owner === p.id).length; return n ? `<i style="--g:${v.color}" title="${v.name}: ${n} von 3">${'<b></b>'.repeat(n)}</i>` : ''; }).join('');
    const flags = [p.shield && '🧤', p.stink && '🧀', p.stuck && '🚗'].filter(Boolean).join('');
    const status = p.broke ? 'pleite' : !seat || !seat.online ? 'Autopilot' : `Vermögen ${fr(p.worth)}`;
    return `<li class="${p.id === game.cur && game.phase !== 'over' ? 'cur' : ''} ${p.broke ? 'broke' : ''}" data-player="${p.id}" style="--pc:${CHARACTERS[p.char].color}">${avatar(p.char)}
      <div><b>${esc(p.name)}${p.id === me ? ' <em>du</em>' : ''} ${flags}</b><small>${status}${p.itemCount ? ` · 🎒 ${p.itemCount}` : ''}</small><span class="pips">${groups}</span></div>
      <strong>${fr(p.money)}</strong>${p.id !== me && !p.broke && !byId(me)?.broke && game.phase !== 'over' ? `<button class="btn small ghost" data-trade="${p.id}">Handeln</button>` : ''}</li>`;
  }).join('');
  renderBag();
  renderActions();
  renderChat();
  if (dialogRoot.dataset.tile) openTile(Number(dialogRoot.dataset.tile));
  renderOffers();
}
function renderBag() {
  const p = byId(me), el = $('.bag');
  if (!p || p.broke) { el.innerHTML = ''; return; }
  const can = game.cur === me && ['roll', 'end'].includes(game.phase);
  el.innerHTML = p.items.length ? `<h2>Deine Tasche</h2>${p.items.map((k) => {
    const ok = can && !(k === 'scooter' && (game.phase !== 'roll' || p.stuck)) && !(k === 'espresso' && p.stuck);
    return `<button class="item" data-item="${k}" ${ok ? '' : 'disabled'} title="${ITEMS[k].text}"><span>${ITEMS[k].icon}</span><span><b>${ITEMS[k].name}</b><small>${ITEMS[k].text}</small></span></button>`;
  }).join('')}` : '';
}

let auctionTimer;
function renderActions() {
  clearInterval(auctionTimer);
  const el = $('.act-body'), box = $('.dice'), g = game, p = byId(me), cur = byId(g.cur), mine = g.cur === me;
  if (!g.turn.dice) box.hidden = true;
  const btn = (a, label, cls = '', dis = false) => `<button class="btn ${cls}" data-act="${a}" ${dis ? 'disabled' : ''}>${label}</button>`;
  let h = '';
  if (g.phase === 'over') {
    const rank = [...g.players].sort((a, b) => a.broke - b.broke || b.worth - a.worth), w = byId(g.winner);
    box.hidden = true;
    h = `<div class="winner">${figure(w.char)}</div><h2>${esc(w.name)} regiert Paris!</h2><ol class="rank">${rank.map((r) => `<li>${esc(r.name)}<b>${r.broke ? 'pleite' : fr(r.worth)}</b></li>`).join('')}</ol>${room.host === me ? '<button class="btn big" data-again>Noch eine Partie</button>' : '<p>Der Gastgeber kann eine neue Partie öffnen.</p>'}`;
  } else if (g.phase === 'auction') {
    box.hidden = true;
    const a = g.auction, t = TILES[a.tile], end = performance.now() + a.left;
    const can = p && !p.broke && a.bidder !== me && !a.passed.includes(me);
    h = `<h2>Auktion: ${esc(t.name)}</h2><p>${a.bidder ? `<b>${esc(byId(a.bidder).name)}</b> bietet <b>${fr(a.bid)}</b>` : `Noch kein Gebot. Listenpreis ${fr(t.price)}.`}</p><div class="bar"><i></i></div>
      ${can ? `<div class="row">${[10, 50, 100].map((n) => `<button class="btn" data-bid="${a.bid + n}" ${p.money < a.bid + n ? 'disabled' : ''}>${fr(a.bid + n)}</button>`).join('')}${btn('fold', 'Aussteigen', 'ghost')}</div>` : `<p class="muted">${a.bidder === me ? 'Du führst. Cool bleiben.' : 'Du schaust zu.'}</p>`}`;
    const tick = () => { const i = $('.bar i'); if (i) i.style.width = `${Math.max(0, Math.min(100, (end - performance.now()) / 90))}%`; };
    auctionTimer = setInterval(tick, 100);
    setTimeout(tick);
  } else if (!mine) {
    const doing = { roll: 'ist dran', buy: 'überlegt zu kaufen', metro: 'studiert den Métroplan', debt: 'kratzt Kleingeld zusammen', end: 'plant den nächsten Coup' }[g.phase];
    h = `<p class="who">${avatar(cur.char)}<span><b>${esc(cur.name)}</b> ${doing}</span></p>`;
  } else if (g.phase === 'roll') {
    h = p.stuck ? `<h2>Du steckst im Kreisel</h2><p>Ein Pasch befreit dich. Oder du zahlst ein Taxi.</p><div class="row">${btn('roll', 'Auf Pasch würfeln', 'big')}${btn('taxi', `Taxi für ${fr(60)}`, 'ghost', p.money < 60)}</div>`
      : `<h2>${g.turn.dice ? 'Noch ein Wurf!' : 'Du bist dran!'}</h2>${btn('roll', 'Würfeln', 'big')}`;
  } else if (g.phase === 'buy') {
    const t = TILES[g.turn.buy];
    h = `<h2>${esc(t.name)}</h2><p>${esc(t.quip)}</p><div class="row">${btn('buy', `Kaufen für ${fr(t.price)}`, 'big', p.money < t.price)}${btn('pass', room.settings.auctions ? 'Versteigern' : 'Weitergehen', 'ghost')}</div>`;
  } else if (g.phase === 'metro') {
    h = `<h2>Umsteigen?</h2><p>Du darfst einmal zu einer anderen Station fahren. Gehört sie jemandem, zahlst du dort.</p><div class="row">${METROS.filter((m) => m !== p.pos).map((m) => `<button class="btn metro-btn" data-hop="${m}">${TILES[m].name}</button>`).join('')}${btn('hop', 'Aussteigen', 'ghost')}</div>`;
  } else if (g.phase === 'debt') {
    const d = g.turn.debt;
    h = `<h2>Dir fehlen ${fr(d.amount - p.money)}</h2><p>${esc(d.why)}: ${fr(d.amount)}. Klick auf deine Felder, um Lokale zu schließen oder zu verpfänden, oder handle mit den anderen.</p>${btn('bankrupt', 'Pleite anmelden', 'danger')}`;
  } else if (g.phase === 'end') {
    const n = g.tiles.filter((t) => t.can?.build && p.money >= t.can.build).length;
    h = `<p>${n ? `Du kannst noch ausbauen: ${n === 1 ? 'ein Feld leuchtet' : `${n} Felder leuchten`}.` : 'Alles erledigt?'}</p>${btn('end', 'Zug beenden', 'big')}`;
  }
  el.innerHTML = h;
  TILES.forEach((t) => $(`[data-tile="${t.id}"]`).classList.toggle('buildable', mine && ['end', 'roll'].includes(g.phase) && !!g.tiles[t.id].can?.build && p.money >= g.tiles[t.id].can.build));
}

function setTab(t) { tab = t; if (t === 'chat') unread = 0; renderChat(); }
function renderChat() {
  if (screen !== 'game') return;
  const el = $('.feed');
  $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
  $('[data-tab="chat"]').textContent = unread ? `Chat (${unread})` : 'Chat';
  el.innerHTML = tab === 'log'
    ? game.log.map((l) => `<p style="--pc:${l.pid ? CHARACTERS[byId(l.pid)?.char]?.color : '#8d9bb5'}">${esc(l.text)}</p>`).join('')
    : chat.length ? chat.map((m) => `<p class="msg" style="--pc:${CHARACTERS[m.char]?.color}"><b>${esc(m.name)}</b> ${esc(m.text)}</p>`).join('') : '<p class="muted">Noch ist es still wie im Museum.</p>';
  el.scrollTop = el.scrollHeight;
}

// ---------- Dialoge ----------
let lastFocus;
function openDialog(html, cls = '') {
  if (!dialogRoot.innerHTML) lastFocus = document.activeElement;
  dialogRoot.innerHTML = `<div class="veil"><div class="dialog ${cls}" role="dialog" aria-modal="true" tabindex="-1"><button class="x" data-close aria-label="Schließen">×</button>${html}</div></div>`;
  $('.dialog').focus({ preventScroll: true });
}
function closeDialog() { dialogRoot.innerHTML = ''; delete dialogRoot.dataset.tile; delete dialogRoot.dataset.offer; lastFocus?.focus?.({ preventScroll: true }); lastFocus = null; }

function openTile(i) {
  const t = TILES[i], s = game.tiles[i], o = s.owner && byId(s.owner), p = byId(me);
  const mine = s.owner === me && p && !p.broke, turn = game.cur === me, free = turn && ['roll', 'end'].includes(game.phase);
  const raise = turn && ['roll', 'end', 'debt', 'buy'].includes(game.phase);
  let body = '';
  if (t.type === 'prop') body = `<table>${LEVELS.map((l, n) => `<tr class="${o && n === s.level ? 'now' : ''}"><td>${l.icon} ${l.name}</td><td>${fr(t.base * LEVEL_FACTOR[n])}</td></tr>`).join('')}</table><p class="muted">Leerstand im kompletten Viertel bringt doppelt. Ausbau kostet ${fr(t.upgrade)} je Stufe. ${room.settings.classic ? 'Dafür brauchst du das ganze Viertel und baust gleichmäßig aus.' : 'Bis zum Café brauchst du zwei Felder im Viertel, darüber alle drei.'}</p>`;
  if (t.type === 'metro') body = `<table>${[1, 2, 3, 4].map((n) => `<tr><td>${n} ${n === 1 ? 'Station' : 'Stationen'}</td><td>${fr(METRO_FARE[n])}</td></tr>`).join('')}</table>${room.settings.classic ? '' : '<p class="muted">Wer hier landet, darf einmal zu einer anderen Station fahren.</p>'}`;
  if (t.type === 'trap') body = room.settings.classic ? '<p>Wer hier landet, zahlt das <b>Achtfache</b> seines Würfelwurfs.</p>' : `<p>In der Schlange stehen gerade <b>${fr(s.queue)}</b>. Jeder, der vorbeiläuft, macht sie 15 ₣ länger. Wer hier landet, zahlt alles auf einmal.</p>`;
  const b = (a, label, dis, cls = '') => `<button class="btn ${cls}" data-act="${a}" data-on="${i}" ${dis ? 'disabled' : ''}>${label}</button>`;
  let acts = '';
  if (mine) {
    if (s.can.build) acts += b('build', `${LEVELS[s.level + 1].name} eröffnen, ${fr(s.can.build)}`, !free || p.money < s.can.build);
    if (s.can.sell) acts += b('sell', `Schließen, +${fr(Math.floor(t.upgrade / 2))}`, !raise, 'ghost');
    else if (s.can.pawn) acts += b('pawn', `Verpfänden, +${fr(Math.floor(t.price / 2))}`, !raise, 'ghost');
    if (s.pawned) acts += b('redeem', `Auslösen, ${fr(s.can.redeem)}`, !free || p.money < s.can.redeem);
    if (game.pigeon === i) acts += b('clean', `Taube verscheuchen, ${fr(30)}`, p.money < 30 || ['auction', 'debt', 'over'].includes(game.phase));
  }
  openDialog(`<div class="deed" style="--g:${t.group ? GROUPS[t.group].color : '#1c2a5e'}"><header><small>${t.group ? GROUPS[t.group].name : t.price ? 'Besonderer Ort' : 'Feld'}</small><h2>${esc(t.name)}</h2></header>
    <p>${esc(t.quip)}</p>${t.price ? `<p class="facts"><span>Preis <b>${fr(t.price)}</b></span><span>${o ? `${avatar(o.char)} <b>${esc(o.name)}</b>` : 'Noch zu haben'}</span></p>` : ''}${body}<div class="row">${acts}</div></div>`);
  dialogRoot.dataset.tile = i;
}

function pickSteps() { openDialog(`<h2>🛴 Wie weit fährst du?</h2><div class="row">${[1, 2, 3, 4, 5, 6].map((n) => { const t = TILES[(byId(me).pos + n) % 32]; return `<button class="btn ghost step" data-use="scooter" data-steps="${n}"><b>${n}</b> ${esc(t.name)}</button>`; }).join('')}</div>`); }
function pickPlayer() { openDialog(`<h2>🧀 Wer soll müffeln?</h2><div class="row">${game.players.filter((p) => p.id !== me && !p.broke).map((p) => `<button class="btn ghost" data-use="stink" data-to="${p.id}">${avatar(p.char)} ${esc(p.name)}</button>`).join('')}</div>`); }
function pickTile() {
  const list = TILES.filter((t) => { const o = game.tiles[t.id].owner; return o && o !== me && game.pigeon !== t.id; });
  openDialog(`<h2>🍞 Wohin mit Jacqueline?</h2>${list.length ? `<div class="row">${list.map((t) => `<button class="btn ghost" data-use="crumbs" data-tileid="${t.id}">${avatar(byId(game.tiles[t.id].owner).char)} ${esc(t.name)}</button>`).join('')}</div>` : '<p>Noch hat niemand etwas, das sich vollkleckern ließe.</p>'}`);
}

function openTrade(to) {
  const a = byId(me), b = byId(to);
  const list = (p, k) => {
    const own = TILES.filter((t) => game.tiles[t.id].owner === p.id);
    return `<div class="col"><h3>${k === 'give' ? 'Du gibst' : `${esc(p.name)} gibt`}</h3><label>Geld <input type="number" inputmode="numeric" min="0" max="${p.money}" step="10" value="0" name="${k}Money"></label>
      ${own.length ? own.map((t) => `<label class="pick ${game.tiles[t.id].tradable ? '' : 'no'}" style="--g:${t.group ? GROUPS[t.group].color : '#1c2a5e'}"><input type="checkbox" name="${k}" value="${t.id}" ${game.tiles[t.id].tradable ? '' : 'disabled'}><span>${esc(t.name)}</span><small>${game.tiles[t.id].tradable ? fr(t.price) : 'bebaut'}</small></label>`).join('') : '<p class="muted">Noch kein Besitz.</p>'}</div>`;
  };
  openDialog(`<h2>Handel mit ${esc(b.name)}</h2><form id="trade"><div class="cols">${list(a, 'give')}${list(b, 'get')}</div><button class="btn big">Angebot machen</button></form>`, 'wide');
  $('#trade').onsubmit = (e) => {
    e.preventDefault();
    const f = new FormData(e.target), s = (k) => ({ money: Math.max(0, Math.floor(Number(f.get(`${k}Money`)) || 0)), tiles: f.getAll(k).map(Number) });
    act('offer', { to, give: s('give'), get: s('get') });
    closeDialog();
  };
}
function renderOffers() {
  const inc = game.trades.find((t) => t.to === me);
  const openId = dialogRoot.dataset.offer;
  if (openId && Number(openId) !== inc?.id) closeDialog();
  if (!inc || dialogRoot.innerHTML || game.phase === 'auction') return;
  const from = byId(inc.from);
  const side = (s) => `<ul>${s.money ? `<li><b>${fr(s.money)}</b></li>` : ''}${s.tiles.map((i) => `<li style="--g:${TILES[i].group ? GROUPS[TILES[i].group].color : '#1c2a5e'}" class="chip">${esc(TILES[i].name)}</li>`).join('')}${!s.money && !s.tiles.length ? '<li>nichts</li>' : ''}</ul>`;
  openDialog(`<h2>${esc(from.name)} will handeln</h2><div class="cols"><div class="col"><h3>Du bekommst</h3>${side(inc.give)}</div><div class="col"><h3>Du gibst</h3>${side(inc.get)}</div></div><div class="row"><button class="btn big" data-trade-yes="${inc.id}">Einverstanden</button><button class="btn ghost" data-trade-no="${inc.id}">Non!</button></div>`);
  dialogRoot.dataset.offer = inc.id;
}
const showRules = () => openDialog(room.settings.classic ? `<h2>So gehst du nicht pleite</h2><ul class="rules">
  <li><b>Ziel:</b> Nach der letzten Runde gewinnt das größte Vermögen. Oder du bist vorher als Einziger nicht pleite.</li>
  <li><b>Kaufen:</b> Landest du auf einem freien Feld, kannst du es kaufen. Sonst wird es je nach Einstellung versteigert.</li>
  <li><b>Miete:</b> Wer bei anderen landet, zahlt. Im kompletten Viertel gilt ohne Ausbau die doppelte Miete.</li>
  <li><b>Ausbauen:</b> Erst mit allen drei Feldern eines Viertels, und immer gleichmäßig: Bäckerstand, Café, Bistro, Sternelokal.</li>
  <li><b>Métro:</b> Je mehr Stationen dir gehören, desto teurer die Fahrt. <b>Eiffelturm und Louvre</b> kosten das Achtfache des Wurfs.</li>
  <li><b>Pasch:</b> Du würfelst noch einmal. Beim dritten Pasch landest du im Kreisel.</li>
  <li><b>Kreisel:</b> Raus geht es mit Pasch, Taxi oder nach zwei Fehlversuchen.</li>
  <li><b>Gare du Nord:</b> Jede Durchfahrt bringt 200 ₣.</li>
  <li><b>Klamm?</b> Verpfände Felder, schließ Lokale oder handle mit den anderen.</li></ul>` : `<h2>So gehst du nicht pleite</h2><ul class="rules">
  <li><b>Ziel:</b> Nach der letzten Runde gewinnt das größte Vermögen. Oder du bist vorher als Einziger nicht pleite.</li>
  <li><b>Ausbauen:</b> Mit zwei Feldern eines Viertels eröffnest du Bäckerstand und Café, mit allen dreien Bistro und Sternelokal.</li>
  <li><b>Métro:</b> Auf einer Station darfst du einmal umsteigen.</li>
  <li><b>Eiffelturm und Louvre:</b> Die Schlange wächst mit jedem, der vorbeiläuft. Wer dort landet, zahlt sie komplett.</li>
  <li><b>Taube Jacqueline:</b> Wo sie sitzt, gibt es keine Miete. Der Besitzer kann sie für 30 ₣ verscheuchen.</li>
  <li><b>Kreisel:</b> Mit Pasch oder Taxi kommst du raus. Nach zwei Fehlversuchen geht es von allein weiter.</li>
  <li><b>Alle drei Runden</b> passiert etwas in der Stadt: Streik, Fashion Week oder Schlimmeres.</li>
  <li><b>Gegenstände</b> vom Flohmarkt benutzt du vor dem Würfeln oder am Ende deines Zuges.</li></ul>`);

// ---------- Effekte ----------
function toast(text, icon = '') {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = `${icon} ${text}`.trim();
  $('#toasts').append(el);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => el.remove(), 4200);
}
async function showCard(e, who, ms, cls = '') {
  $('.lifecard')?.remove();
  const el = document.createElement('div');
  el.className = `lifecard ${cls}`;
  el.innerHTML = `<div class="who">${who}</div><span class="big-ico">${e.icon}</span><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>`;
  document.body.append(el);
  let skip; const clicked = new Promise((r) => { skip = r; });
  el.onclick = skip;
  await Promise.race([wait(ms), clicked]);
  el.remove();
}
function floatMoney({ p, amt }) {
  const pl = byId(p);
  const li = $(`[data-player="${p}"]`);
  if (li) { $('strong', li).textContent = fr(pl.money); }
  const t = pos[shown[p]], el = document.createElement('div');
  el.className = `float ${amt > 0 ? 'plus' : 'minus'}`;
  el.textContent = `${amt > 0 ? '+' : '−'}${Math.abs(amt)} ₣`;
  el.style.left = `${t.lx}px`; el.style.top = `${t.ly - 20}px`;
  $('.stage').append(el);
  setTimeout(() => el.remove(), 1600);
}
function bubble(id, text) {
  if (screen !== 'game' || shown[id] === undefined || byId(id)?.broke) return;
  const t = pos[shown[id]], el = document.createElement('div');
  el.className = 'bubble'; el.textContent = text;
  el.style.left = `${Math.max(90, Math.min(STAGE.w - 90, t.lx))}px`; el.style.top = `${Math.max(60, t.ly - 26)}px`;
  $('.stage').append(el);
  setTimeout(() => el.remove(), 2600);
}
const flash = (i) => { const el = $(`[data-tile="${i}"]`); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
function confetti() {
  if (calm) return;
  const c = document.createElement('div');
  c.className = 'confetti';
  c.innerHTML = Array.from({ length: 50 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 1.5}s;font-size:${18 + Math.random() * 22}px">${['🥖', '🥐', '🧀', '🍷'][Math.floor(Math.random() * 4)]}</i>`).join('');
  document.body.append(c);
  setTimeout(() => c.remove(), 6000);
}

// ---------- Klicks ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (e.target.classList.contains('veil') || b?.hasAttribute('data-close')) return closeDialog();
  if (!b || b.disabled) return;
  const d = b.dataset;
  if (d.act) { act(d.act, d.on ? { tile: Number(d.on) } : {}); return; }
  if (d.bid) return act('bid', { amount: Number(d.bid) });
  if (d.hop) return act('hop', { to: Number(d.hop) });
  if (d.tile) return openTile(Number(d.tile));
  if (d.item) {
    const k = ITEMS[d.item].needs;
    return k === 'steps' ? pickSteps() : k === 'player' ? pickPlayer() : k === 'tile' ? pickTile() : act('item', { item: d.item });
  }
  if (d.use) {
    closeDialog();
    return act('item', { item: d.use, ...(d.steps && { steps: Number(d.steps) }), ...(d.to && { player: d.to }), ...(d.tileid && { tile: Number(d.tileid) }) });
  }
  if (d.trade) return openTrade(d.trade);
  if (d.tradeYes) return act('accept', { id: Number(d.tradeYes) });
  if (d.tradeNo) return act('decline', { id: Number(d.tradeNo) });
  if (d.tab) return setTab(d.tab);
  if (d.emote) return send({ t: 'emote', n: Number(d.emote) });
  if ('mute' in d) { b.textContent = toggleMute() ? 'Ton an' : 'Ton aus'; return; }
  if ('rules' in d) return showRules();
  if ('again' in d) return send({ t: 'again' });
  if ('quit' in d) {
    if (game.phase === 'over' || byId(me)?.broke) return leave();
    return openDialog('<h2>Wirklich aufgeben?</h2><p>Deine Häuser fallen an die Stadt, und die anderen spielen ohne dich weiter.</p><div class="row"><button class="btn danger" data-really>Ja, au revoir</button><button class="btn ghost" data-close>Weiterspielen</button></div>');
  }
  if ('really' in d || 'leave' in d) return leave();
  if (screen !== 'lobby') return;
  if (d.char) { pickChar(d.char); send({ t: 'char', char: d.char }); }
  if ('bot' in d) send({ t: 'bot' });
  if (d.kick) send({ t: 'kick', id: d.kick });
  if ('copy' in d) copyLink();
  if (d.set) send({ t: 'settings', settings: { [d.set]: JSON.parse(d.v) } });
  if ('start' in d) send({ t: 'start' });
});
function leave() { send({ t: 'leave' }); if (room) localStorage.removeItem(tokenKey(room.code)); goHome(); }
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && dialogRoot.innerHTML) closeDialog();
  if (e.key === 'Tab' && dialogRoot.innerHTML) {
    const f = $$('button:not(:disabled), input:not(:disabled)', dialogRoot);
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement.matches('.dialog'))) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});
addEventListener('resize', () => fit());
// Hält die Verbindung und einen schlafenden Gratis-Server wach, solange jemand im Raum ist.
setInterval(() => { if (me) send({ t: 'ping' }); }, 4 * 60_000);

renderHome();
const start = codeFromUrl();
if (start && localStorage.getItem(tokenKey(start))) rejoin(start);
