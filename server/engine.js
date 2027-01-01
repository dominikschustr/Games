// Spielregeln. Kennt weder Netzwerk noch Zeitgeber, damit sie sich testen lassen.
import {
  TILES, GROUPS, METROS, JAIL, LEVELS, LEVEL_FACTOR, METRO_FARE, ITEMS, WORLD_EVENTS, groupTiles,
} from '../shared/board.js';
import { DECKS } from './cards.js';

export const SALARY = 200;
export const BAIL = 50;
const JAIL_TRIES = 3;
export const CLEANING = 30;
const MAX_ITEMS = 3;
const QUEUE_START = 30;
const QUEUE_STEP = 15;
const TRAP_FACTOR = 8;
const FOUND_MONEY = 50;
const AUCTION_MS = 9000;
const BID_MS = 6000;

export class RuleError extends Error {}
const need = (ok, msg) => { if (!ok) throw new RuleError(msg); };
const int = (v, min, max) => Number.isInteger(v) && v >= min && v <= max;

export class Game {
  constructor(players, settings = {}, { random = Math.random, now = Date.now } = {}) {
    this.random = random;
    this.now = now;
    this.settings = { money: 1500, rounds: 25, auctions: true, classic: true, ...settings };
    this.players = players.map((p) => ({
      id: p.id, name: p.name, char: p.char, bot: !!p.bot,
      money: this.settings.money, pos: 0, stuck: 0, passes: 0, items: [], shield: false, stink: false, broke: false,
    }));
    this.tiles = TILES.map((t) => ({
      owner: null, level: 0, pawned: false, ...(t.type === 'trap' ? { queue: QUEUE_START } : {}),
    }));
    this.idx = 0;
    this.round = 1;
    this.phase = 'roll';
    this.turn = this.freshTurn();
    this.auction = null;
    this.trades = [];
    this.tradeSeq = 1;
    this.pot = 0;
    this.pigeon = null;
    this.event = null;
    this.decks = {};
    this.winner = null;
    this.events = [];
    this.log = [];
    this.say(`Willkommen in Paris! ${this.cur.name} fängt an.`);
  }

  static restore(data, { random = Math.random, now = Date.now } = {}) {
    return Object.assign(Object.create(Game.prototype), structuredClone(data), { random, now });
  }

  // ---------- Hilfen ----------
  freshTurn() { return { doubles: 0, again: false, extra: 0, buy: null, metro: false, debt: null, dice: null }; }
  get classic() { return this.settings.classic; }
  get cur() { return this.players[this.idx]; }
  get alive() { return this.players.filter((p) => !p.broke); }
  player(id) { return this.players.find((p) => p.id === id); }
  emit(k, data = {}) { this.events.push({ k, ...data }); }
  drain() { const e = this.events; this.events = []; return e; }
  say(text, pid = null) { this.log.push({ text, pid }); if (this.log.length > 80) this.log.shift(); }
  die() { return 1 + Math.floor(this.random() * 6); }
  pick(list) { return list[Math.floor(this.random() * list.length)]; }

  money(p, amt) {
    if (!amt) return;
    p.money += amt;
    this.emit('money', { p: p.id, amt });
  }
  ownsGroup(pid, g) { return groupTiles(g).every((i) => this.tiles[i].owner === pid); }
  ownedInGroup(pid, g) { return groupTiles(g).filter((i) => this.tiles[i].owner === pid).length; }
  ownedTiles(pid) { return this.tiles.flatMap((t, i) => (t.owner === pid ? [i] : [])); }
  upgradeCost(i) { return Math.round(TILES[i].upgrade * (this.event?.id === 'sale' ? 0.5 : 1)); }
  redeemCost(i) { return Math.round(TILES[i].price * 0.6); }

