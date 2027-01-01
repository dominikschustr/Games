// Spieldaten, die Server und Browser gemeinsam nutzen.

export const CUR = '€';

export const GROUPS = {
  szene:  { name: 'Szene',           color: '#ef8a4c' },
  nacht:  { name: 'Nachtleben',      color: '#ee5f96' },
  kultur: { name: 'Kultur',          color: '#3fc1ad' },
  arena:  { name: 'Arenen',          color: '#8cc955' },
  macht:  { name: 'Macht und Pracht', color: '#ab8bf0' },
  luxus:  { name: 'Luxus',           color: '#5b9bff' },
};

// geo: [Länge, Breite] für den Stadtplan in der Brettmitte
const P = (name, arr, group, price, icon, geo, quip) => ({
  type: 'prop', name, arr, group, price, icon, geo,
  base: Math.round(price * 0.14),
  upgrade: Math.round(price * 0.5 / 10) * 10,
  quip,
});
const M = (name, geo) => ({ type: 'metro', name, price: 150, icon: 'metro', geo, quip: 'Täglich Tausende Fahrgäste. Alle zahlen.' });
const C = () => ({ type: 'card', name: "C'est la vie", icon: 'card', quip: 'Zieh eine Ereigniskarte.' });

export const TILES = [
  { type: 'start', name: 'Gare du Nord', icon: 'train', quip: 'Jede Durchfahrt bringt 200 €.' },
  P('Belleville', '20e', 'szene', 60, 'spray', [2.383, 48.872], 'Street-Art, Dachterrassen, steigende Mieten.'),
  C(),
  P('Canal Saint-Martin', '10e', 'szene', 70, 'bridge', [2.365, 48.8735], 'Im Sommer sitzt hier die halbe Stadt am Wasser.'),
  P('Père Lachaise', '20e', 'szene', 80, 'tree', [2.393, 48.861], 'Die ruhigste Adresse im Osten.'),
  M('République', [2.3638, 48.8675]),
  P('Pigalle', '9e', 'nacht', 110, 'moon', [2.337, 48.8815], 'Macht erst auf, wenn andere schlafen.'),
  P('Moulin Rouge', '18e', 'nacht', 120, 'mill', [2.329, 48.8845], 'Jeden Abend ausverkauft, seit 1889 im Geschäft.'),
  P('Sacré-Cœur', '18e', 'nacht', 130, 'dome', [2.343, 48.887], 'Der beste Blick über deinen Besitz.'),
  { type: 'market', name: 'Flohmarkt', icon: 'tag', quip: 'Ein guter Fund ist immer drin.' },
  P('Panthéon', '5e', 'kultur', 150, 'columns', [2.346, 48.846], 'Große Namen, dicke Mauern.'),
  { type: 'trap', name: 'Eiffelturm', price: 180, icon: 'eiffel', geo: [2.2945, 48.858], quip: '330 Meter Stahl. Und er gehört vielleicht bald dir.' },
  P('Centre Pompidou', '4e', 'kultur', 170, 'grid', [2.3525, 48.861], 'Die Rohre gehören nach außen. Absicht.'),
  P("Musée d'Orsay", '7e', 'kultur', 190, 'clock', [2.3266, 48.8597], 'Früher Bahnhof, heute Goldgrube.'),
  M('Châtelet', [2.347, 48.8575]),
  C(),
  { type: 'jam', name: 'Kreisel am Triumphbogen', icon: 'jam', quip: 'Zwölf Straßen, keine Spuren. Wer hier landet, steckt fest.' },
  P('Accor Arena', '12e', 'arena', 200, 'ticket2', [2.3786, 48.8386], 'Konzerte, Finals, volle Ränge.'),
  P('Roland-Garros', '16e', 'arena', 220, 'ball', [2.2525, 48.8475], 'Roter Sand, teure Plätze.'),
  P('Parc des Princes', '16e', 'arena', 230, 'stadium', [2.253, 48.8405], 'Das Stadion von Paris Saint-Germain.'),
  { type: 'thief', name: 'Taschendieb', icon: 'mask', quip: 'Er nimmt dir Geld ab und gibt es dem ärmsten Spieler.' },
  M('Bastille', [2.369, 48.853]),
  P('Notre-Dame', '4e', 'macht', 250, 'towers', [2.35, 48.8527], 'Nach dem Brand schöner als zuvor.'),
  P('Palais Garnier', '9e', 'macht', 270, 'note', [2.3316, 48.871], 'Gold, Marmor und ein Kronleuchter.'),
  P('Élysée-Palast', '8e', 'macht', 290, 'flag', [2.3166, 48.8705], 'Der Präsident wohnt ab jetzt zur Miete.'),
  C(),
  { type: 'trap', name: 'Louvre', price: 180, icon: 'pyramid', geo: [2.3364, 48.8618], quip: 'Das meistbesuchte Museum der Welt.' },
  P('Galeries Lafayette', '9e', 'luxus', 320, 'bag', [2.328, 48.8755], 'Zehn Etagen unter einer Glaskuppel.'),
  P('Fondation Louis Vuitton', '16e', 'luxus', 350, 'sails', [2.2633, 48.8766], 'Zwölf Segel aus Glas im Bois de Boulogne.'),
  M('Concorde', [2.321, 48.8656]),
  { type: 'ticket', name: 'Falschparker', icon: 'receipt', quip: '10 % deines Bargelds, mindestens 40 €.' },
  P('Champs-Élysées', '8e', 'luxus', 390, 'avenue', [2.304, 48.8715], 'Die teuerste Adresse auf dem Brett.'),
].map((t, id) => ({ id, ...t }));

