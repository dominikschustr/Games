import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';
import { onMessage } from '../server/hub.js';

const sock = () => ({ out: [], send(raw) { this.out.push(JSON.parse(raw)); }, close() {}, last(t) { return this.out.filter((m) => m.t === t).at(-1); } });

test('Ein Raum lässt sich nach dem Neuladen mit demselben Spielstand fortsetzen', () => {
  const a = sock(), b = sock(), room = new Room('abcde');
  const access = { create: () => room, find: (c) => (c === room.code ? room : null) };
  const say = (ws, m, acc = access) => onMessage(ws, JSON.stringify(m), acc);
  say(a, { t: 'create', name: 'Anna' }); say(b, { t: 'join', code: 'ABCDE', name: 'Ben' });
  say(a, { t: 'start' });
  const who = room.game.cur.id === a.last('joined').id ? a : b;
  say(who, { t: 'act', a: { type: 'roll' } });
  const saved = JSON.parse(JSON.stringify(room.snapshot()));
  room.close();

  const again = Room.restore(saved), acc2 = { create: () => null, find: () => again }, a2 = sock();
  say(a2, { t: 'join', code: 'abcde', token: a.last('joined').token, rejoin: true }, acc2);
  again.close();
  assert.equal(a2.last('joined').id, a.last('joined').id);
  assert.deepEqual(a2.last('state').game.players.map((p) => [p.name, p.money, p.pos]), saved.game.players.map((p) => [p.name, p.money, p.pos]));
  assert.equal(typeof again.game.random, 'function');
  assert.ok(again.game.die() >= 1);
});

test('Nach einer Änderung am Brett geht es in der Lobby weiter statt mit einem falschen Spielstand', () => {
  const room = new Room('abcde'), a = sock();
  onMessage(a, '{"t":"create","name":"Anna"}', { create: () => room });
  onMessage(a, '{"t":"bot"}', {}); onMessage(a, '{"t":"start"}', {});
  const again = Room.restore({ ...JSON.parse(JSON.stringify(room.snapshot())), board: 'alt' });
  room.close(); again.close();
  assert.equal(again.game, null);
  assert.equal(again.seats.length, 2);
});

test('Zu große, kaputte und zu viele Nachrichten werden ignoriert', () => {
  const ws = sock(), none = { create: () => null, find: () => null };
  onMessage(ws, 'x'.repeat(9000), none); onMessage(ws, '{kaputt', none); onMessage(ws, 'null', none);
  assert.equal(ws.out.length, 0);
  for (let i = 0; i < 100; i++) onMessage(ws, '{"t":"join","code":"zzzzz"}', none);
  assert.ok(ws.out.length <= 40);
});
