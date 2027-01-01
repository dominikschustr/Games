// Bewertet Tauschgeschäfte und schlägt sinnvolle vor. Läuft im Browser (Vorschläge) und bei den Computergegnern.
// s: { players: [{ id, money, broke, bot }], tiles: [{ owner, pawned, tradable }] }
import { TILES, groupTiles } from './board.js';

const keyOf = (i) => TILES[i].group || TILES[i].type;
const SETS = {};
for (const t of TILES) if (t.price) (SETS[keyOf(t.id)] ??= []).push(t.id);
const isStreet = (k) => !!TILES[SETS[k][0]].group;
const count = (s, pid, k) => SETS[k].filter((i) => s.tiles[i].owner === pid).length;

/** Wert eines Ortes für jemanden: Je näher an der ganzen Gruppe, desto mehr. */
export const worth = (s, pid, i) => {
  const t = TILES[i];
  return t.group ? t.price * [1, 1.3, 1.8][groupTiles(t.group).filter((j) => j !== i && s.tiles[j].owner === pid).length] : t.price;
};
/** So entscheidet ein Computergegner über ein Angebot, das an ihn geht. */
export function botAccepts(s, { from, to, give, get }) {
  const value = (pid, list) => list.reduce((n, i) => n + worth(s, pid, i) * (s.tiles[i].pawned ? 0.5 : 1), 0);
  return give.money + value(to, give.tiles) >= (get.money + Math.max(value(to, get.tiles), value(from, get.tiles))) * 1.05;
}

// Wert aller Orte einer Gruppe zusammen: Die ganze Gruppe ist viel mehr wert als ihre Teile.
const bundle = (s, k, ids) => {
  const all = SETS[k].length, factor = ids.length === all ? (isStreet(k) ? 1.9 : k === 'metro' ? 1.3 : 1) : ids.length > 1 && k !== 'trap' ? 1.15 : 1;
  return factor * ids.reduce((n, i) => n + TILES[i].price * (s.tiles[i].pawned ? 0.5 : 1), 0);
};
/** Was sich für pid am Wert der Orte ändert, ohne Geld */
function gain(s, pid, out, into) {
  let n = 0;
  for (const k of new Set([...out, ...into].map(keyOf))) {
    const now = SETS[k].filter((i) => s.tiles[i].owner === pid);
    n += bundle(s, k, [...now.filter((i) => !out.includes(i)), ...into.filter((i) => keyOf(i) === k)]) - bundle(s, k, now);
  }
  return n;
}

const STEP = 10, MIN_GAIN = 20;
/**
 * Findet den Geldbetrag, bei dem beide etwa gleich viel gewinnen. Computergegner geben sich mit einem Drittel zufrieden. Positiv: me zahlt. null: kein fairer Betrag möglich.
 * keep: so viel Geld soll beiden mindestens bleiben.
 */
export function fairMoney(s, me, to, give, get, keep = 0) {
  const a = s.players.find((p) => p.id === me), b = s.players.find((p) => p.id === to);
  const mine = gain(s, me, give, get), theirs = gain(s, to, get, give);
  const max = Math.floor(Math.max(0, a.money - keep) / STEP) * STEP, min = -Math.floor(Math.max(0, b.money - keep) / STEP) * STEP;
  let m = Math.min(max, Math.max(min, Math.round((mine - (mine + theirs) * (b.bot ? 2 / 3 : 1 / 2)) / STEP) * STEP));
  const deal = () => ({ from: me, to, give: { money: Math.max(0, m), tiles: give }, get: { money: Math.max(0, -m), tiles: get } });
  if (b.bot) while (m < max && !botAccepts(s, deal())) m += STEP;
  if (b.bot && !botAccepts(s, deal())) return null;
  return mine - m >= MIN_GAIN && theirs + m >= MIN_GAIN ? { ...deal(), mine: mine - m, theirs: theirs + m } : null;
}

/** Gruppen, die pid durch den Tausch voll bekommt oder in denen er weiterkommt */
function progress(s, pid, out, into) {
  const full = [], more = [];
  for (const k of new Set(into.map(keyOf))) {
    if (k === 'trap') continue; // beide Wahrzeichen zusammen bringen keine höhere Miete
    const before = count(s, pid, k), now = before + into.filter((i) => keyOf(i) === k).length - out.filter((i) => keyOf(i) === k).length, all = SETS[k].length;
    if (now === all) full.push(k); else if (before && now > before) more.push({ key: k, n: now, all });
  }
  return { full, more };
}

/** Die besten Tauschgeschäfte für me, auf Wunsch nur mit einem Mitspieler. Bester Vorschlag zuerst. */
export function suggest(s, me, { to = null, max = 3, keep = 100 } = {}) {
  const a = s.players.find((p) => p.id === me);
  if (!a || a.broke) return [];
  const found = [];
  // Ganze Gruppen gibt niemand her, bebaute darf niemand hergeben.
  const spare = (pid) => TILES.filter((t) => t.price && s.tiles[t.id].owner === pid && s.tiles[t.id].tradable && count(s, pid, keyOf(t.id)) < SETS[keyOf(t.id)].length).map((t) => t.id);
  const mySpare = spare(me);
  for (const b of s.players) {
    if (b.id === me || b.broke || (to && b.id !== to)) continue;
    const theirSpare = spare(b.id);
    /** Was pid vom Gegenüber brauchen kann: einzelne Orte aus angefangenen Gruppen und alles, was zur ganzen Gruppe fehlt. */
    const wanted = (pid, pool) => {
      const list = pool.filter((i) => keyOf(i) !== 'trap' && count(s, pid, keyOf(i))).map((i) => [i]);
      for (const k of new Set(pool.map(keyOf))) {
        const rest = pool.filter((i) => keyOf(i) === k);
        if (rest.length === 2 && count(s, pid, k) && count(s, pid, k) + 2 === SETS[k].length) list.push(rest);
      }
      return list;
    };
    const gets = wanted(me, theirSpare), gives = wanted(b.id, mySpare);
    const short = a.money < 200 ? mySpare.filter((i) => count(s, me, keyOf(i)) === 1).map((i) => [i]) : [];
    for (const get of [[], ...gets]) for (const give of get.length ? [[], ...gives] : [...gives, ...short]) {
      if (give.some((i) => get.some((j) => keyOf(i) === keyOf(j)))) continue;
      const deal = fairMoney(s, me, b.id, give, get, keep);
      if (!deal) continue;
      const me_ = progress(s, me, give, get), you = progress(s, b.id, get, give);
      // Einem anderen die ganze Gruppe zu überlassen, lohnt nur gegen eine eigene Gruppe oder wenn das Geld knapp ist.
      if (you.full.some(isStreet) && !me_.full.some(isStreet) && a.money >= 200) continue;
      const score = (me_.full.some(isStreet) ? 1000 : me_.full.length ? 300 : 0) + (you.full.length && me_.full.length ? 200 : 0) + (get.length ? 100 : 0) + Math.min(deal.mine, deal.theirs, 400) - give.length * 5;
      found.push({ ...deal, me: me_, you, score, sure: !!b.bot });
    }
  }
  found.sort((x, y) => y.score - x.score);
  // Jeder Ort taucht nur einmal auf, damit die Vorschläge wirklich verschieden sind.
  const used = new Set();
  return found.filter((d) => {
    const ids = d.get.tiles.length ? d.get.tiles : d.give.tiles;
    if (ids.some((i) => used.has(i))) return false;
    ids.forEach((i) => used.add(i));
    return true;
  }).slice(0, max);
}
