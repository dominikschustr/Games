import test from 'node:test';
import assert from 'node:assert/strict';
import { DECKS } from '../server/cards.js';
import { Game, RuleError, SALARY } from '../server/engine.js';
import { decide } from '../server/bot.js';
import { TILES, JAIL, groupTiles, layout, STAGE, tallStage } from '../shared/board.js';

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const mk = (n = 2, settings = {}, seed = 1) => {
  const clock = { t: 0 };
  const g = new Game(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, char: 'koenig', bot: i > 0 })), { classic: false, money: 1200, ...settings }, { random: rng(seed), now: () => clock.t });
  g.clock = clock;
  return g;
};
const dice = (g, ...v) => { g.die = () => v.shift(); };
const own = (g, pid, ...ids) => ids.forEach((i) => { g.tiles[i].owner = pid; });
const broken = (fn) => assert.throws(fn, RuleError);

test('Brett: Ecken klassisch, Lauf im Uhrzeigersinn ab oben links', () => {
  assert.deepEqual([0, 10, 20, 30].map((i) => TILES[i].type), ['start', 'jail', 'park', 'police']);
  for (const g of [STAGE, tallStage(375, 540)]) {
    const p = layout(g), right = (i) => p[i].x > g.w / 2, low = (i) => p[i].y > g.h / 2;
    assert.deepEqual([0, 10, 20, 30].map((i) => [right(i), low(i)]), [[false, false], [true, false], [true, true], [false, true]]);
    assert.ok(p[1].x > p[0].x && p[11].y > p[10].y && p[21].x < p[20].x && p[31].y < p[30].y);
  }
});

test('Brett: 40 Felder, die sich nicht überlappen', () => {
  assert.equal(TILES.length, 40);
  for (const g of [STAGE, tallStage(375, 600)]) {
    const p = layout(g);
    for (let i = 0; i < 40; i++) for (let j = i + 1; j < 40; j++) {
      assert.ok(Math.abs(p[i].x - p[j].x) >= (p[i].tw + p[j].tw) / 2 || Math.abs(p[i].y - p[j].y) >= (p[i].th + p[j].th) / 2, `${i}/${j}`);
    }
  }
});

test('Kaufen, Miete zahlen, doppelte Miete im ganzen Viertel', () => {
  const g = mk();
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  assert.equal(g.phase, 'buy');
  g.act('p0', { type: 'buy' });
  assert.equal(g.tiles[3].owner, 'p0');
  assert.equal(g.players[0].money, 1200 - TILES[3].price);
  g.act('p0', { type: 'end' });
  dice(g, 2, 1);
  g.act('p1', { type: 'roll' });
  assert.equal(g.players[1].money, 1200 - TILES[3].base);
  own(g, 'p0', 1);
  assert.equal(g.rent(3), TILES[3].base * 2);
});

test('Nur wer dran ist, darf handeln; unbekannte Aktionen werden abgewiesen', () => {
  const g = mk();
  broken(() => g.act('p1', { type: 'roll' }));
  broken(() => g.act('p0', { type: 'end' }));
  broken(() => g.act('p0', { type: 'constructor' }));
  broken(() => g.act('p0', null));
  broken(() => g.act('fremd', { type: 'roll' }));
});

test('Pasch gibt Extrawurf, dritter Pasch führt ins Gefängnis', () => {
  const g = mk();
  g.settings.auctions = false;
  dice(g, 1, 1, 1, 1, 2, 2);
  g.land = () => {};
  g.act('p0', { type: 'roll' });
  assert.equal(g.phase, 'roll');
  g.act('p0', { type: 'roll' });
  g.act('p0', { type: 'roll' });
  assert.equal(g.players[0].pos, JAIL);
  assert.equal(g.phase, 'end');
});

test('Gefängnis: Kaution, Anwalt, Pasch oder drei Versuche', () => {
  const g = mk(), p = g.players[0];
  const again = () => { g.idx = 0; g.phase = 'roll'; };
  g.arrest(p);
  for (const left of [2, 1, 0]) {
    dice(g, 1, 2);
    g.act('p0', { type: 'roll' });
    assert.deepEqual([p.stuck, p.pos, g.phase], [left, JAIL, 'end']);
    again();
  }
  g.arrest(p);
  g.act('p0', { type: 'bail' });
  assert.deepEqual([p.stuck, p.money, g.pot, g.phase], [0, 1150, 50, 'roll']);
  g.arrest(p);
  broken(() => g.act('p0', { type: 'lawyer' }));
  p.passes = 1;
  g.act('p0', { type: 'lawyer' });
  assert.deepEqual([p.stuck, p.passes], [0, 0]);
  g.arrest(p);
  g.land = () => {};
  dice(g, 2, 2);
  g.act('p0', { type: 'roll' });
  assert.deepEqual([p.stuck, p.pos, g.phase], [0, JAIL + 4, 'end']);
});

