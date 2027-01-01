import test from 'node:test';
import assert from 'node:assert/strict';
import { Game } from '../server/engine.js';
import { decide } from '../server/bot.js';
import { groupTiles } from '../shared/board.js';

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