  netWorth(p) {
    return p.money + this.ownedTiles(p.id).reduce((sum, i) => {
      const s = this.tiles[i];
      return sum + (s.pawned ? TILES[i].price * 0.4 : TILES[i].price) + s.level * (TILES[i].upgrade || 0);
    }, 0);
  }
  liquid(p) {
    return p.money + this.ownedTiles(p.id).reduce((sum, i) => {
      const s = this.tiles[i];
      return sum + (s.pawned ? 0 : Math.floor(TILES[i].price / 2)) + s.level * Math.floor((TILES[i].upgrade || 0) / 2);
    }, 0);
  }

  rent(i) {
    const t = TILES[i], s = this.tiles[i];
    if (s.owner === null || s.pawned || this.pigeon === i || this.event?.id === 'strike') return 0;
    let r;
    if (t.type === 'metro') r = METRO_FARE[METROS.filter((m) => this.tiles[m].owner === s.owner).length];
    else if (t.type === 'trap') r = this.classic ? TRAP_FACTOR * (this.turn.dice ? this.turn.dice[0] + this.turn.dice[1] : 7) : s.queue;
    else {
      r = t.base * LEVEL_FACTOR[s.level];
      if (s.level === 0 && this.ownsGroup(s.owner, t.group)) r *= 2;
      if (this.event?.id === 'fashion' && this.event.group === t.group) r *= 2;
    }
    if (this.event?.id === 'cap') r = Math.ceil(r / 2);
    return r;
  }

  // ---------- Aktionen ----------
  act(pid, a) {
    need(this.phase !== 'over', 'Das Spiel ist vorbei.');
    const p = this.player(pid);
    need(p && !p.broke, 'Du bist nicht mehr im Spiel.');
    const fn = Object.hasOwn(ACTIONS, a?.type) ? ACTIONS[a.type] : null;
    need(fn, 'Unbekannte Aktion.');
    if (fn.turn) need(this.cur === p, 'Du bist gerade nicht dran.');
    if (fn.phases) need(fn.phases.includes(this.phase), 'Das geht gerade nicht.');
    fn.run(this, p, a);
  }

  advance() {
    if (this.phase === 'over' || this.phase === 'auction') return;
    const t = this.turn;
    if (t.debt) this.phase = 'debt';
    else if (t.buy !== null) this.phase = 'buy';
    else if (t.metro) this.phase = 'metro';
    else if (t.again || t.extra > 0) {
      if (t.again) t.again = false; else t.extra--;
      this.phase = 'roll';
    } else this.phase = 'end';
  }

  /** Spieler am Zug schuldet Geld. Reicht es nicht, muss er erst etwas verkaufen. */
  charge(p, amount, to = null, why = '') {
    if (amount <= 0) return;
    if (p.money >= amount) {
      this.money(p, -amount);
      if (to) this.money(this.player(to), amount);
      else this.pot += amount;
    } else {
      this.turn.debt = { amount, to, why };
      this.say(`${p.name} schuldet ${amount} € und muss Geld auftreiben.`, p.id);
    }
  }
  settle() {
    const d = this.turn.debt, p = this.cur;
    if (!d || p.money < d.amount) return;
    this.turn.debt = null;
    this.charge(p, d.amount, d.to);
    this.say(`${p.name} hat die Schulden bezahlt.`, p.id);
    this.advance();
  }

  walk(p, steps) {
    const dir = Math.sign(steps), path = [];
    for (let k = 0; k < Math.abs(steps); k++) {
      p.pos = (p.pos + dir + TILES.length) % TILES.length;
      path.push(p.pos);
      const s = this.tiles[p.pos];
      if (s.queue !== undefined && k < Math.abs(steps) - 1) s.queue += QUEUE_STEP;
    }
    this.emit('move', { p: p.id, path });
    if (dir > 0 && path.includes(0)) {
      this.money(p, SALARY);
      this.say(`${p.name} rollt durch die Gare du Nord und kassiert ${SALARY} €.`, p.id);
    }
    this.land(p);
  }