test('Razzia verhaftet, Landen im Gefängnis ist nur Besuch', () => {
  const g = mk(), p = g.players[0], at = (type) => TILES.findIndex((t) => t.type === type);
  p.pos = JAIL; g.land(p);
  assert.equal(p.stuck, 0);
  p.pos = at('police'); g.land(p);
  assert.deepEqual([p.stuck, p.pos], [3, JAIL]);
});

test('Sechs Ereignisfelder an den klassischen Plätzen, jede Karte sagt, was passiert', () => {
  assert.deepEqual(TILES.filter((t) => t.type === 'card').map((t) => t.id), [2, 7, 17, 22, 33, 36]);
  for (const c of Object.values(DECKS).flat()) assert.ok(c.title && c.text && c.fx, c.title);
});

test('Ereignisfelder: jedes hat einen eigenen Stapel, jede Karte läuft durch', () => {
  const fields = TILES.filter((t) => t.type === 'card');
  assert.deepEqual(fields.map((t) => t.deck).sort(), Object.keys(DECKS).sort());
  for (const t of fields) for (const classic of [true, false]) {
    const want = DECKS[t.deck].filter((c) => !classic || !c.chaos).map((c) => c.title).sort(), seen = [];
    const g = mk(2, { classic }), p = g.players[0];
    for (const _ of want) {
      const log = [], emit = g.emit;
      g.emit = function (k, d) { if (k === 'card') log.push(d); return emit.call(this, k, d); };
      p.pos = t.id; p.stuck = 0; p.money = 1200; g.turn.debt = null; g.turn.buy = null;
      const land = g.land; g.land = () => {};
      g.drawCard(p);
      g.land = land; g.emit = emit;
      seen.push(log[0].title);
    }
    assert.deepEqual(seen.sort(), want, t.name);
  }
});

test('Besondere Karten: Platztausch, noch ein Wurf, Umverteilung, Topf', () => {
  const g = mk(3, { classic: true }), [p, q, r] = g.players;
  const play = (deck, title) => DECKS[deck].find((c) => c.title === title).run(g, p);
  p.pos = 2; q.pos = 30; r.stuck = 2; r.pos = JAIL;
  play('metro', 'Zwei Türen, zwei Züge');
  assert.deepEqual([p.pos, q.pos, r.pos], [30, 2, JAIL]);
  play('metro', 'Der Sitz ist noch warm'); assert.equal(g.turn.extra, 1);
  q.money = 1500; r.money = 300; p.money = 1000;
  play('juillet', 'Liberté, Égalité, Portemonnaie'); assert.deepEqual([p.money, q.money, r.money], [1000, 1400, 400]);
  play('markt', 'Fremdes Familiensilber'); assert.deepEqual([p.money, q.money], [1060, 1340]);
  r.money = 10; g.pot = 0;
  play('markt', 'Die Drehorgel'); assert.deepEqual([p.money, q.money, r.money, g.pot], [1035, 1315, 0, 60]);
  play('juillet', 'Spendenbox am falschen Tisch'); assert.deepEqual([p.money, g.pot], [1065, 30]);
  play('mode', 'Buffet mit einer Olive'); assert.deepEqual([p.stink, q.stink], [false, true]);
});

test('Karten: keine doppelten Titel, kurz genug fürs Handy', () => {
  const all = Object.values(DECKS).flat(), titles = all.map((c) => c.title);
  assert.equal(new Set(titles).size, titles.length);
  for (const c of all) assert.ok(c.title.length <= 34 && c.text.length <= 105 && c.fx.length <= 46, c.title);
  for (const d of Object.values(DECKS)) assert.ok(d.length >= 14);
});

