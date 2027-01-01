import { TILES } from '../shared/board.js';

// "C'est la vie"-Karten. run(g, p) führt die Wirkung aus.
const gain = (n) => (g, p) => g.money(p, n);
const lose = (n, why) => (g, p) => g.charge(p, n, null, why);

export const CARDS = [
  { title: 'Börsengewinn', text: 'Deine Aktien ziehen an. Du bekommst 120 €.', run: gain(120) },
  { title: 'Straßenmusik', text: 'Dein Auftritt in der Métro geht viral. 80 € Trinkgeld.', run: gain(80) },
  { title: 'Filmdreh', text: 'Ein Filmteam mietet deine Wohnung. 100 €.', run: gain(100) },
  { title: 'Terrassenpreise', text: 'Ein Wasser mit Aussicht. 70 €.', run: lose(70, 'Wasser mit Aussicht') },
  { title: 'Reinigung', text: 'Eine Taube hat deinen Mantel getroffen. 50 €.', run: lose(50, 'Reinigung') },
  { title: 'Steuerfahndung', text: 'Deine Buchhaltung war zu kreativ. Ab ins Gefängnis.', run: (g, p) => g.arrest(p) },
  { title: 'Guter Anwalt', text: 'Behalte diese Karte. Sie holt dich einmal aus dem Gefängnis.', run: (g, p) => { p.passes++; } },
  { title: 'Letzte Métro', text: 'Du erwischst sie gerade noch. 3 Felder vor.', run: (g, p) => g.walk(p, 3) },
  { title: 'Schlüssel vergessen', text: '2 Felder zurück.', run: (g, p) => g.walk(p, -2) },
  { title: 'Koffer vertauscht', text: 'Zurück zur Gare du Nord. Dort gibt es 200 €.', run: (g, p) => g.walk(p, TILES.length - p.pos) },
  { title: 'Runde aufs Haus', text: 'Du zahlst jedem Mitspieler 25 €.', run: (g, p) => {
    for (const q of g.alive) if (q !== p) { const n = Math.min(25, p.money); g.money(p, -n); g.money(q, n); }
  } },
  { title: 'Geburtstag', text: 'Jeder Mitspieler gibt dir 30 €.', run: (g, p) => {
    for (const q of g.alive) if (q !== p) { const n = Math.min(30, q.money); g.money(q, -n); g.money(p, n); }
  } },
  { chaos: true, title: 'Fundbüro', text: 'Du bekommst einen Gegenstand.', run: (g, p) => g.giveItem(p) },
  { title: 'Brandschutz', text: 'Jede deiner Ausbaustufen kostet 25 €.', run: (g, p) => {
    const levels = g.ownedTiles(p.id).reduce((n, i) => n + g.tiles[i].level, 0);
    g.charge(p, levels * 25, null, 'Brandschutz');
  } },
  { chaos: true, title: 'Taubenplage', text: 'Die Tauben fliegen zum reichsten Mitspieler.', run: (g, p) => {
    const rich = g.alive.filter((q) => q !== p).sort((a, b) => g.netWorth(b) - g.netWorth(a));
    for (const q of rich) { const t = g.ownedTiles(q.id); if (t.length) return g.movePigeon(g.pick(t)); }
  } },
  { chaos: true, title: 'Spontanstreik', text: 'Diese Runde zahlt niemand Miete.', run: (g) => g.startEvent('strike') },
  { title: 'Kunstfund', text: 'Die Skizze vom Dachboden ist echt. 150 €.', run: gain(150) },
];