  sail(p) {
    const n = TILES.length, from = p.pos;
    let to = from;
    do to = (to + 1) % n; while (TILES[to].type !== 'trap');
    p.pos = to;
    this.emit('jump', { p: p.id, to });
    this.say(`${p.name} fährt mit dem Boot: ${TILES[to].name}.`, p.id);
    if (to < from) this.money(p, SALARY);
    this.land(p);
  }

  arrest(p) {
    p.pos = JAIL;
    p.stuck = JAIL_TRIES;
    this.turn.again = false;
    this.turn.extra = 0;
    this.emit('jump', { p: p.id, to: JAIL });
    this.emit('jail', { p: p.id });
    this.say(`${p.name} wird verhaftet und sitzt in La Santé.`, p.id);
  }

  giveItem(p, id = this.pick(Object.keys(ITEMS))) {
    if (p.items.length >= MAX_ITEMS) {
      this.money(p, 40);
      this.say(`${p.name} hat die Taschen voll und verkauft den Fund für 40 €.`, p.id);
      return;
    }
    p.items.push(id);
    this.emit('item', { p: p.id, item: id });
    this.say(`${p.name} steckt etwas Praktisches ein.`, p.id);
  }

  land(p, { hopped = false } = {}) {
    const i = p.pos, t = TILES[i], s = this.tiles[i];
    if (t.price) {
      if (s.owner === null) this.turn.buy = i;
      else if (s.owner !== p.id) this.payRent(p, i);
      if (t.type === 'metro' && !this.classic && !hopped && this.event?.id !== 'strike') this.turn.metro = true;
      return;
    }
    if (t.type === 'card') this.drawCard(p);
    else if (t.type === 'market') {
      if (this.classic) { this.money(p, FOUND_MONEY); this.say(`${p.name} macht auf dem Flohmarkt ${FOUND_MONEY} € Gewinn.`, p.id); }
      else this.giveItem(p);
    }
    else if (t.type === 'boat') this.sail(p);
    else if (t.type === 'police') this.arrest(p);
    else if (t.type === 'jail') this.say(`${p.name} ist im Gefängnis nur zu Besuch.`, p.id);
    else if (t.type === 'ticket') {
      const fee = t.fee ?? Math.max(40, Math.round(p.money * 0.1));
      this.say(t.fee ? `${p.name} zahlt ${fee} € ${t.name}.` : `${p.name} hat falsch geparkt: ${fee} € Strafe.`, p.id);
      this.charge(p, fee, null, t.fee ? t.name : 'Strafzettel');
    } else if (t.type === 'park') {
      const win = this.pot;
      this.pot = 0;
      this.money(p, win);
      if (win) this.emit('note', { text: `${p.name} räumt den Topf im Jardin du Luxembourg ab: ${win} €.` });
      this.say(win ? `${p.name} bekommt den Topf mit ${win} €.` : `${p.name} ruht sich im Jardin du Luxembourg aus. Der Topf ist leer.`, p.id);
    }
  }

  payRent(p, i) {
    const s = this.tiles[i], owner = this.player(s.owner);
    let r = this.rent(i);
    if (!r) {
      const why = s.pawned ? 'Verpfändet' : this.pigeon === i ? 'Taubenplage' : 'Streik';
      this.say(`${why}: ${p.name} zahlt bei ${owner.name} keine Miete.`, p.id);
      return;
    }
    if (p.stink) { r *= 2; p.stink = false; this.say(`${p.name} hat das Inkasso im Nacken und zahlt doppelt.`, p.id); }
    if (TILES[i].type === 'trap') s.queue = QUEUE_START;
    if (p.shield) {
      p.shield = false;
      this.emit('note', { text: `${p.name} zeigt den VIP-Pass. ${owner.name} bekommt nichts.` });
      this.say(`${p.name} nutzt den VIP-Pass und spart ${r} €.`, p.id);
      return;
    }
    this.emit('rent', { p: p.id, to: owner.id, amt: r, tile: i });
    this.say(`${p.name} zahlt ${r} € an ${owner.name} (${TILES[i].name}).`, p.id);
    this.charge(p, r, owner.id, `Miete für ${TILES[i].name}`);
  }