test('Ereigniskarten schicken zu den richtigen Orten', () => {
  const g = mk(), p = g.players[0], at = (n) => TILES.findIndex((t) => t.name === n);
  const play = (deck, title, from) => { p.pos = from; DECKS[deck].find((c) => c.title === title).run(g, p); return TILES[p.pos].name; };
  g.land = () => {};
  assert.equal(play('museum', 'Die Mona Lisa zwinkert', at('Nacht der Museen')), 'Louvre');
  assert.equal(play('juillet', 'Falsch abgebogen', at('14. Juli')), 'Champs-Élysées');
  assert.equal(play('metro', 'Nur kurz umsteigen', at('Métro-Chaos')), 'République');
  assert.equal(play('seine', 'Bateau Mouche', at('Seine-Boot')), 'Eiffelturm');
  assert.equal(play('mode', 'Einladung zur Schau', at('Fashion Week')), 'Fondation Louis Vuitton');
});

test('Strafen füllen den Topf, der Park zahlt ihn aus', () => {
  const g = mk(), p = g.players[0], at = (type) => TILES.findIndex((t) => t.type === type);
  p.pos = at('ticket'); g.land(p);
  assert.deepEqual([p.money, g.pot], [1080, 120]);
  p.pos = at('park'); g.land(p);
  assert.deepEqual([p.money, g.pot], [1200, 0]);
});

test('Luxussteuer kostet fest 100 € und füllt den Topf', () => {
  const g = mk(), p = g.players[0];
  p.pos = 38; g.land(p);
  assert.deepEqual([TILES[38].name, p.money, g.pot], ['Luxussteuer', 1100, 100]);
});

test('Gehalt beim Überqueren des Bahnhofs', () => {
  const g = mk();
  g.players[0].pos = 38;
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  assert.equal(g.players[0].money, 1200 + SALARY);
});

test('Ausbau: zwei Karten für Stufe 2, alle drei für mehr', () => {
  const g = mk();
  const [a, b, c] = groupTiles('genuss');
  own(g, 'p0', a);
  broken(() => g.act('p0', { type: 'build', tile: a }));
  own(g, 'p0', b);
  g.act('p0', { type: 'build', tile: a });
  g.act('p0', { type: 'build', tile: a });
  broken(() => g.act('p0', { type: 'build', tile: a }));
  own(g, 'p0', c);
  g.act('p0', { type: 'build', tile: a });
  assert.equal(g.rent(a), TILES[a].base * 16);
});

test('Schulden: Verpfänden bezahlt automatisch, sonst Pleite und Erbe', () => {
  const g = mk(3);
  const p = g.players[0];
  own(g, 'p1', 39); own(g, 'p0', 37);
  p.pos = 37; p.money = 10;
  g.walk(p, 2); g.advance();
  assert.equal(g.phase, 'debt');
  broken(() => g.act('p0', { type: 'end' }));
  g.act('p0', { type: 'pawn', tile: 37 });
  assert.equal(g.phase, 'end');
  assert.equal(p.money, 10 + 185 - TILES[39].base);
  g.phase = 'roll'; p.money = 0; p.pos = 37;
  g.walk(p, 2); g.advance();
  g.act('p0', { type: 'bankrupt' });
  assert.equal(p.broke, true);
  assert.equal(g.tiles[37].owner, 'p1');
  assert.equal(g.cur.id, 'p1');
});

test('Auktion: Höchstgebot gewinnt', () => {
  const g = mk(3);
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  g.act('p0', { type: 'pass' });
  g.act('p1', { type: 'bid', amount: 30 });
  broken(() => g.act('p2', { type: 'bid', amount: 30 }));
  broken(() => g.act('p2', { type: 'bid', amount: 99999 }));
  broken(() => g.act('p1', { type: 'fold' }));
  g.act('p2', { type: 'bid', amount: 45 });
  assert.equal(g.auctionOver(), false);
  g.clock.t += 20000;
  assert.equal(g.auctionOver(), true);
  g.endAuction();
  assert.equal(g.tiles[3].owner, 'p2');
  assert.equal(g.players[2].money, 1155);
});

test('Handel tauscht Geld und Karten, ungültige Angebote scheitern', () => {
  const g = mk();
  own(g, 'p0', 1); own(g, 'p1', 8);
  const offer = (give, get) => g.act('p0', { type: 'offer', to: 'p1', give, get });
  broken(() => offer({ money: -50, tiles: [] }, { money: 0, tiles: [] }));
  broken(() => offer({ money: 0, tiles: [8] }, { money: 0, tiles: [] }));
  broken(() => offer({ money: 9999, tiles: [] }, { money: 0, tiles: [] }));
  offer({ money: 100, tiles: [1] }, { money: 0, tiles: [8, 8] });
  const id = g.trades[0].id;
  broken(() => g.act('p0', { type: 'accept', id }));
  g.act('p1', { type: 'accept', id });
  assert.deepEqual([g.tiles[1].owner, g.tiles[8].owner], ['p1', 'p0']);
  assert.deepEqual(g.players.map((p) => p.money), [1100, 1300]);
});