export const METROS = TILES.filter((t) => t.type === 'metro').map((t) => t.id);
export const JAM = TILES.findIndex((t) => t.type === 'jam');
export const groupTiles = (g) => TILES.filter((t) => t.group === g).map((t) => t.id);

// Miete je Ausbaustufe als Vielfaches der Grundmiete
export const LEVEL_FACTOR = [1, 4, 9, 16, 25];
export const LEVELS = [
  { name: 'Ohne Ausbau' },
  { name: 'Kiosk' },
  { name: 'Café' },
  { name: 'Rooftop-Bar' },
  { name: 'Grandhotel' },
];
export const METRO_FARE = [0, 25, 60, 120, 220];

export const CHARACTERS = {
  krone:   { name: 'Krone',     color: '#f5bd3d' },
  blitz:   { name: 'Blitz',     color: '#ff6a45' },
  diamant: { name: 'Diamant',   color: '#3cc3f0' },
  stern:   { name: 'Stern',     color: '#f0559b' },
  ball:    { name: 'Ball',      color: '#4ecb71' },
  brille:  { name: 'Brille',    color: '#a67bff' },
  anker:   { name: 'Anker',     color: '#d8dee9' },
  flamme:  { name: 'Flamme',    color: '#d99a6c' },
};

export const ITEMS = {
  espresso: { name: 'Doppelter Espresso', text: 'Du darfst in diesem Zug noch einmal würfeln.' },
  scooter:  { name: 'E-Scooter',          text: 'Statt zu würfeln, fährst du genau 1 bis 6 Felder.', needs: 'steps' },
  mime:     { name: 'VIP-Pass',           text: 'Deine nächste Miete entfällt.' },
  crumbs:   { name: 'Brotkrumen',         text: 'Lock die Tauben auf ein Feld deiner Wahl. Dort gibt es keine Miete.', needs: 'tile' },
  stink:    { name: 'Inkasso',            text: 'Ein Mitspieler zahlt bei der nächsten Miete doppelt.', needs: 'player' },
  strike:   { name: 'Streikaufruf',       text: 'Bis zum Ende der nächsten Runde zahlt niemand Miete.' },
};

export const WORLD_EVENTS = {
  strike:  { name: 'Generalstreik',      text: 'Niemand zahlt Miete.' },
  fashion: { name: 'Fashion Week',       text: 'Doppelte Miete in der Gruppe' },
  sale:    { name: 'Bauförderung',       text: 'Ausbauen kostet nur die Hälfte.' },
  cap:     { name: 'Mietendeckel',       text: 'Alle Mieten sind halbiert.' },
  tourists:{ name: 'Hochsaison',         text: 'Die Schlangen an Eiffelturm und Louvre explodieren.' },
};

// Brettform: 9 x 9 Felder am Rand eines Rechtecks. lx/ly ist der Platz der Figuren innen daneben.
export const STAGE = { w: 1200, h: 860, tw: 127, th: 89 };
export function layout() {
  const { w, h } = STAGE, n = 8;
  return TILES.map((_, i) => {
    const side = Math.floor(i / n), k = i % n;
    const [c, r] = [[k, 0], [n, k], [n - k, n], [0, n - k]][side];
    const x = (c + 0.5) * w / 9, y = (r + 0.5) * h / 9;
    const nx = c === 0 ? -1 : c === n ? 1 : 0, ny = r === 0 ? -1 : r === n ? 1 : 0;
    return { x, y, nx, ny, lx: x - nx * 92, ly: y - ny * 72 };
  });
}