  drawCard(p) {
    const t = TILES[p.pos], all = DECKS[t.deck], pile = (this.decks[t.deck] ??= []);
    if (!pile.length) {
      all.forEach((c, i) => { if (!(this.classic && c.chaos)) pile.push(i); });
      for (let i = pile.length - 1; i > 0; i--) {
        const j = Math.floor(this.random() * (i + 1));
        [pile[i], pile[j]] = [pile[j], pile[i]];
      }
    }
    const c = all[pile.pop()];
    this.emit('card', { p: p.id, title: c.title, text: c.text, deck: t.deck, from: t.name, icon: t.icon });
    this.say(`${p.name}, ${t.name}: ${c.title}`, p.id);
    c.run(this, p);
  }

  // ---------- Runden ----------
  nextTurn() {
    let wrapped = false;
    do {
      this.idx = (this.idx + 1) % this.players.length;
      if (this.idx === 0) wrapped = true;
    } while (this.cur.broke);
    this.turn = this.freshTurn();
    this.phase = 'roll';
    if (wrapped) this.newRound();
    if (this.phase !== 'over') this.emit('turn', { p: this.cur.id });
  }

  newRound() {
    this.round++;
    if (this.settings.rounds && this.round > this.settings.rounds) return this.finish();
    if (this.classic) return;
    if (this.event && this.round > this.event.until) this.event = null;
    if (this.round % 3 === 0 && !this.event) this.startEvent(this.pick(Object.keys(WORLD_EVENTS)));
    const spots = this.tiles.flatMap((s, i) => (s.owner !== null && !s.pawned && i !== this.pigeon ? [i] : []));
    this.movePigeon(spots.length ? this.pick(spots) : null);
  }
  movePigeon(to) {
    if (to === this.pigeon) return;
    this.pigeon = to;
    this.emit('pigeon', { to });
    if (to !== null) this.say(`Taubenplage bei ${TILES[to].name}: dort gibt es keine Miete.`);
  }
  startEvent(id, until = this.round) {
    const ev = { id, until };
    if (id === 'fashion') ev.group = this.pick(Object.keys(GROUPS));
    if (id === 'tourists') this.tiles.forEach((s) => { if (s.queue !== undefined) s.queue += 90; });
    this.event = ev;
    const w = WORLD_EVENTS[id];
    const text = ev.group ? `${w.text} ${GROUPS[ev.group].name}.` : w.text;
    this.emit('world', { title: w.name, text });
    this.say(`${w.name}${w.name.endsWith('!') ? '' : ':'} ${text}`);
  }
  finish() {
    const ranking = [...this.alive].sort((a, b) => this.netWorth(b) - this.netWorth(a));
    this.winner = ranking[0].id;
    this.phase = 'over';
    this.auction = null;
    this.trades = [];
    this.emit('win', { p: this.winner });
    this.say(`${ranking[0].name} gewinnt. Paris hat einen neuen Besitzer.`, this.winner);
  }

  goBroke(p, creditor = null) {
    const wasCur = this.cur === p;
    const heir = creditor ? this.player(creditor) : null;
    for (const i of this.ownedTiles(p.id)) {
      const s = this.tiles[i];
      s.level = 0;
      s.owner = heir ? heir.id : null;
      if (!heir) s.pawned = false;
    }
    if (heir) this.money(heir, p.money);
    p.money = 0; p.items = []; p.passes = 0; p.broke = true; p.stuck = 0; p.shield = false;
    if (this.pigeon !== null && this.tiles[this.pigeon].owner === null) this.movePigeon(null);
    this.trades = this.trades.filter((t) => t.from !== p.id && t.to !== p.id);
    this.emit('broke', { p: p.id });
    this.say(`${p.name} ist pleite.`, p.id);
    if (this.alive.length <= 1) return this.finish();
    if (wasCur) this.nextTurn();
  }

