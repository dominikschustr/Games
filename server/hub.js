// Nachrichten eines Spielers an den passenden Raum geben. Läuft im Node-Server und im Browser des Gastgebers.
import { cleanName } from './room.js';

const ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';
export const newCode = () => Array.from({ length: 5 }, () => ALPHABET[Math.floor(Math.random() * ALPHABET.length)]).join('');
export const MAX_MESSAGE = 8 * 1024;
export const BUDGET = 40;

/** create() liefert einen neuen Raum oder null, find(code) einen bestehenden. */
export function onMessage(ws, raw, { create, find }) {
  ws.budget ??= BUDGET;
  if (ws.budget-- <= 0 || raw.length > MAX_MESSAGE) return;
  const fail = (text, fatal = false) => ws.send(JSON.stringify({ t: 'error', text, fatal }));
  let m;
  try { m = JSON.parse(raw); } catch { return; }
  if (!m || typeof m !== 'object') return;
  try {
    if (m.t === 'create' || m.t === 'join') {
      if (ws.room) return;
      const room = m.t === 'create' ? create() : find(String(m.code || '').toLowerCase());
      if (!room) return m.t === 'create' ? fail('Paris ist gerade voll. Versuch es später noch einmal.') : fail('Diesen Raum gibt es nicht (mehr).', true);
      const err = room.join(ws, { name: cleanName(m.name), char: m.char, token: m.token, rejoin: !!m.rejoin });
      if (err) fail(err, !!m.rejoin);
    } else if (ws.room) ws.room.handle(ws, m);
  } catch (e) {
    console.error(e);
    fail('Da ist etwas schiefgelaufen.');
  }
}
