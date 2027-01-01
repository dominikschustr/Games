// Spieldaten, die Server und Browser gemeinsam nutzen.

export const CUR = '₣';

export const GROUPS = {
  ost:    { name: 'Der wilde Osten',   color: '#d4622a' },
  canal:  { name: 'Am Kanal',          color: '#12827f' },
  mont:   { name: 'Montmartre',        color: '#c93a72' },
  latin:  { name: 'Quartier Latin',    color: '#2f7d3b' },
  marais: { name: 'Marais & Insel',    color: '#7347b5' },
  west:   { name: 'Goldener Westen',   color: '#1f4fb0' },
};

const P = (name, arr, group, price, quip) => ({
  type: 'prop', name, arr, group, price,
  base: Math.round(price * 0.14),
  upgrade: Math.round(price * 0.5 / 10) * 10,
  quip,
});
const M = (name) => ({ type: 'metro', name, price: 150, quip: 'Riecht nach Bremsstaub und Abenteuer.' });
const C = () => ({ type: 'card', name: "C'est la vie", quip: 'Das Leben passiert. Meistens dir.' });

export const TILES = [
  { type: 'start', name: 'Gare du Nord', quip: 'Koffer noch da? Dann gibt es 200 ₣ bei jeder Durchfahrt.' },
  P('Belleville', '20e', 'ost', 60, 'Street-Art inklusive, Heizung nicht.'),
  C(),
  P('Ménilmontant', '20e', 'ost', 70, 'Steil bergauf. Wie deine Schulden.'),
  P('Père Lachaise', '20e', 'ost', 80, 'Sehr ruhige Nachbarn.'),
  M('République'),
  P('La Villette', '19e', 'canal', 110, 'Hier fiel schon mancher E-Scooter ins Wasser.'),
  P('Canal Saint-Martin', '10e', 'canal', 120, 'Picknick am Wasser, Wein aus dem Becher.'),
  P('Buttes-Chaumont', '19e', 'canal', 130, 'Ein Park mit Klippe. Nicht wörtlich nehmen.'),
  { type: 'market', name: 'Flohmarkt', quip: 'Du findest garantiert etwas, das du nicht brauchst.' },
  P('Pigalle', '9e', 'mont', 150, 'Was hier passiert, steht morgen im Chat.'),
  { type: 'trap', name: 'Eiffelturm', price: 180, quip: 'Die Schlange ist länger als der Turm hoch.' },
  P('Place du Tertre', '18e', 'mont', 170, 'Dein Porträt sieht dir nicht ähnlich. 40 ₣ bitte.'),
  P('Sacré-Cœur', '18e', 'mont', 190, '222 Stufen bis zur Mieterhöhung.'),
  M('Châtelet'),
  C(),
  { type: 'jam', name: 'Kreisel am Triumphbogen', quip: 'Zwölf Straßen, null Regeln. Du kommst hier nie wieder raus.' },
  P('Rue Mouffetard', '5e', 'latin', 200, 'Käse, Crêpes, Käse.'),
  P('Panthéon', '5e', 'latin', 220, 'Große Geister, kleine Wohnungen.'),
  P('Sorbonne', '5e', 'latin', 230, 'Im 14. Semester wird alles besser.'),
  { type: 'thief', name: 'Taschendieb', quip: 'Er klaut von dir und gibt es dem Ärmsten. Irgendwie nett.' },
  M('Bastille'),
  P('Rue des Rosiers', '4e', 'marais', 250, 'Falafel-Schlange zählt als Sehenswürdigkeit.'),
  P('Place des Vosges', '4e', 'marais', 270, 'Hier darf man den Rasen nur anschauen.'),
  P('Île Saint-Louis', '4e', 'marais', 290, 'Eine Insel. Mit Eisdiele. Mehr braucht niemand.'),
  C(),
  { type: 'trap', name: 'Louvre', price: 180, quip: 'Alle wollen zu einem einzigen Bild.' },
  P('Place Vendôme', '1er', 'west', 320, 'Schon das Hinschauen kostet.'),
  P('Rue Saint-Honoré', '1er', 'west', 350, 'Handtaschen zum Preis eines Kleinwagens.'),
  M('Concorde'),
  { type: 'ticket', name: 'Falschparker', quip: '10 % deines Bargelds, mindestens 40 ₣. Der Strafzettel ist immerhin hübsch.' },
  P('Avenue Montaigne', '8e', 'west', 390, 'Der Hund deines Nachbarn hat einen Chauffeur.'),
].map((t, id) => ({ id, ...t }));

export const METROS = TILES.filter((t) => t.type === 'metro').map((t) => t.id);
export const JAM = TILES.findIndex((t) => t.type === 'jam');
export const groupTiles = (g) => TILES.filter((t) => t.group === g).map((t) => t.id);