  // ---------- Auktion ----------
  startAuction(i) {
    this.auction = { tile: i, bid: 0, bidder: null, passed: [], endsAt: this.now() + AUCTION_MS };
    this.phase = 'auction';
    this.emit('auction', { tile: i });
    this.say(`${TILES[i].name} wird versteigert!`);
  }
  auctionOver() {
    const a = this.auction;
    if (!a) return false;
    const open = this.alive.filter((p) => !a.passed.includes(p.id) && p.id !== a.bidder && p.money > a.bid);
    return this.now() >= a.endsAt || open.length === 0;
  }
  endAuction() {
    const a = this.auction;
    this.auction = null;
    this.phase = 'end';
    if (a.bidder) {
      const w = this.player(a.bidder);
      this.money(w, -a.bid);
      this.take(w, a.tile);
      this.say(`${w.name} ersteigert ${TILES[a.tile].name} für ${a.bid} €.`, w.id);
    } else this.say(`Niemand will ${TILES[a.tile].name}.`);
    this.advance();
  }
  take(p, i) {
    this.tiles[i].owner = p.id;
    this.emit('buy', { p: p.id, tile: i });
    const g = TILES[i].group;
    if (g && this.ownsGroup(p.id, g)) {
      this.emit('note', { text: `${p.name} gehört jetzt komplett: ${GROUPS[g].name}!` });
    }
  }

  // ---------- Handel ----------
  tradable(pid, i) {
    if (!int(i, 0, TILES.length - 1) || this.tiles[i].owner !== pid) return false;
    const g = TILES[i].group;
    return !g || groupTiles(g).every((j) => this.tiles[j].level === 0);
  }
  tradeValid(t) {
    const a = this.player(t.from), b = this.player(t.to);
    return a && b && !a.broke && !b.broke && a.money >= t.give.money && b.money >= t.get.money
      && t.give.tiles.every((i) => this.tradable(a.id, i)) && t.get.tiles.every((i) => this.tradable(b.id, i));
  }

  buildable(pid, i) {
    const t = TILES[i], s = this.tiles[i];
    if (t.type !== 'prop' || s.owner !== pid || s.pawned || s.level >= 4) return false;
    if (!this.classic) return s.level < 2 ? this.ownedInGroup(pid, t.group) >= 2 : this.ownsGroup(pid, t.group);
    // Klassisch: ganzes Viertel, nichts verpfändet, gleichmäßig bauen
    return groupTiles(t.group).every((j) => this.tiles[j].owner === pid && !this.tiles[j].pawned && this.tiles[j].level >= s.level);
  }
  sellable(pid, i) {
    const t = TILES[i], s = this.tiles[i];
    return !!s && s.owner === pid && s.level > 0 && (!this.classic || groupTiles(t.group).every((j) => this.tiles[j].level <= s.level));
  }
  pawnable(pid, i) {
    const s = this.tiles[i], g = TILES[i]?.group;
    return !!s && s.owner === pid && !s.pawned && s.level === 0 && (!this.classic || !g || groupTiles(g).every((j) => this.tiles[j].level === 0));
  }

