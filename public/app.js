import {
  TILES, GROUPS, CHARACTERS, ITEMS, LEVELS, LEVEL_FACTOR, METROS, METRO_FARE, WORLD_EVENTS, STAGE, tallStage, layout, groupTiles,
} from './shared/board.js';
import { suggest, fairMoney } from './shared/trade.js';
import { project, figure, avatar, icon, building, cityMap } from './art.js';
import { sfx, isMuted, toggleMute } from './sound.js';
import { p2p, openSocket, hosting, guestCount, closeHosted, update } from './net.js';

const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const fr = (n) => `${Number(n).toLocaleString('de-DE')}\u202f€`;
const wait = (ms) => new Promise((r) => setTimeout(r, document.hidden ? 0 : ms));
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const EMOTES = ['Starker Zug', 'Oh là là', 'Autsch', 'Deal?', 'Beeil dich', 'Merci'];

// ---------- Tag und Nacht: jeder wählt für sich, die Farben stehen im Stylesheet ----------
const SUN = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="5" fill="currentColor"/><path d="M12 1.500v3m0 15v3M1.500 12h3m15 0h3M4.600 4.600l2.100 2.100m10.600 10.600 2.100 2.100m0-14.800-2.100 2.100M6.700 17.300l-2.100 2.100" stroke="currentColor" stroke-width="2.200" stroke-linecap="round"/></svg>';
const MOON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20.500 14.500A9 9 0 0 1 9.500 3.500a9 9 0 1 0 11 11z" fill="currentColor"/></svg>';
const isDay = () => document.documentElement.dataset.sky === 'day';
function paintSky() {
  $('meta[name=theme-color]').content = isDay() ? '#cfe3f4' : '#0a1122';
  $$('[data-sky-switch]').forEach((b) => { b.innerHTML = `${isDay() ? MOON : SUN}<span>${isDay() ? 'Nacht' : 'Tag'}</span>`; b.setAttribute('aria-label', isDay() ? 'Zur Nachtansicht wechseln' : 'Zur Tagansicht wechseln'); });
}
function switchSky() {
  if (isDay()) delete document.documentElement.dataset.sky; else document.documentElement.dataset.sky = 'day';
  localStorage.setItem('pip-sky', isDay() ? 'day' : 'night');
  paintSky();
}