test('Taube und Pantomime verhindern Miete, Käse verdoppelt sie', () => {
  const g = mk();
  const p = g.players[0];
  own(g, 'p1', 31);
  p.pos = 31;
  g.pigeon = 31; g.land(p); assert.equal(p.money, 1200);
  g.pigeon = null; p.shield = true; g.land(p); assert.equal(p.money, 1200);
  p.stink = true; g.land(p); assert.equal(p.money, 1200 - 2 * TILES[31].base);
});

test('Gegenstände der Mitspieler bleiben geheim', () => {
  const g = mk();
  g.players[1].items = ['mime'];
  const v = g.view('p0');
  assert.equal(v.players[1].items, undefined);
  assert.equal(v.players[1].itemCount, 1);
});

test('Klassisch: ganzes Viertel nötig, gleichmäßig bauen und abreißen', () => {
  const g = mk(2, { classic: true });
  const [a, b, c] = groupTiles('genuss'), act = (type, tile) => g.act('p0', { type, tile });
  own(g, 'p0', a, b);
  broken(() => act('build', a));
  own(g, 'p0', c);
  act('build', a);
  broken(() => act('build', a));
  broken(() => act('pawn', b));
  act('build', b); act('build', c); act('build', a);
  broken(() => act('sell', b));
  act('sell', a);
});

test('Zweiergruppen: erste und letzte Gruppe sind mit zwei Orten komplett', () => {
  for (const group of ['szene', 'luxus']) {
    const g = mk(2, { classic: true }), ids = groupTiles(group), [a, b] = ids;
    assert.equal(ids.length, 2);
    own(g, 'p0', a);
    broken(() => g.act('p0', { type: 'build', tile: a }));
    assert.equal(g.rent(a), TILES[a].base);
    own(g, 'p0', b);
    assert.equal(g.rent(a), TILES[a].base * 2);
    for (const i of [a, b, a, b, a, b, a, b]) { g.players[0].money = 2000; g.act('p0', { type: 'build', tile: i }); }
    assert.deepEqual([g.tiles[a].level, g.tiles[b].level], [4, 4]);
  }
});

test('Klassisch: keine Taube, Ereignisse, Gegenstände oder Umstiege', () => {
  const g = mk(2, { classic: true, rounds: 0 });
  own(g, 'p1', 1);
  for (let i = 0; i < 12; i++) g.newRound();
  assert.deepEqual([g.pigeon, g.event], [null, null]);
  const p = g.players[0];
  for (const t of TILES.filter((x) => x.type === 'card')) for (let i = 0; i < 9; i++) { p.pos = t.id; p.stuck = 0; p.money = 1200; g.turn.debt = null; g.drawCard(p); }
  assert.deepEqual([p.items.length, g.pigeon, g.event], [0, null, null]);
  p.stuck = 0; g.turn.buy = null;
  p.pos = 5; g.land(p);
  assert.equal(g.turn.metro, false);
  own(g, 'p1', 12); g.turn.dice = [3, 4];
  assert.equal(g.rent(12), 56);
});

test('400 komplette Partien laufen ohne Fehler bis zum Ende', () => {
  let rounds = 0, byBroke = 0;
  for (let s = 1; s <= 400; s++) {
    const g = mk(2 + (s % 7), { rounds: s % 4 ? 25 : 200, auctions: s % 5 !== 0, classic: s % 2 === 0 }, s * 7919);
    let steps = 0;
    while (g.phase !== 'over') {
      assert.ok(++steps < 60000, `Partie ${s} hängt in Phase ${g.phase}`);
      if (g.auction && g.auctionOver()) { g.endAuction(); continue; }
      let acted = false;
      for (const p of [g.cur, ...g.alive]) { const a = decide(g, p.id); if (a) { g.act(p.id, a); acted = true; break; } }
      if (!acted) g.clock.t += 1000;
      for (const p of g.players) assert.ok(Number.isInteger(p.money) && p.money >= 0, `Geld ${p.money}`);
      g.tiles.forEach((t) => assert.ok(t.owner === null || !g.player(t.owner).broke));
    }
    rounds += g.round; if (g.alive.length === 1) byBroke++;
    assert.ok(g.winner);
  }
  console.log(`Schnitt ${(rounds / 400).toFixed(1)} Runden, ${byBroke} durch Pleite entschieden`);
});
