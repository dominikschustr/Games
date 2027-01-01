import { TILES } from '../shared/board.js';

// Ereigniskarten, ein Stapel je Ereignisfeld. run(g, p) führt die Wirkung aus.
// chaos: true gibt es nur im Chaos-Modus.
const gain = (n) => (g, p) => g.money(p, n);
const lose = (n, why) => (g, p) => g.charge(p, n, null, why);
const jail = (g, p) => g.arrest(p);
const lawyer = (g, p) => { p.passes++; };
const others = (g, p) => g.alive.filter((q) => q !== p);
const collect = (n) => (g, p) => { for (const q of others(g, p)) { const k = Math.min(n, q.money); g.money(q, -k); g.money(p, k); } };
const treat = (n) => (g, p) => { for (const q of others(g, p)) { const k = Math.min(n, p.money); g.money(p, -k); g.money(q, k); } };
/** Vorwärts bis zum nächsten passenden Feld, mit Gehalt an der Gare du Nord. */
const visit = (match) => (g, p) => {
  let n = 1;
  while (n < TILES.length && !match(TILES[(p.pos + n) % TILES.length])) n++;
  g.walk(p, n);
};
const to = (name) => visit((t) => t.name === name);

export const DECKS = {
  metro: [
    { title: 'Letzte Métro', text: 'Du springst gerade noch hinein. 3 Felder vor.', run: (g, p) => g.walk(p, 3) },
    { title: 'Falscher Ausgang', text: 'Châtelet hat zu viele Ausgänge. 2 Felder zurück.', run: (g, p) => g.walk(p, -2) },
    { title: 'Umsteigen, bitte', text: 'Fahr weiter zur nächsten Métro-Station.', run: visit((t) => t.type === 'metro') },
    { title: 'Ticketkontrolle', text: 'Dein Ticket klebt noch am Kaugummi. 60 € Strafe.', run: lose(60, 'Schwarzfahren') },
    { title: 'Akkordeon in Linie 6', text: 'Dein Auftritt geht viral. 80 € Trinkgeld.', run: gain(80) },
    { title: 'Koffer vertauscht', text: 'Zurück zur Gare du Nord. Dort gibt es 200 €.', run: visit((t) => t.type === 'start') },
    { title: 'Über die Sperre gesprungen', text: 'Direkt vor zwei Polizisten. Ab ins Gefängnis.', run: jail },
    { chaos: true, title: 'Generalstreik', text: 'Diese Runde zahlt niemand Miete.', run: (g) => g.startEvent('strike') },
  ],
  museum: [
    { title: 'Die Mona Lisa lächelt', text: 'Nur für dich. Geh direkt zum Louvre.', run: to('Louvre') },
    { title: 'Kunstfund', text: 'Die Skizze vom Dachboden ist echt. 150 €.', run: gain(150) },
    { title: 'Impressionisten für alle', text: 'Dein Seerosenposter bringt 90 €.', run: gain(90) },
    { title: 'Vernissage', text: 'Du zahlst jedem Mitspieler ein Glas Champagner: 25 €.', run: treat(25) },
    { title: 'Nicht anfassen!', text: 'Die Skulptur hatte vorher zwei Arme. 100 €.', run: lose(100, 'Kaputte Skulptur') },
    { title: 'Nachtwächter verwirrt', text: 'Du wurdest im Museum eingeschlossen. 2 Felder zurück.', run: (g, p) => g.walk(p, -2) },
    { title: 'Kunstliebender Anwalt', text: 'Behalte diese Karte. Sie holt dich einmal aus dem Gefängnis.', run: lawyer },
    { chaos: true, title: 'Fundbüro im Museum', text: 'Du bekommst einen Gegenstand.', run: (g, p) => g.giveItem(p) },
  ],
  juillet: [
    { title: 'Parade', text: 'Du marschierst mit. Weiter zu den Champs-Élysées.', run: to('Champs-Élysées') },
    { title: 'Feuerwerk am Eiffelturm', text: 'Du vermietest deinen Balkon an Zuschauer. 120 €.', run: gain(120) },
    { title: 'Ball der Feuerwehr', text: 'Du hast die Musik bestellt. Jeder Mitspieler gibt dir 30 €.', run: collect(30) },
    { title: 'Brandschutz', text: 'Die Feuerwehr prüft nach. Jede deiner Ausbaustufen kostet 25 €.', run: (g, p) => {
      const levels = g.ownedTiles(p.id).reduce((n, i) => n + g.tiles[i].level, 0);
      g.charge(p, levels * 25, null, 'Brandschutz');
    } },
    { title: 'Sturm auf die Bastille', text: 'Behalte diese Karte. Sie holt dich einmal aus dem Gefängnis.', run: lawyer },
    { title: 'Böller im Hof', text: 'Die Nachbarn sind wach. 70 €.', run: lose(70, 'Ruhestörung') },
    { title: 'Zu viel Revolution', text: 'Du hast das Rathaus gestürmt. Ab ins Gefängnis.', run: jail },
    { chaos: true, title: 'Tauben auf der Flucht', text: 'Sie landen beim reichsten Mitspieler.', run: (g, p) => {
      for (const q of others(g, p).sort((a, b) => g.netWorth(b) - g.netWorth(a))) { const t = g.ownedTiles(q.id); if (t.length) return g.movePigeon(g.pick(t)); }
    } },
  ],
  mode: [
    { title: 'Erste Reihe', text: 'Jemand kauft dir deinen Platz an der Laufbahn ab. 140 €.', run: gain(140) },
    { title: 'Entdeckt!', text: 'Du läufst spontan die Schau. 100 € Gage.', run: gain(100) },
    { title: 'Neues Outfit', text: 'Es ist ein Müllsack, aber von einem Designer. 130 €.', run: lose(130, 'Designer-Müllsack') },
    { title: 'Einladung zur Schau', text: 'Sie läuft in der Fondation Louis Vuitton. Geh direkt dorthin.', run: to('Fondation Louis Vuitton') },
    { title: 'Absatz gebrochen', text: 'Kopfsteinpflaster gewinnt immer. 3 Felder zurück.', run: (g, p) => g.walk(p, -3) },
    { title: 'Aftershow-Party', text: 'Die Rechnung geht an dich. Jeder Mitspieler bekommt 25 €.', run: treat(25) },
    { title: 'Gefälschte Handtaschen', text: 'Der Kofferraum war voll davon. Ab ins Gefängnis.', run: jail },
    { chaos: true, title: 'Goodie Bag', text: 'Du bekommst einen Gegenstand.', run: (g, p) => g.giveItem(p) },
  ],
};