  view(pid) {
    return {
      players: this.players.map((p) => ({
        ...p, worth: Math.round(this.netWorth(p)), itemCount: p.items.length, items: p.id === pid ? p.items : undefined,
      })),
      tiles: this.tiles.map((s, i) => ({
        ...s, rent: TILES[i].price ? this.rent(i) : undefined,
        can: s.owner === pid ? {
          build: this.buildable(pid, i) ? this.upgradeCost(i) : 0, sell: this.sellable(pid, i), pawn: this.pawnable(pid, i), trade: this.tradable(pid, i), redeem: this.redeemCost(i),
        } : undefined,
        tradable: s.owner !== null && this.tradable(s.owner, i),
      })),
      cur: this.cur.id, phase: this.phase, round: this.round, maxRounds: this.settings.rounds,
      pot: this.pot, turn: this.turn, pigeon: this.pigeon, event: this.event, winner: this.winner, log: this.log.slice(-50),
      auction: this.auction && { ...this.auction, left: Math.max(0, this.auction.endsAt - this.now()) },
      trades: this.trades.filter((t) => t.from === pid || t.to === pid),
    };
  }
}

const side = (s) => {
  need(s && int(s.money, 0, 1e6) && Array.isArray(s.tiles) && s.tiles.length <= TILES.length, 'Ungültiges Angebot.');
  return { money: s.money, tiles: [...new Set(s.tiles)] };
};
const NOT_AUCTION = ['roll', 'buy', 'metro', 'debt', 'end'];

