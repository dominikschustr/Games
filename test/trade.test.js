import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { decide } from '../server/bot.js';
import { TILES, groupTiles } from '../shared/board.js';
import { suggest, fairMoney } from '../shared/trade.js';

const mk = () => new Game([{ id: 'a', name: 'A' }, { id: 'b', name: 'B', bot: true }], {});

test('Handeln geht auch, wenn man nicht am Zug ist; Gegenangebot ersetzt das alte', () => {
  const g = mk();
  g.tiles[31].owner = 'a';
  assert.equal(g.cur.id, 'a');
  g.act('b', { type: 'offer', to: 'a', give: { money: 300, tiles: [] }, get: { money: 0, tiles: [31] } });
  const id = g.trades[0].id;
  g.act('a', { type: 'decline', id });
  g.act('a', { type: 'offer', to: 'b', give: { money: 0, tiles: [31] }, get: { money: 450, tiles: [] } });
  assert.equal(g.trades.length, 1);
  g.act('b', { type: 'accept', id: g.trades[0].id });
  assert.equal(g.tiles[31].owner, 'b');
  assert.equal(g.player('a').money, 1950);
});

test('Computergegner bietet für den fehlenden Ort, aber nicht jede Runde', () => {
  const g = mk(), [x, y, z] = groupTiles('genuss');
  g.tiles[x].owner = g.tiles[y].owner = 'b'; g.tiles[z].owner = 'a';
  g.idx = 1; g.phase = 'end';
  // Ausbau abwarten: klassisch braucht es die ganze Gruppe, also folgt direkt das Angebot
  const a = decide(g, 'b');
  assert.equal(a.type, 'offer');
  assert.deepEqual(a.get.tiles, [z]);
  g.act('b', a);
  assert.equal(decide(g, 'b').type, 'end');
});

const suggestible = (i) => !!TILES[i].price;
const three = (bots = false) => new Game(['a', 'b', 'c'].map((id) => ({ id, name: id, bot: bots && id !== 'a' })), {});
const give = (g, pid, ...ids) => ids.forEach((i) => { g.tiles[i].owner = pid; });

test('Vorschlag: Tausch, bei dem beide ihre Gruppe voll bekommen, steht ganz oben', () => {
  const g = three(), [x1, x2, x3] = groupTiles('genuss'), [y1, y2, y3] = groupTiles('nacht');
  give(g, 'a', x1, x2, y3); give(g, 'b', y1, y2, x3); give(g, 'c', 5);
  const [best] = suggest(g.view('a'), 'a');
  assert.equal(best.to, 'b');
  assert.deepEqual([best.give.tiles, best.get.tiles], [[y3], [x3]]);
  assert.deepEqual([best.me.full, best.you.full], [['genuss'], ['nacht']]);
  g.act('a', { type: 'offer', to: best.to, give: best.give, get: best.get });
  g.act('b', { type: 'accept', id: g.trades[0].id });
  assert.ok(g.ownsGroup('a', 'genuss') && g.ownsGroup('b', 'nacht'));
});

test('Vorschläge an Computergegner sind gültig und werden wirklich angenommen', () => {
  let seen = 0;
  for (let n = 1; n <= 150; n++) {
    const g = three(true); let r = n * 7919;
    const rnd = (k) => { r = (r * 48271) % 2147483647; return r % k; };
    g.tiles.forEach((t, i) => { if (g.tiles[i] && suggestible(i) && rnd(4)) { t.owner = ['a', 'b', 'c'][rnd(3)]; t.pawned = !rnd(8); } });
    g.players.forEach((p) => { p.money = rnd(1500); });
    for (const d of suggest(g.view('a'), 'a', { max: 9 })) {
      seen++;
      assert.ok(d.mine > 0 && d.theirs > 0);
      g.trades = [];
      g.act('a', { type: 'offer', to: d.to, give: d.give, get: d.get });
      assert.equal(decide(g, d.to).type, 'accept');
    }
  }
  assert.ok(seen > 100, `nur ${seen} Vorschläge`);
});

test('Keine Vorschläge, die eine ganze oder bebaute Gruppe zerreißen oder verschenken', () => {
  const g = three(), all = groupTiles('genuss'), [n1, n2, n3] = groupTiles('nacht');
  give(g, 'a', ...all, n3); give(g, 'b', n1, n2); g.tiles[all[0]].level = 1;
  const rich = suggest(g.view('a'), 'a', { max: 9 });
  assert.deepEqual(rich.map((d) => [d.give.tiles, d.get.tiles]), [[[], [n1, n2]]]);
  g.player('a').money = 50;
  const [sale] = suggest(g.view('a'), 'a');
  assert.deepEqual([sale.give.tiles, sale.get.tiles], [[n3], []]);
  assert.ok(sale.get.money > 0);
  assert.equal(fairMoney(g.view('a'), 'a', 'b', [], [], 0), null);
});
