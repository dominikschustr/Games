import test from 'node:test';
import assert from 'node:assert/strict';
import { Game, RuleError, SALARY } from '../server/engine.js';
import { decide } from '../server/bot.js';
import { TILES, JAM, groupTiles, layout, STAGE } from '../shared/board.js';

const rng = (seed) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 2 ** 32; };
const mk = (n = 2, settings = {}, seed = 1) => {
  const clock = { t: 0 };
  const g = new Game(Array.from({ length: n }, (_, i) => ({ id: `p${i}`, name: `P${i}`, char: 'krone', bot: i > 0 })), { classic: false, ...settings }, { random: rng(seed), now: () => clock.t });
  g.clock = clock;
  return g;
};
const dice = (g, ...v) => { g.die = () => v.shift(); };
const own = (g, pid, ...ids) => ids.forEach((i) => { g.tiles[i].owner = pid; });
const broken = (fn) => assert.throws(fn, RuleError);

test('Brett: 32 Felder, die sich nicht überlappen', () => {
  assert.equal(TILES.length, 32);
  const p = layout();
  for (let i = 0; i < 32; i++) for (let j = i + 1; j < 32; j++) {
    assert.ok(Math.abs(p[i].x - p[j].x) >= STAGE.tw || Math.abs(p[i].y - p[j].y) >= STAGE.th, `${i}/${j}`);
  }
});

test('Kaufen, Miete zahlen, doppelte Miete im ganzen Viertel', () => {
  const g = mk();
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  assert.equal(g.phase, 'buy');
  g.act('p0', { type: 'buy' });
  assert.equal(g.tiles[3].owner, 'p0');
  assert.equal(g.players[0].money, 1200 - 70);
  g.act('p0', { type: 'end' });
  dice(g, 2, 1);
  g.act('p1', { type: 'roll' });
  assert.equal(g.players[1].money, 1200 - TILES[3].base);
  own(g, 'p0', 1, 4);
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

test('Pasch gibt Extrawurf, dritter Pasch führt in den Kreisel', () => {
  const g = mk();
  g.settings.auctions = false;
  dice(g, 1, 1, 1, 1, 2, 2);
  g.land = () => {};
  g.act('p0', { type: 'roll' });
  assert.equal(g.phase, 'roll');
  g.act('p0', { type: 'roll' });
  g.act('p0', { type: 'roll' });
  assert.equal(g.players[0].pos, JAM);
  assert.equal(g.phase, 'end');
});

test('Kreisel: Taxi befreit, sonst höchstens zwei Fehlversuche', () => {
  const g = mk();
  const p = g.players[0];
  p.pos = JAM; p.stuck = 2;
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  assert.deepEqual([p.stuck, p.pos, g.phase], [1, JAM, 'end']);
  g.idx = 0; g.phase = 'roll';
  g.act('p0', { type: 'taxi' });
  assert.equal(p.stuck, 0);
  assert.equal(g.phase, 'roll');
});

test('Gehalt beim Überqueren des Bahnhofs', () => {
  const g = mk();
  g.players[0].pos = 30;
  dice(g, 1, 2);
  g.act('p0', { type: 'roll' });
  assert.equal(g.players[0].money, 1200 + SALARY);
});

test('Ausbau: zwei Karten für Stufe 2, alle drei für mehr', () => {
  const g = mk();
  const [a, b, c] = groupTiles('szene');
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
  own(g, 'p1', 31); own(g, 'p0', 28);
  p.pos = 28; p.money = 10;
  g.walk(p, 3); g.advance();
  assert.equal(g.phase, 'debt');
  broken(() => g.act('p0', { type: 'end' }));
  g.act('p0', { type: 'pawn', tile: 28 });
  assert.equal(g.phase, 'end');
  assert.equal(p.money, 10 + 175 - TILES[31].base);
  g.phase = 'roll'; p.money = 0; p.pos = 28;
  g.walk(p, 3); g.advance();
  g.act('p0', { type: 'bankrupt' });
  assert.equal(p.broke, true);
  assert.equal(g.tiles[28].owner, 'p1');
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
  own(g, 'p0', 1); own(g, 'p1', 7);
  const offer = (give, get) => g.act('p0', { type: 'offer', to: 'p1', give, get });
  broken(() => offer({ money: -50, tiles: [] }, { money: 0, tiles: [] }));
  broken(() => offer({ money: 0, tiles: [7] }, { money: 0, tiles: [] }));
  broken(() => offer({ money: 9999, tiles: [] }, { money: 0, tiles: [] }));
  offer({ money: 100, tiles: [1] }, { money: 0, tiles: [7, 7] });
  const id = g.trades[0].id;
  broken(() => g.act('p0', { type: 'accept', id }));
  g.act('p1', { type: 'accept', id });
  assert.deepEqual([g.tiles[1].owner, g.tiles[7].owner], ['p1', 'p0']);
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
  const [a, b, c] = groupTiles('szene'), act = (type, tile) => g.act('p0', { type, tile });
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

test('Klassisch: keine Taube, Ereignisse, Gegenstände oder Umstiege', () => {
  const g = mk(2, { classic: true, rounds: 0 });
  own(g, 'p1', 1);
  for (let i = 0; i < 12; i++) g.newRound();
  assert.deepEqual([g.pigeon, g.event], [null, null]);
  const p = g.players[0];
  p.pos = 9; g.land(p);
  assert.deepEqual([p.items.length, p.money], [0, 1250]);
  p.pos = 5; g.land(p);
  assert.equal(g.turn.metro, false);
  own(g, 'p1', 11); g.turn.dice = [3, 4];
  assert.equal(g.rent(11), 56);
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
