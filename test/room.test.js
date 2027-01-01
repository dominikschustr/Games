import test from 'node:test';
import assert from 'node:assert/strict';
import { Room } from '../server/room.js';

const fake = () => ({ out: [], send(s) { this.out.push(JSON.parse(s)); }, close() {}, last(t) { return this.out.filter((m) => m.t === t).at(-1); } });
const setup = () => {
  const r = new Room('abcde'), a = fake(), b = fake();
  r.join(a, { name: 'A', char: 'koenig' });
  r.join(b, { name: 'A', char: 'koenig' });
  return { r, a, b };
};

test('Gleicher Name und gleiche Figur werden aufgelöst', () => {
  const { r } = setup();
  assert.notEqual(r.seats[0].name, r.seats[1].name);
  assert.notEqual(r.seats[0].char, r.seats[1].char);
  r.close();
});

test('Nur der Gastgeber startet; Nachzügler kommen nicht mehr rein', () => {
  const { r, a, b } = setup();
  r.handle(b, { t: 'start' });
  assert.equal(r.game, null);
  r.handle(a, { t: 'start' });
  assert.ok(r.game);
  assert.match(r.join(fake(), { name: 'C' }), /läuft schon/);
  r.close();
});

test('Wiederverbinden mit Token holt den Platz zurück, falsches Token nicht', () => {
  const { r, a, b } = setup();
  r.handle(a, { t: 'start' });
  const { token, id } = b.last('joined');
  r.disconnect(b);
  assert.equal(a.last('state').seats.find((s) => s.id === id).online, false);
  assert.ok(r.join(fake(), { token: 'falsch', rejoin: true }));
  const again = fake();
  assert.equal(r.join(again, { token, rejoin: true }), null);
  assert.equal(again.last('joined').id, id);
  assert.ok(again.last('state').game);
  r.close();
});

test('Autopilot übernimmt erst nach der Schonfrist', () => {
  const { r, a, b } = setup();
  r.handle(a, { t: 'start' });
  const id = b.seat.id;
  r.disconnect(b);
  assert.equal(r.autopilot(id), false);
  r.seats[1].goneAt -= 21_000;
  assert.equal(r.autopilot(id), true);
  r.close();
});

test('Tokens und fremde Gegenstände gehen nie an andere', () => {
  const { r, a, b } = setup();
  r.handle(a, { t: 'start' });
  r.game.player(b.seat.id).items.push('mime');
  r.broadcast();
  const raw = JSON.stringify(a.last('state'));
  assert.ok(!raw.includes(b.seat.token));
  assert.ok(!raw.includes('mime'));
  r.close();
});

test('Aufgeben beendet das Duell, danach ist eine neue Partie möglich', () => {
  const { r, a, b } = setup();
  r.handle(a, { t: 'start' });
  r.handle(b, { t: 'leave' });
  assert.equal(r.game.phase, 'over');
  assert.equal(r.game.winner, a.seat.id);
  r.handle(a, { t: 'again' });
  assert.equal(r.game, null);
  r.close();
});
