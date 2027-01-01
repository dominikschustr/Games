// Ein Raum: Lobby, Verbindungen, Zeitgeber und Computergegner rund um ein Spiel.
import { BOARD, CHARACTERS } from '../shared/board.js';
import { Game, RuleError } from './engine.js';
import { decide } from './bot.js';

const MAX_PLAYERS = 8;
const OFFLINE_MS = 20_000;   // danach übernimmt der Autopilot
const IDLE_MS = 120_000;     // Spieler ist da, tut aber nichts
const EMPTY_MS = 30 * 60_000;
const BOT_NAMES = ['Margaux', 'Lucien', 'Camille', 'Bastien', 'Inès', 'Théo', 'Colette'];
const MONEY = [1000, 1500, 2000, 3000];
const ROUNDS = [15, 25, 40, 0];

// eslint-disable-next-line no-control-regex
const clean = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e]/g, ' ').trim().slice(0, n);
export const cleanName = (s) => clean(s, 16) || 'Namenlos';

// Läuft in Node und im Browser
const hex = (n) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => b.toString(16).padStart(2, '0')).join('');

export class Room {
  constructor(code) {
    this.code = code;
    this.seats = [];
    this.host = null;
    this.settings = { money: 1500, rounds: 25, auctions: true, classic: true };
    this.game = null;
    this.chat = [];
    this.emptySince = Date.now();
    this.nextAct = 0;
    this.lastMove = Date.now();
    this.timer = setInterval(() => this.tick(), 250);
    this.timer.unref?.();
  }
  /** Alles, was nötig ist, um den Raum nach dem Neuladen fortzusetzen. */
  snapshot() {
    const { code, host, settings, chat, game } = this;
    return { board: BOARD, code, host, settings, chat, game, seats: this.seats.map(({ id, token, name, char, bot }) => ({ id, token, name, char, bot })) };
  }
  static restore(data) {
    const s = structuredClone(data), room = new Room(s.code), now = Date.now();
    Object.assign(room, { host: s.host, settings: s.settings, chat: s.chat, nextAct: now + 3000 });
    room.seats = s.seats.map((x) => (x.bot ? x : { ...x, ws: null, goneAt: now }));
    if (s.game && s.board === BOARD) {   // nach einer Änderung am Brett geht es in der Lobby weiter
      room.game = Game.restore(s.game);
      if (room.game.auction) room.game.auction.endsAt = now + 8000;
    }
    return room;
  }
  close() { clearInterval(this.timer); }
  expired() { return this.emptySince && Date.now() - this.emptySince > EMPTY_MS; }
  freeChar(want) {
    const used = new Set(this.seats.map((s) => s.char));
    if (Object.hasOwn(CHARACTERS, want) && !used.has(want)) return want;
    return Object.keys(CHARACTERS).find((c) => !used.has(c));
  }

  join(ws, { name, char, token, rejoin }) {
    let seat = token && this.seats.find((s) => !s.bot && s.token === token);
    if (!seat) {
      if (rejoin) return 'Dein Platz in diesem Raum ist weg.';
      if (this.game) return 'Das Spiel läuft schon. Warte auf die nächste Partie.';
      if (this.seats.length >= MAX_PLAYERS) return 'Der Raum ist voll.';
      seat = { id: hex(5), token: hex(18), name: this.uniqueName(name), char: this.freeChar(char), bot: false };
      this.seats.push(seat);
      if (!this.host) this.host = seat.id;
    }
    if (seat.ws && seat.ws !== ws) {
      const old = seat.ws;
      old.room = null;
      old.send(JSON.stringify({ t: 'error', text: 'Du spielst jetzt in einem anderen Fenster weiter.', fatal: true }));
      old.close();
    }
    seat.ws = ws;
    seat.goneAt = null;
    ws.room = this;
    ws.seat = seat;
    this.emptySince = null;
    ws.send(JSON.stringify({ t: 'joined', code: this.code, id: seat.id, token: seat.token, chat: this.chat }));
    this.broadcast();
    return null;
  }
  uniqueName(name) {
    let n = name, k = 2;
    while (this.seats.some((s) => s.name === n)) n = `${name.slice(0, 13)} ${k++}`;
    return n;
  }

  disconnect(ws) {
    const seat = ws.seat;
    if (!seat || seat.ws !== ws) return;
    seat.ws = null;
    seat.goneAt = Date.now();
    this.afterLeave();
  }
  remove(seat) {
    this.seats = this.seats.filter((s) => s !== seat);
    if (seat.ws) { seat.ws.room = null; seat.ws.seat = null; seat.ws = null; }
    this.afterLeave();
  }
  afterLeave() {
    const here = this.seats.filter((s) => s.ws);
    if (!here.length) this.emptySince ??= Date.now();
    else if (!here.some((s) => s.id === this.host)) this.host = here[0].id;
    this.broadcast();
  }

