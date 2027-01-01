// Entscheidet für Computergegner und für Spieler, die die Verbindung verloren haben.
import { TILES, METROS } from '../shared/board.js';
import { worth, botAccepts, suggest } from '../shared/trade.js';
import { BAIL } from './engine.js';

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

/** Alle paar Runden schlägt der Computer einen Tausch vor, der ihm eine ganze Gruppe bringt und auch dem anderen nützt. */
function propose(g, p) {
  if (!p.bot || g.round - (p.offeredIn ?? -9) < 4 || p.lookedIn === g.round) return null;
  p.lookedIn = g.round;
  const state = { players: g.players, tiles: g.tiles.map((t, i) => ({ owner: t.owner, pawned: t.pawned, tradable: t.owner !== null && g.tradable(t.owner, i) })) };
  const best = suggest(state, p.id, { max: 1 })[0];
  return best?.me.full.length ? { type: 'offer', to: best.to, give: best.give, get: best.get } : null;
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
    return { type: botAccepts(g, offer) && g.tradeValid(offer) ? 'accept' : 'decline', id: offer.id };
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