const app = $('#app'), dialogRoot = $('#dialog-root');
let geo = STAGE, pos = layout(), tall = false;
let ws, me = null, room = null, game = null, chat = [], screen = '', unread = 0;
let tab = 'own', queue = [], playing = false, retry = 0, left = false;
const saved = localStorage.getItem('pip-char');
let myChar = (Object.hasOwn(CHARACTERS, saved || '') && saved) || Object.keys(CHARACTERS)[Math.floor(Math.random() * Object.keys(CHARACTERS).length)];
const shown = {};          // Figurenposition, wie sie gerade auf dem Brett steht
const codeFromUrl = () => (location.hash.match(/^#([a-z0-9]{5})$/i) || location.pathname.match(/\/r\/([a-z0-9]{5})$/i) || [])[1]?.toLowerCase();
const pageUrl = (code) => `${location.pathname.replace(/r\/[a-z0-9]{5}$/i, '')}${code ? `#${code}` : ''}`;
const tokenKey = (c) => `pip-token-${c}`;

// ---------- Verbindung ----------
function connect(first) {
  if (p2p && ws && !me) { const old = ws; ws = null; old.close(); }   // jeder Raum ist eine eigene Verbindung
  if (ws && ws.readyState <= 1) { if (ws.readyState === 1) ws.send(JSON.stringify(first)); return; }
  ws = openSocket(first);
  const sock = ws;
  sock.onopen = () => { retry = 0; $('#offline')?.remove(); sock.send(JSON.stringify(first)); };
  sock.onmessage = (e) => receive(JSON.parse(e.data));
  sock.onclose = () => {
    if (sock !== ws || left) return;
    if (!me) { if (screen === 'home') toast('Keine Verbindung zum Server.'); return; }
    if (!$('#offline')) document.body.insertAdjacentHTML('beforeend', '<div id="offline" role="alert">Verbindung unterbrochen. Wird wiederhergestellt …</div>');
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
    if (codeFromUrl() !== m.code) history.replaceState(null, '', pageUrl(m.code));
  } else if (m.t === 'state') { queue.push(m); play(); }
  else if (m.t === 'chat') {
    chat.push(m.msg);
    if ((tab !== 'chat' || (tall && !$('.sheet-open'))) && m.msg.id !== me) unread++;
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
  history.replaceState(null, '', pageUrl(code));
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
      for (const i of e.path) { shown[e.p] = i; placeTokens(); sfx.step(); await wait(calm ? 30 : 165); }
      await wait(150); break;
    case 'jump': shown[e.p] = e.to; placeTokens(); await wait(500); break;
    case 'jail': sfx.siren(); await showCard({ title: 'Verhaftet', text: `${p.name} sitzt jetzt in La Santé.` }, avatar(p.char) + `<b>${esc(p.name)}</b>`, 1900, 'arrest'); break;
    case 'money': floatMoney(e); if (mine) (e.amt > 0 ? sfx.coin : sfx.pay)(); await wait(120); break;
    case 'card': sfx.card(); await showCard(e, `${avatar(p.char)}<b>${esc(p.name)}</b><span class="from">${esc(e.from)}</span>`, 4200, `event ev-${e.deck}`); break;
    case 'world': sfx.world(); await showCard(e, '<b>Eilmeldung</b>', 2500, 'news'); break;
    case 'note': toast(e.text); await wait(700); break;
    case 'item': if (mine) { sfx.buy(); toast(`In deiner Tasche: ${ITEMS[e.item].name}. ${ITEMS[e.item].text}`); } break;
    case 'use': toast(`${p.name}: ${ITEMS[e.item].name}`); break;
    case 'buy': {
      sfx.buy();
      $(`[data-tile="${e.tile}"].tile`).style.setProperty('--pc', CHARACTERS[p.char].color);
      flash(e.tile);
      const note = toast('');
      note.classList.add('bought'); note.style.setProperty('--pc', CHARACTERS[p.char].color);
      note.innerHTML = `${avatar(p.char)}<span><b>${esc(p.id === me ? 'Du' : p.name)}</b> ${p.id === me ? 'kaufst' : 'kauft'} <b>${esc(TILES[e.tile].name)}</b></span>`;
      await wait(700);
      break;
    }
    case 'build': sfx.buy(); flash(e.tile); break;
    case 'pigeon': game.pigeon = e.to; sfx.coo(); placePigeon(); await wait(500); break;
    case 'bid': sfx.bid(); break;
    case 'offer': if (e.to === me) { sfx.turn(); if (dialogRoot.innerHTML) toast(`${p.name} hat ein Angebot für dich.`); } break;
    case 'deal': sfx.coin(); break;
    case 'broke': sfx.sad(); await showCard({ title: `${p.name} ist pleite`, text: 'Der Besitz wird neu verteilt.' }, avatar(p.char), 2300, 'news'); break;
    case 'turn': if (mine) { sfx.turn(); document.title = 'Du bist dran! Pleite in Paris'; } else document.title = 'Pleite in Paris'; break;
    case 'win': document.title = 'Pleite in Paris'; sfx.win(); confetti(); break;
  }
}

// ---------- Startseite ----------
function renderHome() {
  screen = 'home';
  document.title = 'Pleite in Paris';
  const code = codeFromUrl() || '';
  app.innerHTML = `<main class="home">${cityMap()}
    <div class="home-in">
      <button type="button" class="btn ghost small sky" data-sky-switch></button>
      <h1 class="logo">Pleite in Paris</h1>
      <p class="lead">Kauf den Eiffelturm, das Stadion und die Champs-Élysées. Handle klug und bleib als Letzter flüssig.</p>
      <form class="panel join">
        <label for="name">Dein Name</label>
        <input id="name" maxlength="16" autocomplete="nickname" required value="${esc(localStorage.getItem('pip-name') || '')}" placeholder="z. B. Amélie">
        <fieldset><legend>Deine Figur: <span class="char-name">${CHARACTERS[myChar].name}</span></legend><div class="chars">${charButtons()}</div></fieldset>
        ${code ? `<button class="btn big">Raum ${esc(code.toUpperCase())} beitreten</button><button type="button" class="btn ghost" data-new>Lieber eigenen Raum öffnen</button>`
    : `<button class="btn big">Neuen Raum öffnen</button>
        <div class="or"><input id="code" maxlength="5" placeholder="Raumcode" aria-label="Raumcode" autocapitalize="none" autocomplete="off"><button type="button" class="btn ghost" data-join>Beitreten</button></div>`}
      </form>
    </div></main>`;
  paintSky();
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
  app.innerHTML = `<main class="home lobby">${cityMap()}
    <div class="home-in wide">
      <header class="lobby-head"><h1 class="logo small">Pleite in Paris</h1><span class="row"><button type="button" class="btn ghost" data-sky-switch></button><button class="btn ghost light" data-leave>Raum verlassen</button></span></header>
      <div class="lobby-grid">
        <section class="panel">
          <h2>Wer spielt mit?</h2>
          <ul class="seats">${room.seats.map((p) => `<li class="${p.online ? '' : 'off'}">${avatar(p.char)}<span><b>${esc(p.name)}</b><small>${p.bot ? 'Computergegner' : p.id === room.host ? 'Gastgeber' : p.online ? 'bereit' : 'offline'}</small></span>${host && p.id !== me ? `<button class="x" data-kick="${p.id}" aria-label="${esc(p.name)} entfernen">×</button>` : ''}</li>`).join('')}</ul>
          ${host && room.seats.length < 8 ? '<button class="btn ghost" data-bot>Computergegner dazu</button>' : ''}
          <h3>Deine Figur: <span class="char-name">${CHARACTERS[mine?.char]?.name || ''}</span></h3><div class="chars">${charButtons(mine?.char, room.seats.filter((x) => x.id !== me).map((x) => x.char))}</div>
        </section>
        <section class="panel">
          <h2>Freunde einladen</h2>
          <div class="invite"><output>${esc(room.code.toUpperCase())}</output><button class="btn ghost" data-copy>Link kopieren</button></div>${hosting() ? '<p class="muted">Das Spiel läuft auf deinem Gerät. Lass diese Seite offen, bis ihr fertig seid.</p>' : ''}
          <h3>Spielart</h3><div class="seg">${opt('classic', true, 'Klassisch')}${opt('classic', false, 'Pariser Chaos')}</div><p class="muted hint">${s.classic ? 'Kaufen, ganze Gruppen sammeln, gleichmäßig ausbauen.' : 'Mit Stadtereignissen, Gegenständen und Métro-Umstieg.'}</p>
          <h3>Startgeld</h3><div class="seg">${[1000, 1500, 2000, 3000].map((v) => opt('money', v, fr(v))).join('')}</div>
          <h3>Spieldauer</h3><div class="seg">${[[15, '15 Runden'], [25, '25 Runden'], [40, '40 Runden'], [0, 'Bis zur Pleite']].map(([v, l]) => opt('rounds', v, l)).join('')}</div>
          <h3>Nicht gekaufte Orte</h3><div class="seg">${opt('auctions', true, 'versteigern')}${opt('auctions', false, 'bleiben frei')}</div>
          ${host ? `<button class="btn big" data-start ${room.seats.length < 2 ? 'disabled' : ''}>${room.seats.length < 2 ? 'Es fehlt noch jemand' : 'Spiel starten'}</button>` : '<p class="waiting">Der Gastgeber startet das Spiel.</p>'}
        </section>
      </div>
    </div></main>`;
  paintSky();
}
async function copyLink() {
  const url = `${location.origin}${pageUrl(room.code)}`;
  try { await navigator.clipboard.writeText(url); toast('Link kopiert.'); }
  catch { prompt('Link zum Kopieren:', url); }
}

// ---------- Spielfeld ----------
function tileHtml(t) {
  const style = t.group ? `--g:${GROUPS[t.group].color}` : '', short = t.short || t.name;
  return `<button class="${t.deck ? `ev-${t.deck} ` : ''}tile ${t.type}" data-tile="${t.id}" style="${style}" aria-label="${esc(t.name)}">${icon(t.icon)}<span class="lot"></span><span class="nm">${t.type === 'start' ? '<b class="st">START</b>' : ''}<i>${esc(short)}</i></span><span class="pr"></span><span class="own"></span></button>`;
}

function buildGame() {
  screen = 'game';
  tab = 'own'; unread = 0;
  app.innerHTML = `<main class="game">
    <section class="board-wrap" aria-label="Spielbrett">
      <div class="stage-box"><div class="stage">
        <div class="view">${cityMap({ marks: true })}</div>
        ${TILES.map(tileHtml).join('')}
        <div class="pigeon" hidden title="Tauben: keine Miete">${icon('birds')}</div>
        ${game.players.map((p) => `<div class="token" data-token="${p.id}" style="--pc:${CHARACTERS[p.char].color}">${figure(p.char)}</div>`).join('')}
      </div></div>
      <div class="banner"></div>
    </section>
    <section class="actions" aria-live="polite"><div class="dice" hidden><i class="die"></i><i class="die"></i></div><div class="act-body"></div></section>
    <aside class="side">
      <header class="side-head"><span class="round"></span><span class="tools"><button data-rules>Regeln</button><button data-sky-switch></button><button data-mute></button><button data-quit>Aufgeben</button></span></header>
      <ul class="players"></ul>
      <button class="btn trade-btn" data-trade-open>Handeln</button>
      <div class="sheet"><section class="bag"></section>
      <section class="talk"><div class="tabs" role="tablist"><button role="tab" data-tab="own">Besitz</button><button role="tab" data-tab="log">Verlauf</button><button role="tab" data-tab="chat">Chat</button></div>
        <div class="feed"></div>
        <div class="emotes">${EMOTES.map((e, i) => `<button data-emote="${i}">${e}</button>`).join('')}</div>
        <form class="chatform"><input maxlength="200" placeholder="Nachricht" aria-label="Nachricht" autocomplete="off"><button class="btn small">Senden</button></form></section></div>
      <nav class="dock" aria-label="Spielmenü"><button data-sheet="own">Besitz</button><button data-sheet="log">Verlauf</button><button class="go" data-trade-open>Handeln</button><button data-sheet="chat">Chat</button><button data-rules>Regeln</button></nav>
    </aside></main>`;
  paintSky();
  for (const p of game.players) shown[p.id] = p.pos;
  $('.chatform').onsubmit = (e) => { e.preventDefault(); const i = $('.chatform input'); if (i.value.trim()) { send({ t: 'chat', text: i.value }); i.value = ''; setTab('chat'); } };
  new ResizeObserver(fit).observe($('.board-wrap'));
  fit();
}
/** Am Handy und hochkant gehaltenen Tablet: eigenes Raster, das ohne Scrollen passt. */
function fit() {
  const w = $('.board-wrap'), b = $('.stage-box'), s = $('.stage');
  if (!w) return;
  tall = innerWidth < 900 && innerHeight > innerWidth * 1.05;
  $('.game').classList.toggle('tall', tall);
  const W = w.clientWidth, H = w.clientHeight;
  if (!W || !H) return;
  geo = tall ? tallStage(W, H) : STAGE;
  pos = layout(geo);
  const k = tall ? 1 : Math.min(W / geo.w, H / geo.h);
  const fs = tall ? Math.max(8.6, Math.min(15, geo.cw * 0.155, geo.eh * 0.24)) : 14;
  s.style.cssText = `width:${geo.w}px;height:${geo.h}px;transform:scale(${k});--fs:${fs}px`;
  b.style.width = `${geo.w * k}px`;
  b.style.height = `${geo.h * k}px`;
  $('.view').style.inset = `${geo.ch + 2}px ${geo.cw + 2}px`;
  for (const t of TILES) {
    const e = $(`[data-tile="${t.id}"].tile`), q = pos[t.id];
    e.style.left = `${q.x - q.tw / 2}px`; e.style.top = `${q.y - q.th / 2}px`;
    e.style.setProperty('--tw', `${q.tw}px`); e.style.setProperty('--th', `${q.th}px`);
    e.classList.toggle('corner', q.corner);
    for (let n = 0; n < 4; n++) e.classList.toggle(`s${n}`, q.side === n);
    e.classList.toggle('slim', tall && !q.corner && q.side % 2 === 0);
    e.classList.toggle('flat', tall && !q.corner && q.side % 2 === 1 && q.th < 50);
  }
  const a = $('.actions'), r = w.getBoundingClientRect();
  $('.game').style.setProperty('--hx', `${geo.cw + 12}px`);
  $('.game').style.setProperty('--hb', `${geo.ch + 30}px`);
  a.style.left = `${r.left + W / 2}px`;
  a.style.top = `${r.top + (tall ? H - geo.ch - 32 : H * (innerHeight < 520 ? 0.5 : 0.7))}px`;
  a.style.width = tall ? `${W - 2 * geo.cw - 2 * 30}px` : '';
  $('.game').style.setProperty('--ht', `${r.top + geo.ch + 28}px`);
  if (game) { placeTokens(); placePigeon(); }
}

/** Beschriftet auf dem Stadtplan den Ort unter dem Zeiger, sonst den des aktuellen Spielers. */
function labelPlace(id) {
  const el = $('.place');
  if (!el) return;
  const t = TILES[id ?? shown[game.cur]], at = t?.geo && project(t.geo);
  el.textContent = at ? t.name : '';
  $$('.mark').forEach((m) => m.classList.toggle('hover', !!at && m.dataset.mark === String(t.id)));
  if (at) { const half = el.getComputedTextLength() / 2 + 14; el.setAttribute('x', Math.max(half, Math.min(930 - half, at[0]))); el.setAttribute('y', at[1] + (game.tiles[t.id]?.level ? 38 : 34)); }
}
function placeTokens() {
  labelPlace();
  const by = {};
  for (const p of game.players) {
    const el = $(`[data-token="${p.id}"]`);
    if (!el) continue;
    el.hidden = p.broke;
    if (!p.broke) (by[shown[p.id]] ??= []).push(el);
  }
  const gap = tall ? 15 : 27;
  for (const [i, els] of Object.entries(by)) {
    const t = pos[i];
    els.forEach((el, k) => {
      const row = Math.floor(k / 3), inRow = Math.min(3, els.length - row * 3), off = ((k % 3) - (inRow - 1) / 2) * gap;
      const flat = t.ny !== 0;
      el.style.transform = `translate(${t.lx - t.nx * row * gap + (flat ? off : 0)}px, ${t.ly - t.ny * row * gap + (flat ? 0 : off)}px) translate(-50%, -50%)`;
    });
  }
}
function placePigeon() {
  const el = $('.pigeon');
  if (!el) return;
  el.hidden = game.pigeon === null;
  if (game.pigeon !== null) el.style.transform = `translate(${pos[game.pigeon].x - 16}px, ${pos[game.pigeon].y - 16}px)`;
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
  for (const t of TILES) {
    const s = game.tiles[t.id], el = $(`[data-tile="${t.id}"]`), o = s.owner && byId(s.owner);
    el.classList.toggle('pawned', s.pawned);
    el.classList.toggle('owned', !!o);
    el.classList.toggle('hot', game.event?.id === 'fashion' && game.event.group === t.group);
    el.style.setProperty('--pc', o ? CHARACTERS[o.char].color : 'transparent');
    $('.own', el).innerHTML = o ? figure(o.char) : '';
    el.title = o ? `${t.name} gehört ${o.id === me ? 'dir' : o.name}` : '';
    el.setAttribute('aria-label', o ? el.title : t.name);
    $('.pr', el).innerHTML = t.type === 'card' ? 'Ereignis' : t.type === 'park' ? (game.pot ? `${game.pot} €` : '') : !t.price ? '' : s.pawned ? 'verpfändet' : !o ? `${t.price} €` : `${t.type === 'trap' && room.settings.classic ? '8 × Wurf' : `${s.rent} €`}`;
    const mark = $(`[data-mark="${t.id}"]`);
    if (mark) { mark.classList.toggle('on', !!o && !s.pawned); mark.style.setProperty('--pc', o ? CHARACTERS[o.char].color : ''); mark.classList.toggle('built', s.level > 0); }
    const lot = $('.lot', el);
    if (lot.dataset.level !== String(s.level)) {
      lot.dataset.level = s.level;
      lot.innerHTML = building(s.level);
      el.classList.toggle('built', s.level > 0);
      if (mark) $('.house', mark).innerHTML = s.level ? `<svg x="-22" y="-49" width="44" height="55" viewBox="0 0 64 80">${building(s.level).replace(/^<svg[^>]*>|<\/svg>$/g, '')}</svg>` : '';
    }
  }
  placeTokens();
  placePigeon();
  $$('.token').forEach((el) => { el.classList.toggle('active', el.dataset.token === game.cur && game.phase !== 'over'); el.classList.toggle('jailed', byId(el.dataset.token).stuck > 0); });
  $('.round').textContent = `Runde ${Math.min(game.round, game.maxRounds || Infinity)}${game.maxRounds ? ` von ${game.maxRounds}` : ''}`;
  $('[data-mute]').textContent = isMuted() ? 'Ton an' : 'Ton aus';
  $('[data-quit]').textContent = game.phase === 'over' || byId(me)?.broke ? 'Verlassen' : 'Aufgeben';
  const ev = game.event && WORLD_EVENTS[game.event.id];
  $('.banner').innerHTML = ev ? `<b>${ev.name}</b> ${game.event.group ? `${ev.text} ${GROUPS[game.event.group].name}` : ev.text}` : '';
  $('.players').innerHTML = game.players.map((p) => {
    const seat = room.seats.find((s) => s.id === p.id);
    const groups = Object.entries(GROUPS).map(([g, v]) => { const n = groupTiles(g).filter((i) => game.tiles[i].owner === p.id).length; return n ? `<i style="--g:${v.color}" title="${v.name}: ${n} von ${groupTiles(g).length}">${'<b></b>'.repeat(n)}</i>` : ''; }).join('');
    const flags = [p.shield && 'eine Miete frei', p.stink && 'nächste Miete doppelt', p.stuck && 'im Gefängnis', p.passes && 'Anwaltskarte'].filter(Boolean).join(', ');
    const status = p.broke ? 'pleite' : !seat || !seat.online ? 'Autopilot' : `Vermögen ${fr(p.worth)}`;
    return `<li class="${p.id === game.cur && game.phase !== 'over' ? 'cur' : ''} ${p.broke ? 'broke' : ''}" data-player="${p.id}" style="--pc:${CHARACTERS[p.char].color}">${avatar(p.char)}
      <div><b>${esc(p.name)}${p.id === me ? ' <em>du</em>' : ''}</b><small>${status}${flags ? `, ${flags}` : ''}</small><span class="pips">${groups}</span></div>
      <strong>${fr(p.money)}</strong></li>`;
  }).join('');
  const tb = $('.trade-btn');
  tb.hidden = !canTradeAtAll();
  tb.disabled = game.phase === 'auction';
  const go = $('.dock .go');
  go.disabled = tb.hidden || tb.disabled;
  if (tall) $('.players .cur')?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  tb.textContent = game.trades.some((t) => t.from === me) ? 'Handeln (Angebot läuft)' : 'Handeln';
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
  el.innerHTML = p.items.length ? `<h2>Gegenstände</h2>${p.items.map((k) => {
    const ok = can && !(k === 'scooter' && (game.phase !== 'roll' || p.stuck)) && !(k === 'espresso' && p.stuck);
    return `<button class="item" data-item="${k}" ${ok ? '' : 'disabled'} title="${ITEMS[k].text}"><span><b>${ITEMS[k].name}</b><small>${ITEMS[k].text}</small></span></button>`;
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
    h = `<div class="winner">${figure(w.char)}</div><h2>${esc(w.name)} gehört Paris</h2><ol class="rank">${rank.map((r) => `<li>${esc(r.name)}<b>${r.broke ? 'pleite' : fr(r.worth)}</b></li>`).join('')}</ol>${room.host === me ? '<button class="btn big" data-again>Noch eine Partie</button>' : '<p>Der Gastgeber kann eine neue Partie öffnen.</p>'}`;
  } else if (g.phase === 'auction') {
    box.hidden = true;
    const a = g.auction, t = TILES[a.tile], end = performance.now() + a.left;
    const can = p && !p.broke && a.bidder !== me && !a.passed.includes(me);
    h = `<h2>Auktion: ${esc(t.name)}</h2><p>${a.bidder ? `<b>${esc(byId(a.bidder).name)}</b> bietet <b>${fr(a.bid)}</b>` : `Noch kein Gebot. Listenpreis ${fr(t.price)}.`}</p><div class="bar"><i></i></div>
      ${can ? `<div class="row">${[10, 50, 100].map((n) => `<button class="btn" data-bid="${a.bid + n}" ${p.money < a.bid + n ? 'disabled' : ''}>${fr(a.bid + n)}</button>`).join('')}${btn('fold', 'Aussteigen', 'ghost')}</div>` : `<p class="muted">${a.bidder === me ? 'Du führst.' : 'Du schaust zu.'}</p>`}`;
    const tick = () => { const i = $('.bar i'); if (i) i.style.width = `${Math.max(0, Math.min(100, (end - performance.now()) / 90))}%`; };
    auctionTimer = setInterval(tick, 100);
    setTimeout(tick);
  } else if (!mine) {
    const doing = { roll: 'ist dran', buy: 'überlegt zu kaufen', metro: 'wählt eine Métro', debt: 'treibt Geld auf', end: 'schließt den Zug ab' }[g.phase];
    h = `<p class="who">${avatar(cur.char)}<span><b>${esc(cur.name)}</b> ${doing}</span></p>`;
  } else if (g.phase === 'roll') {
    h = p.stuck ? `<h2>Du sitzt im Gefängnis</h2><p>Würfle einen Pasch oder kauf dich frei. Noch ${p.stuck} ${p.stuck === 1 ? 'Versuch' : 'Versuche'}, danach kommst du raus.</p><div class="row">${btn('roll', 'Würfeln', 'big')}${p.passes ? btn('lawyer', 'Anwalt einsetzen') : ''}${btn('bail', `Kaution ${fr(50)}`, 'ghost', p.money < 50)}</div>`
      : `<h2>${g.turn.dice ? 'Noch ein Wurf' : 'Du bist dran'}</h2>${btn('roll', 'Würfeln', 'big')}`;
  } else if (g.phase === 'buy') {
    const t = TILES[g.turn.buy];
    h = `<h2>${esc(t.name)}</h2><p>${esc(t.quip)}</p>${groupLine(t)}<div class="row">${btn('buy', `Kaufen für ${fr(t.price)}`, 'big', p.money < t.price)}${btn('pass', room.settings.auctions ? 'Versteigern' : 'Weitergehen', 'ghost')}</div>`;
  } else if (g.phase === 'metro') {
    h = `<h2>Umsteigen?</h2><p>Du darfst einmal zu einer anderen Station fahren. Gehört sie jemandem, zahlst du dort.</p><div class="row">${METROS.filter((m) => m !== p.pos).map((m) => `<button class="btn metro-btn" data-hop="${m}">${TILES[m].name}</button>`).join('')}${btn('hop', 'Aussteigen', 'ghost')}</div>`;
  } else if (g.phase === 'debt') {
    const d = g.turn.debt;
    h = `<h2>Dir fehlen ${fr(d.amount - p.money)}</h2><p>${esc(d.why)}: ${fr(d.amount)}. Klick auf deine Felder, um Ausbauten zu verkaufen oder Orte zu verpfänden, oder handle mit den anderen.</p>${btn('bankrupt', 'Pleite anmelden', 'danger')}`;
  } else if (g.phase === 'end') {
    const n = g.tiles.filter((t) => t.can?.build && p.money >= t.can.build).length;
    h = `<p>${n ? `Du kannst noch ausbauen: ${n} ${n === 1 ? 'Ort ist' : 'Orte sind'} markiert.` : 'Alles erledigt?'}</p>${btn('end', 'Zug beenden', 'big')}`;
  }
  el.innerHTML = h;
  TILES.forEach((t) => $(`[data-tile="${t.id}"]`).classList.toggle('buildable', mine && ['end', 'roll'].includes(g.phase) && !!g.tiles[t.id].can?.build && p.money >= g.tiles[t.id].can.build));
}

function openSheet(name) {
  const g = $('.game');
  g.classList.toggle('sheet-open', !!name);
  if (name) setTab(name);
  $$('[data-sheet]').forEach((b) => b.setAttribute('aria-pressed', b.dataset.sheet === name));
}
function setTab(t) { tab = t; if (t === 'chat') unread = 0; renderChat(); }
function ownList() {
  const mine = TILES.filter((t) => game.tiles[t.id].owner === me);
  if (!mine.length) return '<p class="muted">Dir gehört noch nichts. Lande auf einem freien Ort und kauf ihn.</p>';
  const sets = [];
  for (const t of mine) if (!sets.some((x) => x.ids.includes(t.id))) sets.push({ t, ids: family(t) });
  return sets.map(({ t: first, ids }) => {
    const has = ids.filter((i) => game.tiles[i].owner === me), miss = ids.filter((i) => game.tiles[i].owner !== me);
    const rows = has.map((i) => { const t = TILES[i], s = game.tiles[i]; return `<button class="own-row" data-tile="${i}">${icon(t.icon)}<span><b>${esc(t.name)}</b><small>${s.pawned ? 'verpfändet' : s.level ? LEVELS[s.level].name : 'Miete'}</small></span><strong>${t.type === 'trap' && room.settings.classic ? '8 × Wurf' : fr(s.rent)}</strong></button>`; }).join('');
    const gaps = miss.map((i) => { const o = holder(i); return `${esc(TILES[i].name)} (${o ? esc(o.name) : 'frei'})`; }).join(', ');
    return `<section class="set" style="--g:${tileColor(first.id)}"><h3>${esc(familyName(first))}<span>${miss.length ? `${has.length} von ${ids.length}` : 'komplett'}</span></h3>${rows}${gaps ? `<p class="muted">Es fehlt: ${gaps}</p>` : ''}</section>`;
  }).join('');
}
function renderChat() {
  if (screen !== 'game') return;
  $('.talk').dataset.view = tab;
  const el = $('.feed');
  $$('[data-tab]').forEach((b) => b.setAttribute('aria-selected', b.dataset.tab === tab));
  const open = $('.game').classList.contains('sheet-open');
  for (const b of [$('[data-tab="chat"]'), $('[data-sheet="chat"]')]) b.textContent = unread ? `Chat (${unread})` : 'Chat';
  if (tall && !open) return;
  el.innerHTML = tab === 'own' ? ownList() : tab === 'log'
    ? game.log.map((l) => `<p style="--pc:${l.pid ? CHARACTERS[byId(l.pid)?.char]?.color : '#8d9bb5'}">${esc(l.text)}</p>`).join('')
    : chat.length ? chat.map((m) => `<p class="msg" style="--pc:${CHARACTERS[m.char]?.color}"><b>${esc(m.name)}</b> ${esc(m.text)}</p>`).join('') : '<p class="muted">Noch keine Nachrichten.</p>';
  if (tab !== 'own') el.scrollTop = el.scrollHeight;
}

// ---------- Dialoge ----------
let lastFocus;
function openDialog(html, cls = '') {
  if (!dialogRoot.innerHTML) lastFocus = document.activeElement;
  delete dialogRoot.dataset.tile; delete dialogRoot.dataset.offer;
  dialogRoot.innerHTML = `<div class="veil"><div class="dialog ${cls}" role="dialog" aria-modal="true" tabindex="-1"><button class="x" data-close aria-label="Schließen">×</button>${html}</div></div>`;
  $('.dialog').focus({ preventScroll: true });
}
function closeDialog() { dialogRoot.innerHTML = ''; delete dialogRoot.dataset.tile; delete dialogRoot.dataset.offer; lastFocus?.focus?.({ preventScroll: true }); lastFocus = null; }

// ---------- Was gehört zusammen? ----------
const family = (t) => (t.group ? groupTiles(t.group) : t.price ? TILES.filter((x) => x.type === t.type).map((x) => x.id) : []);
const familyName = (t) => (t.group ? GROUPS[t.group].name : t.type === 'metro' ? 'Métro' : 'Wahrzeichen');
const holder = (i) => { const o = game.tiles[i].owner; return o && byId(o); };
function groupList(t) {
  const ids = family(t);
  if (!ids.length) return '';
  return `<section class="family"><h3>Gehört zusammen: ${esc(familyName(t))}</h3><ul>${ids.map((i) => { const o = holder(i); return `<li class="${i === t.id ? 'here' : ''}"><button data-tile="${i}">${icon(TILES[i].icon)}<b>${esc(TILES[i].name)}</b><span>${o ? `${avatar(o.char)} ${esc(o.name)}` : `frei, ${fr(TILES[i].price)}`}</span></button></li>`; }).join('')}</ul></section>`;
}
function groupLine(t) {
  const rest = family(t).filter((i) => i !== t.id).map((i) => { const o = holder(i); return `${esc(TILES[i].short || TILES[i].name)}${o ? ` (${o.id === me ? 'deins' : esc(o.name)})` : ''}`; });
  return `<p class="famline" style="--g:${tileColor(t.id)}"><b>${esc(familyName(t))}</b> mit ${rest.join(', ')}</p>`;
}

function openTile(i) {
  const t = TILES[i], s = game.tiles[i], o = s.owner && byId(s.owner), p = byId(me);
  const mine = s.owner === me && p && !p.broke, turn = game.cur === me, free = turn && ['roll', 'end'].includes(game.phase);
  const raise = turn && ['roll', 'end', 'debt', 'buy'].includes(game.phase);
  let body = '';
  if (t.type === 'prop') body = `<ol class="ladder">${LEVELS.map((l, n) => `<li class="${o && n === s.level ? 'now' : ''}"><span class="lotbox">${n ? building(n) : '<i></i>'}</span><small>${l.name}</small><b>${fr(t.base * LEVEL_FACTOR[n])}</b></li>`).join('')}</ol><p class="muted">Mit der kompletten Gruppe zählt die Miete ohne Ausbau doppelt. Ausbau kostet ${fr(t.upgrade)} je Stufe. ${room.settings.classic ? 'Dafür brauchst du die ganze Gruppe und baust gleichmäßig aus.' : 'Bis zum Café brauchst du zwei Orte der Gruppe, darüber alle drei.'}</p>`;
  if (t.type === 'metro') body = `<table>${[1, 2, 3, 4].map((n) => `<tr><td>${n} ${n === 1 ? 'Station' : 'Stationen'}</td><td>${fr(METRO_FARE[n])}</td></tr>`).join('')}</table>${room.settings.classic ? '' : '<p class="muted">Wer hier landet, darf einmal zu einer anderen Station fahren.</p>'}`;
  if (t.type === 'trap') body = room.settings.classic ? '<p>Wer hier landet, zahlt das <b>Achtfache</b> seines Würfelwurfs.</p>' : `<p>In der Schlange stehen gerade <b>${fr(s.queue)}</b>. Jeder, der vorbeiläuft, macht sie 15 € länger. Wer hier landet, zahlt alles auf einmal.</p>`;
  const b = (a, label, dis, cls = '') => `<button class="btn ${cls}" data-act="${a}" data-on="${i}" ${dis ? 'disabled' : ''}>${label}</button>`;
  let acts = '';
  if (mine) {
    if (s.can.build) acts += b('build', `${LEVELS[s.level + 1].name} bauen, ${fr(s.can.build)}`, !free || p.money < s.can.build);
    if (s.can.sell) acts += b('sell', `Ausbau verkaufen, +${fr(Math.floor(t.upgrade / 2))}`, !raise, 'ghost');
    else if (s.can.pawn) acts += b('pawn', `Verpfänden, +${fr(Math.floor(t.price / 2))}`, !raise, 'ghost');
    if (s.pawned) acts += b('redeem', `Auslösen, ${fr(s.can.redeem)}`, !free || p.money < s.can.redeem);
    if (game.pigeon === i) acts += b('clean', `Tauben vertreiben, ${fr(30)}`, p.money < 30 || ['auction', 'debt', 'over'].includes(game.phase));
  }
  openDialog(`<div class="deed" style="--g:${tileColor(i)}"><header>${icon(t.icon)}<small>${t.group ? GROUPS[t.group].name : t.price ? (t.type === 'metro' ? 'Métro' : 'Wahrzeichen') : 'Feld'}</small><h2>${esc(t.name)}</h2></header>
    <p>${esc(t.quip)}</p>${t.price ? `<p class="facts"><span>Preis <b>${fr(t.price)}</b></span><span>${o ? `${avatar(o.char)} <b>${esc(o.name)}</b>` : 'Noch zu haben'}</span></p>` : ''}${groupList(t)}${body}<div class="row">${acts}</div></div>`);
  dialogRoot.dataset.tile = i;
}

function pickSteps() { openDialog(`<h2>Wie weit fährst du?</h2><div class="row">${[1, 2, 3, 4, 5, 6].map((n) => { const t = TILES[(byId(me).pos + n) % TILES.length]; return `<button class="btn ghost step" data-use="scooter" data-steps="${n}"><b>${n}</b> ${esc(t.name)}</button>`; }).join('')}</div>`); }
function pickPlayer() { openDialog(`<h2>Wem schickst du das Inkasso?</h2><div class="row">${game.players.filter((p) => p.id !== me && !p.broke).map((p) => `<button class="btn ghost" data-use="stink" data-to="${p.id}">${avatar(p.char)} ${esc(p.name)}</button>`).join('')}</div>`); }
function pickTile() {
  const list = TILES.filter((t) => { const o = game.tiles[t.id].owner; return o && o !== me && game.pigeon !== t.id; });
  openDialog(`<h2>Wohin mit den Tauben?</h2>${list.length ? `<div class="row">${list.map((t) => `<button class="btn ghost" data-use="crumbs" data-tileid="${t.id}">${avatar(byId(game.tiles[t.id].owner).char)} ${esc(t.name)}</button>`).join('')}</div>` : '<p>Noch besitzt niemand etwas.</p>'}`);
}

const canTradeAtAll = () => game.phase !== 'over' && byId(me) && !byId(me).broke;
const partners = () => game.players.filter((p) => p.id !== me && !p.broke);
const tileColor = (i) => (TILES[i].group ? GROUPS[TILES[i].group].color : TILES[i].type === 'metro' ? '#35b38d' : TILES[i].type === 'trap' ? '#e8b04a' : '#aab4c4');
const sideValue = (s) => s.money + s.tiles.reduce((n, i) => n + TILES[i].price, 0);
const sideItems = (s) => [s.money ? fr(s.money) : '', ...s.tiles.map((i) => TILES[i].name)].filter(Boolean);
const sideText = (s) => sideItems(s).map(esc).join(', ') || 'nichts';

/** Erklärt einen Tausch aus meiner Sicht: Wertvergleich und was mit den Gruppen passiert. */
function tradeNotes(other, give, get) {
  const diff = sideValue(get) - sideValue(give), notes = [];
  notes.push(Math.abs(diff) <= 20 ? ['even', 'Beide Seiten sind nach Listenpreis etwa gleich viel wert.']
    : diff > 0 ? ['good', `Du bekommst nach Listenpreis ${fr(diff)} mehr.`] : ['bad', `Du gibst nach Listenpreis ${fr(-diff)} mehr.`]);
  for (const [k, g] of Object.entries(GROUPS)) {
    const ids = groupTiles(k), count = (pid, minus, plus) => ids.filter((i) => plus.includes(i) || (game.tiles[i].owner === pid && !minus.includes(i))).length;
    const before = (pid) => ids.filter((i) => game.tiles[i].owner === pid).length;
    if (count(me, give.tiles, get.tiles) === ids.length && before(me) < ids.length) notes.push(['good', `Dir gehört danach die ganze Gruppe „${g.name}“. Du kannst dort bauen.`]);
    if (count(other.id, get.tiles, give.tiles) === ids.length && before(other.id) < ids.length) notes.push(['bad', `${other.name} gehört danach die ganze Gruppe „${g.name}“.`]);
    if (before(me) === ids.length && count(me, give.tiles, get.tiles) < ids.length) notes.push(['bad', `Du brichst deine ganze Gruppe „${g.name}“ auf.`]);
  }
  return notes.map(([c, t]) => `<li class="${c}">${esc(t)}</li>`).join('');
}

// ---------- Vorschläge ----------
const setName = (k) => (GROUPS[k] ? `die ganze Gruppe „${GROUPS[k].name}“` : 'alle Métro-Stationen');
const partName = ({ key, n, all }) => `${n} von ${all} ${GROUPS[key] ? `in „${GROUPS[key].name}“` : 'Métro-Stationen'}`;
const dealKey = (d) => `${d.to}|${d.give.tiles}|${d.get.tiles}`;
const sentDeals = new Map();
let ideas = [];
/** Warum sich der Tausch für eine Seite lohnt */
const benefit = (pr, side) => {
  if (pr.full.length) return `bekommst ${pr.full.map(setName).join(' und ')}`;
  if (pr.more.length) return `hast danach ${pr.more.map(partName).join(' und ')}`;
  return side.money ? `bekommst ${fr(side.money)} auf die Hand` : 'machst einen guten Tausch';
};
const third = (t) => t.replace(/^bekommst/, 'bekommt').replace(/^hast/, 'hat').replace(/^machst/, 'macht');
/** Was ich gerade erst angeboten habe, schlage ich ein paar Runden lang nicht wieder vor. */
const freshIdeas = (to) => suggest(game, me, { to, max: 12 }).filter((d) => !(game.round - sentDeals.get(dealKey(d)) < 3)).slice(0, 3);
const chip = (i) => `<span class="chip" style="--g:${tileColor(i)}">${icon(TILES[i].icon)}${esc(TILES[i].name)}</span>`;
const chips = (s) => `${s.tiles.map(chip).join('')}${s.money ? `<span class="chip cashchip">${fr(s.money)}</span>` : ''}`;
function ideaList(to = null) {
  ideas = freshIdeas(to);
  const none = to ? '' : '<p class="muted">Gerade gibt es keinen Tausch, der beiden etwas bringt. Schau nach ein paar Käufen wieder rein.</p>';
  if (!ideas.length) return none && `<h3>Vorschläge für dich</h3>${none}`;
  return `<h3>${to ? 'Vorschläge' : 'Vorschläge für dich'}</h3><ul class="ideas">${ideas.map((d, n) => {
    const p = byId(d.to);
    return `<li class="${d.me.full.length ? 'top' : ''}"><div class="idea-who">${avatar(p.char)}<b>${esc(p.name)}</b>${d.sure ? '<em>Sagt sicher zu</em>' : ''}</div>
      <div class="swap"><div class="give"><small>Du gibst</small>${chips(d.give)}</div><div class="get"><small>Du bekommst</small>${chips(d.get)}</div></div>
      <p><b>Du</b> ${esc(benefit(d.me, d.get))}.<br><b>${esc(p.name)}</b> ${esc(third(benefit(d.you, d.give)))}.</p>
      <div class="idea-acts"><button type="button" class="btn small" data-idea="${n}">Anbieten</button><button type="button" class="btn small ghost" data-idea-edit="${n}">Anpassen</button></div></li>`;
  }).join('')}</ul>`;
}
function sendDeal(d) {
  sentDeals.set(dealKey(d), game.round);
  act('offer', { to: d.to, give: d.give, get: d.get });
  toast(`Angebot an ${byId(d.to).name} gesendet.`);
  closeDialog();
}

/** pre: vorausgefüllte Seiten, z. B. für ein Gegenangebot */
function openTrade(to = null, pre = null, counter = null) {
  if (!canTradeAtAll()) return;
  const running = game.trades.filter((t) => t.from === me);
  if (!to) {
    openDialog(`<h2>Handeln</h2>${ideaList()}
      <h3>Selbst zusammenstellen</h3><div class="who-list">${partners().map((p) => {
    const n = game.tiles.filter((t) => t.owner === p.id).length;
    return `<button data-trade="${p.id}">${avatar(p.char)}<span><b>${esc(p.name)}</b><small>${n} ${n === 1 ? 'Ort' : 'Orte'}</small></span><strong>${fr(p.money)}</strong></button>`;
  }).join('')}</div>
      ${running.length ? `<h3>Deine offenen Angebote</h3><ul class="running">${running.map((t) => `<li><span><b>An ${esc(byId(t.to).name)}</b><small>Du gibst ${sideText(t.give)}. Du bekommst ${sideText(t.get)}.</small></span><button class="btn small ghost" data-trade-no="${t.id}">Zurückziehen</button></li>`).join('')}</ul>` : ''}`, 'trade');
    return;
  }
  const a = byId(me), b = byId(to);
  if (!b || b.broke) return;
  const list = (p, k) => {
    const own = TILES.filter((t) => game.tiles[t.id].owner === p.id).sort((x, y) => Object.keys(GROUPS).indexOf(x.group) - Object.keys(GROUPS).indexOf(y.group) || x.id - y.id);
    const sel = pre?.[k] || { money: 0, tiles: [] }, title = k === 'give' ? 'Du gibst' : 'Du bekommst';
    return `<fieldset class="offer-side ${k}"><legend>${title}</legend>
      <div class="cash"><label for="m-${k}">Geld</label><input id="m-${k}" type="number" inputmode="numeric" min="0" max="${p.money}" value="${sel.money}" name="${k}Money"><span class="quick">${[50, 100, 500].map((n) => `<button type="button" data-plus="${n}" data-side="${k}">+${n}</button>`).join('')}<button type="button" data-plus="0" data-side="${k}">0</button></span><small>${k === 'give' ? 'Du hast' : `${esc(p.name)} hat`} ${fr(p.money)}</small></div>
      ${own.length ? `<div class="pcards">${own.map((t) => {
    const ok = game.tiles[t.id].tradable, n = t.group ? groupTiles(t.group).filter((i) => game.tiles[i].owner === p.id).length : 0;
    return `<label class="pcard ${ok ? '' : 'no'}" style="--g:${tileColor(t.id)}"><input type="checkbox" name="${k}" value="${t.id}" ${ok ? '' : 'disabled'} ${ok && sel.tiles.includes(t.id) ? 'checked' : ''}>${icon(t.icon)}<b>${esc(t.name)}</b><small>${ok ? fr(t.price) : 'Gruppe bebaut'}${ok && n ? `<i>${n} von ${groupTiles(t.group).length}</i>` : ''}</small></label>`;
  }).join('')}</div>` : `<p class="muted">${k === 'give' ? 'Du besitzt' : `${esc(p.name)} besitzt`} noch keine Orte.</p>`}</fieldset>`;
  };
  openDialog(`<h2>${counter ? 'Gegenangebot an' : 'Handel mit'} ${esc(b.name)}</h2>
    ${counter ? '' : '<button type="button" class="back" data-trade-open>Zurück zur Übersicht</button>'}
    ${counter || pre ? '' : ideaList(to)}
    <form id="trade"><div class="cols">${list(a, 'give')}${list(b, 'get')}</div>
      <div class="deal" aria-live="polite"><p class="sum"></p><ul class="notes"></ul><div class="row"><button class="btn big">Angebot senden</button><button type="button" class="btn ghost" data-fair>Geld fair ausgleichen</button></div></div></form>`, 'wide trade');
  const form = $('#trade');
  const read = (k) => { const f = new FormData(form); return { money: Math.max(0, Math.floor(Number(f.get(`${k}Money`)) || 0)), tiles: f.getAll(k).map(Number) }; };
  let fair = null;
  const update = () => {
    const give = read('give'), get = read('get'), empty = !sideValue(give) && !sideValue(get), poor = give.money > a.money ? 'Du hast' : get.money > b.money ? `${b.name} hat` : '';
    $('.sum', form).innerHTML = empty ? 'Tippe Orte an oder gib einen Betrag ein.' : `Du gibst <b>${sideText(give)}</b> und bekommst <b>${sideText(get)}</b>.`;
    $('.notes', form).innerHTML = empty ? '' : poor ? `<li class="bad">${esc(poor)} nicht so viel Geld.</li>` : tradeNotes(b, give, get);
    $('.btn.big', form).disabled = empty || !!poor;
    fair = give.tiles.length + get.tiles.length ? fairMoney(game, me, to, give.tiles, get.tiles) : null;
    $('[data-fair]', form).hidden = !fair || (fair.give.money === give.money && fair.get.money === get.money);
  };
  form.oninput = update;
  form.onclick = (e) => {
    if (e.target.closest('[data-fair]') && fair) {
      form.elements.giveMoney.value = fair.give.money; form.elements.getMoney.value = fair.get.money;
      return update();
    }
    const q = e.target.closest('[data-plus]');
    if (!q) return;
    const input = form.elements[`${q.dataset.side}Money`], n = Number(q.dataset.plus);
    input.value = n ? Math.min(Number(input.max), (Number(input.value) || 0) + n) : 0;
    update();
  };
  form.onsubmit = (e) => {
    e.preventDefault();
    if (counter) act('decline', { id: counter });
    sendDeal({ to, give: read('give'), get: read('get') });
  };
  update();
}
function renderOffers() {
  const inc = game.trades.find((t) => t.to === me);
  const openId = dialogRoot.dataset.offer;
  if (openId && Number(openId) !== inc?.id) closeDialog();
  if (!inc || dialogRoot.innerHTML || game.phase === 'auction') return;
  const from = byId(inc.from);
  const side = (s, k, title) => `<section class="offer-side ${k}"><h3>${title}</h3>${s.money ? `<p class="bigcash">${fr(s.money)}</p>` : ''}${s.tiles.length ? `<div class="pcards">${s.tiles.map((i) => `<div class="pcard" style="--g:${tileColor(i)}">${icon(TILES[i].icon)}<b>${esc(TILES[i].name)}</b><small>${fr(TILES[i].price)}</small></div>`).join('')}</div>` : ''}${!s.money && !s.tiles.length ? '<p class="muted">Nichts</p>' : ''}</section>`;
  openDialog(`<h2>${esc(from.name)} macht dir ein Angebot</h2><div class="cols two">${side(inc.get, 'give', 'Du gibst')}${side(inc.give, 'get', 'Du bekommst')}</div>
    <ul class="notes">${tradeNotes(from, inc.get, inc.give)}</ul>
    <div class="row offer-acts"><button class="btn big" data-trade-yes="${inc.id}">Annehmen</button><button class="btn ghost" data-counter="${inc.id}">Gegenangebot</button><button class="btn ghost" data-trade-no="${inc.id}">Ablehnen</button></div>`, 'wide trade');
  dialogRoot.dataset.offer = inc.id;
}
const showRules = () => openDialog(room.settings.classic ? `<h2>Regeln</h2><ul class="rules">
  <li><b>Ziel:</b> Nach der letzten Runde gewinnt das größte Vermögen. Oder du bist vorher als Einziger nicht pleite.</li>
  <li><b>Kaufen:</b> Landest du auf einem freien Feld, kannst du es kaufen. Sonst wird es je nach Einstellung versteigert.</li>
  <li><b>Miete:</b> Wer bei anderen landet, zahlt. Mit der kompletten Gruppe gilt ohne Ausbau die doppelte Miete.</li>
  <li><b>Ausbauen:</b> Erst mit allen Orten einer Gruppe, und immer gleichmäßig: Kiosk, Café, Rooftop-Bar, Grandhotel.</li>
  <li><b>Métro:</b> Je mehr Stationen dir gehören, desto teurer die Fahrt. <b>Eiffelturm und Louvre</b> kosten das Achtfache des Wurfs.</li>
  <li><b>Straßen:</b> Der Farbstreifen zeigt, was zusammengehört. Tippe auf einen Ort, um die ganze Gruppe zu sehen.</li>
  <li><b>Ereignisfelder (?):</b> Métro-Chaos, Flohmarkt, Nacht der Museen, 14. Juli, Seine-Boot und Fashion Week. Du ziehst eine Karte, jedes Feld hat einen eigenen Stapel.</li>
  <li><b>Pasch:</b> Du würfelst noch einmal. Beim dritten Pasch wirst du verhaftet.</li>
  <li><b>Gefängnis:</b> Du kommst mit einem Pasch, 50 € Kaution oder einer Anwaltskarte raus, spätestens nach drei Versuchen. Miete kassierst du weiter. Wer nur auf dem Feld landet, ist zu Besuch.</li>
  <li><b>Steuern:</b> Falschparker kostet 10 % deines Bargelds, mindestens 40 €. Die Luxussteuer kostet 100 €.</li>
  <li><b>Jardin du Luxembourg:</b> Strafen, Gebühren und Kautionen kommen in den Topf. Wer hier landet, bekommt ihn.</li>
  <li><b>Gare du Nord:</b> Jede Durchfahrt bringt 200 €.</li>
  <li><b>Klamm?</b> Verpfände Orte, verkauf Ausbauten oder handle.</li>
  <li><b>Handel:</b> Geht jederzeit, auch wenn du nicht dran bist. Nur während einer Auktion nicht.</li></ul>` : `<h2>Regeln</h2><ul class="rules">
  <li><b>Ziel:</b> Nach der letzten Runde gewinnt das größte Vermögen. Oder du bist vorher als Einziger nicht pleite.</li>
  <li><b>Ausbauen:</b> Mit zwei Orten einer Gruppe baust du Kiosk und Café, mit der ganzen Gruppe Rooftop-Bar und Grandhotel.</li>
  <li><b>Métro:</b> Auf einer Station darfst du einmal umsteigen.</li>
  <li><b>Wahrzeichen:</b> Die Schlange wächst mit jedem, der vorbeiläuft. Wer dort landet, zahlt sie komplett.</li>
  <li><b>Tauben:</b> Wo sie sitzen, gibt es keine Miete. Der Besitzer kann sie für 30 € vertreiben.</li>
  <li><b>Gefängnis:</b> Raus mit Pasch, 50 € Kaution oder Anwaltskarte, spätestens nach drei Versuchen. <b>Jardin du Luxembourg:</b> Wer hier landet, bekommt alle gezahlten Strafen.</li>
  <li><b>Alle drei Runden</b> gibt es ein Stadtereignis, zum Beispiel Streik oder Fashion Week.</li>
  <li><b>Gegenstände</b> von den Ereigniskarten benutzt du vor dem Würfeln oder am Ende deines Zuges.</li></ul>`);

// ---------- Effekte ----------
function toast(text) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.textContent = text;
  $('#toasts').append(el);
  while ($('#toasts').children.length > 3) $('#toasts').firstChild.remove();
  setTimeout(() => el.remove(), 4200);
  return el;
}
async function showCard(e, who, ms, cls = '') {
  $('.lifecard')?.remove();
  const el = document.createElement('div');
  el.className = `lifecard ${cls}`;
  el.innerHTML = `${e.icon ? `<div class="pic">${icon(e.icon)}</div>` : ''}<div class="who">${who}</div><h2>${esc(e.title)}</h2><p>${esc(e.text)}</p>${e.fx ? `<p class="fx">${esc(e.fx)}</p>` : ''}`;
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
  el.textContent = `${amt > 0 ? '+' : '−'}${Math.abs(amt)} €`;
  el.style.left = `${t.lx}px`; el.style.top = `${t.ly - 20}px`;
  $('.stage').append(el);
  setTimeout(() => el.remove(), 1600);
}
function bubble(id, text) {
  if (screen !== 'game' || shown[id] === undefined || byId(id)?.broke) return;
  const t = pos[shown[id]], el = document.createElement('div');
  el.className = 'bubble'; el.textContent = text;
  el.style.left = `${Math.max(70, Math.min(geo.w - 70, t.lx))}px`; el.style.top = `${Math.max(60, t.ly - 26)}px`;
  $('.stage').append(el);
  setTimeout(() => el.remove(), 2600);
}
const flash = (i) => { const el = $(`[data-tile="${i}"]`); el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); };
function confetti() {
  if (calm) return;
  const c = document.createElement('div');
  c.className = 'confetti';
  c.innerHTML = Array.from({ length: 50 }, () => `<i style="left:${Math.random() * 100}%;animation-delay:${Math.random() * 1.5}s"></i>`).join('');
  document.body.append(c);
  setTimeout(() => c.remove(), 6000);
}

// ---------- Klicks ----------
document.addEventListener('click', (e) => {
  const b = e.target.closest('button');
  if (e.target.classList.contains('veil') || b?.hasAttribute('data-close')) return closeDialog();
  if (tall && $('.sheet-open') && !e.target.closest('.sheet, .dock, #dialog-root')) return openSheet(null);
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
  if (d.idea) return ideas[d.idea] && sendDeal(ideas[d.idea]);
  if (d.ideaEdit) { const x = ideas[d.ideaEdit]; return x && openTrade(x.to, { give: x.give, get: x.get }); }
  if ('tradeOpen' in d) return openTrade();
  if (d.trade) return openTrade(d.trade);
  if (d.counter) {
    const t = game.trades.find((x) => x.id === Number(d.counter));
    return t && openTrade(t.from, { give: t.get, get: t.give }, t.id);
  }
  if (d.tradeYes) return act('accept', { id: Number(d.tradeYes) });
  if (d.tradeNo) { act('decline', { id: Number(d.tradeNo) }); return dialogRoot.dataset.offer ? undefined : closeDialog(); }
  if (d.sheet) return openSheet(b.getAttribute('aria-pressed') === 'true' ? null : d.sheet);
  if (d.tab) return setTab(d.tab);
  if (d.emote) return send({ t: 'emote', n: Number(d.emote) });
  if ('skySwitch' in d) return switchSky();
  if ('mute' in d) { b.textContent = toggleMute() ? 'Ton an' : 'Ton aus'; return; }
  if ('rules' in d) return showRules();
  if ('again' in d) return send({ t: 'again' });
  if ('quit' in d) {
    if (game.phase === 'over' || byId(me)?.broke) return closesRoom() ? askClose() : leave();
    return openDialog(`<h2>Wirklich aufgeben?</h2><p>Dein Besitz fällt an die Stadt, und die anderen spielen ohne dich weiter.${hosting() ? ' Lass die Seite danach bitte offen, denn das Spiel läuft auf deinem Gerät.' : ''}</p><div class="row"><button class="btn danger" data-really>Ja, aufgeben</button><button class="btn ghost" data-close>Weiterspielen</button></div>`);
  }
  if ('really' in d && hosting()) { closeDialog(); return act('surrender'); }
  if ('leave' in d && closesRoom()) return askClose();
  if ('really' in d || 'leave' in d || 'shut' in d) return leave();
  if (screen !== 'lobby') return;
  if (d.char) { pickChar(d.char); send({ t: 'char', char: d.char }); }
  if ('bot' in d) send({ t: 'bot' });
  if (d.kick) send({ t: 'kick', id: d.kick });
  if ('copy' in d) copyLink();
  if (d.set) send({ t: 'settings', settings: { [d.set]: JSON.parse(d.v) } });
  if ('start' in d) send({ t: 'start' });
});
/** Auf GitHub Pages läuft der Raum beim Gastgeber: Geht er, ist für alle Schluss. */
const closesRoom = () => hosting() && guestCount() > 0;
function askClose() {
  openDialog('<h2>Raum für alle schließen?</h2><p>Das Spiel läuft auf deinem Gerät. Wenn du gehst, ist es auch für die anderen vorbei.</p><div class="row"><button class="btn danger" data-shut>Raum schließen</button><button class="btn ghost" data-close>Hierbleiben</button></div>');
}
function leave() {
  send({ t: 'leave' });
  if (hosting()) closeHosted();
  if (room) localStorage.removeItem(tokenKey(room.code));
  goHome();
}
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && dialogRoot.innerHTML) closeDialog();
  if (e.key === 'Tab' && dialogRoot.innerHTML) {
    const f = $$('button:not(:disabled), input:not(:disabled)', dialogRoot);
    if (e.shiftKey && (document.activeElement === f[0] || document.activeElement.matches('.dialog'))) { e.preventDefault(); f.at(-1).focus(); }
    else if (!e.shiftKey && document.activeElement === f.at(-1)) { e.preventDefault(); f[0].focus(); }
  }
});
addEventListener('resize', () => fit());
addEventListener('hashchange', () => { if (codeFromUrl() !== room?.code) location.reload(); });
// Bildschirmtastatur am Handy: Chat und Dialoge rücken darüber statt dahinter.
window.visualViewport?.addEventListener('resize', () => {
  const v = window.visualViewport, kb = v.scale > 1.01 ? 0 : Math.max(0, innerHeight - v.height);
  document.documentElement.style.setProperty('--kb', `${kb > 80 ? kb : 0}px`);
});
// Feld und Punkt auf dem Stadtplan gehören zusammen
document.addEventListener('pointerover', (e) => {
  const id = e.target.closest?.('[data-tile]')?.dataset.tile;
  $$('.mark.hover').forEach((m) => m.classList.remove('hover'));
  if (id) $(`[data-mark="${id}"]`)?.classList.add('hover');
  if (screen !== 'game' || !game) return;
  labelPlace(id);
  const kin = id ? family(TILES[id]) : [];
  $$('.tile').forEach((el) => el.classList.toggle('kin', kin.includes(Number(el.dataset.tile))));
});
// Hält die Verbindung und einen schlafenden Gratis-Server wach, solange jemand im Raum ist.
setInterval(() => { if (me) send({ t: 'ping' }); }, 4 * 60_000);

renderHome();
const start = codeFromUrl();
if (start && localStorage.getItem(tokenKey(start))) rejoin(start);
update();
document.addEventListener('visibilitychange', () => { if (!document.hidden && !room) update(); });