  handle(ws, m) {
    const seat = ws.seat, isHost = seat.id === this.host;
    const error = (text) => ws.send(JSON.stringify({ t: 'error', text }));
    switch (m.t) {
      case 'act':
        if (!this.game) return;
        try { this.apply(seat.id, m.a); } catch (e) { if (e instanceof RuleError) error(e.message); else throw e; }
        return;
      case 'chat': {
        const text = clean(m.text, 200);
        if (!text) return;
        const msg = { id: seat.id, name: seat.name, char: seat.char, text };
        this.chat.push(msg);
        if (this.chat.length > 60) this.chat.shift();
        this.onChange?.();
        return this.send({ t: 'chat', msg });
      }
      case 'emote': return this.send({ t: 'emote', id: seat.id, n: Number(m.n) || 0 });
      case 'char':
        if (this.game || this.freeChar(m.char) !== m.char) return;
        seat.char = m.char;
        return this.broadcast();
      case 'leave':
        if (this.game && this.game.phase !== 'over' && !this.game.player(seat.id)?.broke) {
          try { this.apply(seat.id, { type: 'surrender' }); } catch (e) { if (!(e instanceof RuleError)) throw e; }
        }
        return this.remove(seat);
    }
    if (!isHost) return;
    switch (m.t) {
      case 'bot': {
        if (this.game || this.seats.length >= MAX_PLAYERS) return;
        const name = BOT_NAMES.find((n) => !this.seats.some((s) => s.name === n)) || 'Gaspard';
        this.seats.push({ id: hex(5), name, char: this.freeChar(), bot: true });
        return this.broadcast();
      }
      case 'kick': {
        const s = this.seats.find((x) => x.id === m.id);
        if (this.game || !s || s === seat) return;
        s.ws?.send(JSON.stringify({ t: 'error', text: 'Du wurdest aus dem Raum entfernt.', fatal: true }));
        return this.remove(s);
      }
      case 'settings': {
        if (this.game) return;
        const v = m.settings || {};
        if (MONEY.includes(v.money)) this.settings.money = v.money;
        if (ROUNDS.includes(v.rounds)) this.settings.rounds = v.rounds;
        if (typeof v.auctions === 'boolean') this.settings.auctions = v.auctions;
        if (typeof v.classic === 'boolean') this.settings.classic = v.classic;
        return this.broadcast();
      }
      case 'start': {
        if (this.game) return;
        this.seats = this.seats.filter((s) => s.bot || s.ws);
        if (this.seats.length < 2) { this.broadcast(); return error('Ihr braucht mindestens zwei Spieler. Füg sonst einen Computergegner hinzu.'); }
        const order = [...this.seats];
        for (let i = order.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; }
        this.game = new Game(order, this.settings);
        this.lastMove = Date.now();
        this.nextAct = Date.now() + 2500;
        this.game.emit('turn', { p: this.game.cur.id });
        return this.broadcast();
      }
      case 'again':
        if (this.game?.phase !== 'over') return;
        this.game = null;
        this.seats = this.seats.filter((s) => s.bot || s.ws);
        return this.broadcast();
    }
  }

  apply(pid, action) {
    const g = this.game;
    try { g.act(pid, action); }
    finally {
      this.lastMove = Date.now();
      if (g.events.length || g.phase !== 'over') this.broadcast();
    }
  }

  autopilot(pid) {
    const s = this.seats.find((x) => x.id === pid);
    return !s || s.bot || (!s.ws && Date.now() - (s.goneAt || 0) > OFFLINE_MS);
  }

  tick() {
    const g = this.game, now = Date.now();
    if (!g || g.phase === 'over' || this.emptySince) return;
    if (g.auction && g.auctionOver()) { g.endAuction(); this.lastMove = now; this.nextAct = now + 1200; return this.broadcast(); }
    if (now < this.nextAct) return;
    const idle = now - this.lastMove > IDLE_MS;
    const candidates = g.auction ? [...g.alive].sort(() => Math.random() - 0.5) : [g.cur, ...g.alive.filter((p) => p !== g.cur)];
    for (const p of candidates) {
      if (!this.autopilot(p.id) && !(idle && p === g.cur)) continue;
      const a = decide(g, p.id);
      if (!a) continue;
      try { this.apply(p.id, a); } catch (e) {
        if (!(e instanceof RuleError)) throw e;
        console.error('Autopilot:', a, e.message);
      }
      this.nextAct = now + this.pause;
      return;
    }
  }

  /** Verschickt den Stand; jeder Spieler sieht nur seine eigenen Gegenstände. */
  broadcast() {
    const events = this.game ? this.game.drain() : [];
    this.onChange?.();
    // Computergegner warten, bis die Animationen im Browser durch sind.
    this.pause = 900;
    for (const e of events) {
      if (e.k === 'dice') this.pause += 1000;
      if (e.k === 'move') this.pause += e.path.length * 170;
      if (e.k === 'jump') this.pause += 600;
      if (e.k === 'card' || e.k === 'world') this.pause += e.k === 'card' ? 3800 : 2600;
      if (e.k === 'note' || e.k === 'buy') this.pause += 800;
    }
    if (events.length) this.nextAct = Math.max(this.nextAct, Date.now() + this.pause);
    const seats = this.seats.map((s) => ({ id: s.id, name: s.name, char: s.char, bot: s.bot, online: s.bot || !!s.ws }));
    for (const s of this.seats) {
      if (!s.ws) continue;
      s.ws.send(JSON.stringify({ t: 'state', code: this.code, host: this.host, settings: this.settings, seats, game: this.game?.view(s.id) ?? null, events }));
    }
  }
  send(msg) { const raw = JSON.stringify(msg); for (const s of this.seats) s.ws?.send(raw); }
}
