// Entscheidet für Computergegner und für Spieler, die die Verbindung verloren haben.
import { TILES, METROS, groupTiles } from '../shared/board.js';
import { BAIL } from './engine.js';

const worth = (g, pid, i) => {
  const t = TILES[i];
  if (!t.group) return t.price;
  const mine = groupTiles(t.group).filter((j) => j !== i && g.tiles[j].owner === pid).length;
  return t.price * [1, 1.3, 1.8][mine];
};

function raise(g, p) {
  const own = g.ownedTiles(p.id);
  const built = own.filter((i) => g.tiles[i].level > 0).sort((a, b) => g.tiles[b].level - g.tiles[a].level || TILES[a].price - TILES[b].price);
  const free = own.filter((i) => g.pawnable(p.id, i)).sort((a, b) => worth(g, p.id, a) - worth(g, p.id, b));
  if (free.length) return { type: 'pawn', tile: free[0] };
  if (built.length) return { type: 'sell', tile: built[0] };
  return { type: 'bankrupt' };
}

function useItem(g, p) {
  const others = g.alive.filter((q) => q !== p).sort((a, b) => g.netWorth(b) - g.netWorth(a));
  for (const item of p.items) {
    if (item === 'mime' && !p.shield) return { type: 'item', item };
    if (item === 'espresso' && g.phase === 'end' && !p.stuck) return { type: 'item', item };
    if (item === 'stink' && others[0] && !others[0].stink) return { type: 'item', item, player: others[0].id };
    if (item === 'strike' && !g.event && p.money < 300) return { type: 'item', item };
    if (item === 'crumbs') {
      const t = others.flatMap((q) => g.ownedTiles(q.id)).filter((i) => i !== g.pigeon).sort((a, b) => g.rent(b) - g.rent(a))[0];
      if (t !== undefined && g.rent(t) >= 60) return { type: 'item', item, tile: t };
    }
    if (item === 'scooter' && g.phase === 'roll' && !p.stuck) {
      for (let steps = 6; steps >= 1; steps--) {
        const i = (p.pos + steps) % TILES.length;
        if (TILES[i].price && g.tiles[i].owner === null && p.money > TILES[i].price + 100) return { type: 'item', item, steps };
      }
    }
  }
  return null;
}

/** Fehlt nur noch ein Feld zur Gruppe? Dann macht der Computer alle paar Runden ein Kaufangebot. */
function propose(g, p) {
  if (!p.bot || g.round - (p.offeredIn ?? -9) < 4) return null;
  for (const i of g.ownedTiles(p.id)) {
    const group = TILES[i].group;
    if (!group || g.ownedInGroup(p.id, group) !== groupTiles(group).length - 1) continue;
    const want = groupTiles(group).find((j) => g.tiles[j].owner !== p.id), owner = g.tiles[want].owner;
    const money = Math.ceil(worth(g, owner, want) * 1.5 / 10) * 10;
    if (owner && g.tradable(owner, want) && p.money > money + 100) {
      return { type: 'offer', to: owner, give: { money, tiles: [] }, get: { money: 0, tiles: [want] } };
    }
  }
  return null;
}

/** Nächste Aktion für pid oder null, wenn gerade nichts zu tun ist. */
export function decide(g, pid) {
  const p = g.player(pid);
  if (!p || p.broke || g.phase === 'over') return null;

  if (g.phase === 'auction') {
    const a = g.auction;
    if (a.bidder === pid || a.passed.includes(pid)) return null;
    const max = Math.min(p.money - 40, worth(g, pid, a.tile) * 0.95);
    const amount = a.bid + (a.bid < 60 ? 20 : 10);
    return amount <= max ? { type: 'bid', amount } : { type: 'fold' };
  }

  const offer = g.trades.find((t) => t.to === pid);
  if (offer) {
    const value = (owner, list) => list.reduce((n, i) => n + worth(g, owner, i) * (g.tiles[i].pawned ? 0.5 : 1), 0);
    const plus = offer.give.money + value(pid, offer.give.tiles);
    const minus = offer.get.money + Math.max(value(pid, offer.get.tiles), value(offer.from, offer.get.tiles));
    return { type: plus >= minus * 1.05 && g.tradeValid(offer) ? 'accept' : 'decline', id: offer.id };
  }
  if (g.cur !== p) return null;

  switch (g.phase) {
    case 'debt': return raise(g, p);
    case 'buy': return p.money >= TILES[g.turn.buy].price + 50 ? { type: 'buy' } : { type: 'pass' };
    case 'metro': {
      const to = METROS.find((m) => m !== p.pos && g.tiles[m].owner === null && p.money > TILES[m].price + 100);
      return { type: 'hop', to: to ?? null };
    }
    case 'roll':
      if (p.stuck && p.passes) return { type: 'lawyer' };
      if (p.stuck && p.money > 400 + BAIL && g.tiles.some((s, i) => TILES[i].price && s.owner === null)) return { type: 'bail' };
      return useItem(g, p) || { type: 'roll' };
    case 'end': {
      const own = g.ownedTiles(pid);
      const site = own.filter((i) => g.buildable(pid, i) && p.money - g.upgradeCost(i) > 220).sort((a, b) => TILES[b].price - TILES[a].price)[0];
      if (site !== undefined) return { type: 'build', tile: site };
      const back = own.find((i) => g.tiles[i].pawned && p.money - g.redeemCost(i) > 350);
      if (back !== undefined) return { type: 'redeem', tile: back };
      return propose(g, p) || useItem(g, p) || { type: 'end' };
    }
  }
  return null;
}