const ACTIONS = {
  roll: { turn: true, phases: ['roll'], run(g, p) {
    const d = [g.die(), g.die()], dbl = d[0] === d[1];
    g.turn.dice = d;
    g.emit('dice', { p: p.id, d });
    if (p.stuck > 0) {
      if (dbl) {
        p.stuck = 0;
        g.say(`Pasch! ${p.name} ist frei.`, p.id);
        g.walk(p, d[0] + d[1]);
      } else {
        p.stuck--;
        g.say(p.stuck ? `${p.name} bleibt im Gefängnis. Noch ${p.stuck} ${p.stuck === 1 ? 'Versuch' : 'Versuche'}.` : `${p.name} hat die Strafe abgesessen und ist nächste Runde frei.`, p.id);
      }
      return g.advance();
    }
    if (dbl && ++g.turn.doubles === 3) {
      g.say(`Dritter Pasch in Folge. Das sieht nach Betrug aus.`, p.id);
      g.arrest(p);
      return g.advance();
    }
    g.turn.again = dbl;
    g.walk(p, d[0] + d[1]);
    g.advance();
  } },
  bail: { turn: true, phases: ['roll'], run(g, p) {
    need(p.stuck > 0, 'Du sitzt gar nicht im Gefängnis.');
    need(p.money >= BAIL, 'Dafür reicht dein Geld nicht.');
    p.stuck = 0;
    g.charge(p, BAIL);
    g.say(`${p.name} zahlt ${BAIL} € Kaution.`, p.id);
  } },
  lawyer: { turn: true, phases: ['roll'], run(g, p) {
    need(p.stuck > 0, 'Du sitzt gar nicht im Gefängnis.');
    need(p.passes > 0, 'Du hast keine Anwaltskarte.');
    p.passes--;
    p.stuck = 0;
    g.say(`${p.name} kommt dank Anwalt sofort frei.`, p.id);
  } },
  buy: { turn: true, phases: ['buy'], run(g, p) {
    const i = g.turn.buy, price = TILES[i].price;
    need(p.money >= price, 'Dafür reicht dein Geld nicht.');
    g.turn.buy = null;
    g.money(p, -price);
    g.take(p, i);
    g.say(`${p.name} kauft ${TILES[i].name} für ${price} €.`, p.id);
    g.advance();
  } },
  pass: { turn: true, phases: ['buy'], run(g, p) {
    const i = g.turn.buy;
    g.turn.buy = null;
    if (g.settings.auctions) return g.startAuction(i);
    g.say(`${p.name} lässt ${TILES[i].name} links liegen.`, p.id);
    g.advance();
  } },
  bid: { phases: ['auction'], run(g, p, { amount }) {
    const a = g.auction;
    need(!a.passed.includes(p.id), 'Du bist schon ausgestiegen.');
    need(a.bidder !== p.id, 'Du bist bereits Höchstbietender.');
    need(int(amount, a.bid + 1, 1e6), 'Das Gebot ist zu niedrig.');
    need(p.money >= amount, 'So viel Geld hast du nicht.');
    a.bid = amount;
    a.bidder = p.id;
    a.endsAt = Math.max(a.endsAt, g.now() + BID_MS);
    g.emit('bid', { p: p.id, amt: amount });
  } },
  fold: { phases: ['auction'], run(g, p) {
    need(g.auction.bidder !== p.id, 'Als Höchstbietender kannst du nicht aussteigen.');
    if (!g.auction.passed.includes(p.id)) g.auction.passed.push(p.id);
  } },
  hop: { turn: true, phases: ['metro'], run(g, p, { to }) {
    g.turn.metro = false;
    if (to !== undefined && to !== null) {
      need(METROS.includes(to) && to !== p.pos, 'Dort hält die Métro nicht.');
      p.pos = to;
      g.emit('jump', { p: p.id, to });
      g.say(`${p.name} nimmt die Métro nach ${TILES[to].name}.`, p.id);
      g.land(p, { hopped: true });
    }
    g.advance();
  } },
  build: { turn: true, phases: ['roll', 'end'], run(g, p, { tile }) {
    need(int(tile, 0, TILES.length - 1) && g.buildable(p.id, tile), 'Hier kannst du nicht ausbauen.');
    const cost = g.upgradeCost(tile), s = g.tiles[tile];
    need(p.money >= cost, 'Dafür reicht dein Geld nicht.');
    s.level++;
    g.money(p, -cost);
    g.emit('build', { p: p.id, tile, level: s.level });
    g.say(`${p.name} eröffnet: ${LEVELS[s.level].name} in ${TILES[tile].name}.`, p.id);
  } },
  sell: { turn: true, phases: ['roll', 'end', 'debt', 'buy'], run(g, p, { tile }) {
    const s = g.tiles[tile];
    need(g.sellable(p.id, tile), 'Hier kannst du gerade nichts schließen. Im klassischen Spiel geht es gleichmäßig abwärts.');
    s.level--;
    g.money(p, Math.floor(TILES[tile].upgrade / 2));
    g.say(`${p.name} schließt ein Lokal in ${TILES[tile].name}.`, p.id);
    g.settle();
  } },
  pawn: { turn: true, phases: ['roll', 'end', 'debt', 'buy'], run(g, p, { tile }) {
    const s = g.tiles[tile];
    need(g.pawnable(p.id, tile), 'Das lässt sich nicht verpfänden. Schließ erst die Lokale im Viertel.');
    s.pawned = true;
    g.money(p, Math.floor(TILES[tile].price / 2));
    g.say(`${p.name} verpfändet ${TILES[tile].name}.`, p.id);
    g.settle();
  } },
  redeem: { turn: true, phases: ['roll', 'end'], run(g, p, { tile }) {
    const s = g.tiles[tile];
    need(s && s.owner === p.id && s.pawned, 'Das ist gar nicht verpfändet.');
    need(p.money >= g.redeemCost(tile), 'Dafür reicht dein Geld nicht.');
    g.money(p, -g.redeemCost(tile));
    s.pawned = false;
    g.say(`${p.name} löst ${TILES[tile].name} wieder aus.`, p.id);
  } },
  clean: { phases: ['roll', 'end', 'buy', 'metro'], run(g, p) {
    need(g.pigeon !== null && g.tiles[g.pigeon].owner === p.id, 'Bei dir sitzen keine Tauben.');
    need(p.money >= CLEANING, 'Dafür reicht dein Geld nicht.');
    g.money(p, -CLEANING);
    g.say(`${p.name} vertreibt die Tauben.`, p.id);
    g.movePigeon(null);
  } },
  item: { turn: true, phases: ['roll', 'end'], run(g, p, a) {
    const k = p.items.indexOf(a.item);
    need(k >= 0, 'Das hast du nicht in der Tasche.');
    if (a.item === 'scooter') {
      need(g.phase === 'roll' && !p.stuck, 'Der E-Scooter geht nur vor dem Würfeln und nicht im Gefängnis.');
      need(int(a.steps, 1, 6), 'Wähle 1 bis 6 Felder.');
    }
    if (a.item === 'crumbs') {
      need(int(a.tile, 0, TILES.length - 1) && g.tiles[a.tile].owner !== null, 'Dort wohnt niemand.');
      need(a.tile !== g.pigeon, 'Dort sitzen die Tauben schon.');
    }
    if (a.item === 'stink') {
      const q = g.player(a.player);
      need(q && q !== p && !q.broke, 'Wähle einen Mitspieler.');
    }
    if (a.item === 'espresso') need(!p.stuck, 'Im Gefängnis gibt es keinen Espresso.');
    p.items.splice(k, 1);
    g.emit('use', { p: p.id, item: a.item });
    g.say(`${p.name} benutzt: ${ITEMS[a.item].name}.`, p.id);
    if (a.item === 'espresso') { g.turn.extra++; if (g.phase === 'end') g.advance(); }
    else if (a.item === 'mime') p.shield = true;
    else if (a.item === 'crumbs') g.movePigeon(a.tile);
    else if (a.item === 'stink') g.player(a.player).stink = true;
    else if (a.item === 'strike') g.startEvent('strike', g.round + 1);
    else if (a.item === 'scooter') { g.walk(p, a.steps); g.advance(); }
  } },
  offer: { phases: NOT_AUCTION, run(g, p, a) {
    const t = { id: g.tradeSeq, from: p.id, to: a.to, give: side(a.give), get: side(a.get) };
    need(a.to !== p.id, 'Du kannst nicht mit dir selbst handeln.');
    need(t.give.money + t.get.money + t.give.tiles.length + t.get.tiles.length > 0, 'Das Angebot ist leer.');
    need(g.tradeValid(t), 'Dieses Angebot geht nicht auf.');
    g.trades = g.trades.filter((o) => !(o.from === t.from && o.to === t.to));
    g.tradeSeq++;
    p.offeredIn = g.round;
    g.trades.push(t);
    g.emit('offer', { p: p.id, to: t.to });
    g.say(`${p.name} macht ${g.player(t.to).name} ein Angebot.`, p.id);
  } },
  accept: { phases: NOT_AUCTION, run(g, p, { id }) {
    const t = g.trades.find((o) => o.id === id && o.to === p.id);
    need(t, 'Das Angebot gibt es nicht mehr.');
    g.trades = g.trades.filter((o) => o !== t);
    need(g.tradeValid(t), 'Das Angebot geht nicht mehr auf.');
    const a = g.player(t.from);
    g.money(a, t.get.money - t.give.money);
    g.money(p, t.give.money - t.get.money);
    t.give.tiles.forEach((i) => g.take(p, i));
    t.get.tiles.forEach((i) => g.take(a, i));
    g.emit('deal', { p: p.id, to: a.id });
    g.say(`Deal: ${a.name} und ${p.name} sind sich einig.`);
    g.settle();
  } },
  decline: { run(g, p, { id }) {
    const t = g.trades.find((o) => o.id === id && (o.to === p.id || o.from === p.id));
    need(t, 'Das Angebot gibt es nicht mehr.');
    g.trades = g.trades.filter((o) => o !== t);
    g.say(t.to === p.id ? `${p.name} lehnt das Angebot ab.` : `${p.name} zieht das Angebot zurück.`, p.id);
  } },
  bankrupt: { turn: true, phases: ['debt'], run(g, p) { g.goBroke(p, g.turn.debt.to); } },
  surrender: { phases: NOT_AUCTION, run(g, p) { g.goBroke(p, g.cur === p ? g.turn.debt?.to : null); } },
  end: { turn: true, phases: ['end'], run(g) { g.nextTurn(); } },
};