// Miete je Ausbaustufe als Vielfaches der Grundmiete
export const LEVEL_FACTOR = [1, 4, 9, 16, 25];
export const LEVELS = [
  { name: 'Leerstand',     icon: '' },
  { name: 'Bäckerstand',   icon: '🥖' },
  { name: 'Straßencafé',   icon: '☕' },
  { name: 'Weinbistro',    icon: '🍷' },
  { name: 'Sternelokal',   icon: '⭐' },
];
export const METRO_FARE = [0, 25, 60, 120, 220];

export const CHARACTERS = {
  baguette:  { name: 'Babette Baguette',   color: '#e0982f' },
  croissant: { name: 'Clément Croissant',  color: '#b85c1e' },
  camembert: { name: 'Camille Camembert',  color: '#f2c81f' },
  macaron:   { name: 'Manon Macaron',      color: '#f0679e' },
  schnecke:  { name: 'Serge Schnecke',     color: '#8a63d2' },
  frosch:    { name: 'François Frosch',    color: '#3fae49' },
  pudel:     { name: 'Paulette Pudel',     color: '#39b6d8' },
  zwiebel:   { name: 'Zoé Zwiebel',        color: '#d93838' },
};

export const ITEMS = {
  espresso: { name: 'Doppelter Espresso', icon: '☕', text: 'Du darfst in diesem Zug noch einmal würfeln.' },
  scooter:  { name: 'E-Scooter',          icon: '🛴', text: 'Statt zu würfeln, fährst du genau 1 bis 6 Felder.', needs: 'steps' },
  mime:     { name: 'Pantomime',          icon: '🧤', text: 'Eine unsichtbare Wand blockt deine nächste Miete.' },
  crumbs:   { name: 'Brotkrumen',         icon: '🍞', text: 'Lock Taube Jacqueline auf ein Viertel deiner Wahl. Dort gibt es keine Miete.', needs: 'tile' },
  stink:    { name: 'Stinkekäse',         icon: '🧀', text: 'Ein Mitspieler zahlt bei der nächsten Miete doppelt.', needs: 'player' },
  strike:   { name: 'Streikaufruf',       icon: '📣', text: 'Generalstreik! Bis zum Ende der nächsten Runde zahlt niemand Miete.' },
};

export const WORLD_EVENTS = {
  strike:  { name: 'Generalstreik!',     icon: '📣', text: 'Niemand arbeitet, niemand zahlt Miete.' },
  fashion: { name: 'Fashion Week',       icon: '👠', text: 'Doppelte Miete in diesem Viertel:' },
  sale:    { name: 'Sommerschlussverkauf', icon: '🏷️', text: 'Ausbauen kostet nur die Hälfte.' },
  cap:     { name: 'Mietendeckel',       icon: '🧢', text: 'Alle Mieten sind halbiert.' },
  tourists:{ name: 'Touristenschwemme',  icon: '📸', text: 'Die Schlangen an Eiffelturm und Louvre explodieren.' },
};

// Brettform: gleichmäßig verteilte Felder auf einer Superellipse.
export const STAGE = { w: 1200, h: 860, tw: 88, th: 72 };
export function layout() {
  const { w, h, tw, th } = STAGE;
  const a = w / 2 - tw / 2 - 8, b = h / 2 - th / 2 - 8, n = 2.9;
  const at = (t) => {
    const c = Math.cos(t), s = Math.sin(t);
    return [a * Math.sign(c) * Math.abs(c) ** (2 / n), b * Math.sign(s) * Math.abs(s) ** (2 / n)];
  };
  const N = 8000, pts = [], acc = [0];
  for (let i = 0; i <= N; i++) pts.push(at((i / N) * Math.PI * 2 - Math.PI / 2));
  for (let i = 1; i <= N; i++) {
    acc.push(acc[i - 1] + Math.max(Math.abs(pts[i][0] - pts[i - 1][0]) / tw, Math.abs(pts[i][1] - pts[i - 1][1]) / th));
  }
  const out = [];
  let j = 0;
  for (let k = 0; k < TILES.length; k++) {
    const target = (acc[N] * k) / TILES.length;
    while (acc[j] < target) j++;
    const [x, y] = pts[j];
    let nx = Math.sign(x) * (Math.abs(x) / a) ** (n - 1) / a, ny = Math.sign(y) * (Math.abs(y) / b) ** (n - 1) / b;
    const l = Math.hypot(nx, ny); nx /= l; ny /= l;
    out.push({ x: x + w / 2, y: y + h / 2, nx, ny });
  }
  return out;
}
