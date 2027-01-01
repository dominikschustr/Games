// Spieldaten, die Server und Browser gemeinsam nutzen.

export const CUR = '€';

export const GROUPS = {
  szene:  { name: 'Szene',           color: '#ef8a4c' },
  genuss: { name: 'Genuss',          color: '#f0cf52' },
  nacht:  { name: 'Nachtleben',      color: '#ee5f96' },
  kultur: { name: 'Kultur',          color: '#3fc1ad' },
  arena:  { name: 'Arenen',          color: '#8cc955' },
  macht:  { name: 'Macht und Pracht', color: '#ab8bf0' },
  skyline: { name: 'Skyline',        color: '#bccae3' },
  luxus:  { name: 'Luxus',           color: '#5b9bff' },
};

// geo: [Länge, Breite] für den Stadtplan in der Brettmitte
const P = (name, arr, group, price, icon, geo, quip) => ({
  type: 'prop', name, arr, group, price, icon, geo,
  short: { 'Canal Saint-Martin': 'Canal St-Martin', 'Fondation Louis Vuitton': 'Louis Vuitton', 'Centre Pompidou': 'Pompidou', 'Tour Montparnasse': 'Montpar\u00adnasse', 'Bibliothèque nationale': 'Biblio\u00adthèque' }[name],
  base: Math.round(price * 0.14),
  upgrade: Math.round(price * 0.5 / 10) * 10,
  quip,
});
const M = (name, geo) => ({ type: 'metro', name, price: 150, icon: 'metro', geo, quip: 'Täglich Tausende Fahrgäste. Alle zahlen.' });
const E = (deck, name, icon, quip, short) => ({ type: 'card', deck, name, short, icon, quip });

export const TILES = [
  { type: 'start', name: 'Gare du Nord', geo: [2.3553, 48.8811], icon: 'train', quip: 'Jede Durchfahrt bringt 200 €.' },
  P('Belleville', '20e', 'szene', 60, 'spray', [2.3769, 48.8721], 'Street-Art, Dachterrassen, steigende Mieten.'),
  E('metro', 'Métro-Chaos', 'subway', 'Streik, Kontrolle oder falscher Ausgang? Zieh eine Karte.'),
  P('Canal Saint-Martin', '10e', 'szene', 70, 'bridge', [2.365, 48.8735], 'Im Sommer sitzt hier die halbe Stadt am Wasser.'),
  P('Père Lachaise', '20e', 'szene', 80, 'tree', [2.395, 48.86], 'Die ruhigste Adresse im Osten.'),
  M('République', [2.3638, 48.8675]),
  P('Rue Mouffetard', '5e', 'genuss', 90, 'cheese', [2.3495, 48.842], 'Käse, Crêpes, noch mehr Käse.'),
  P('Rue des Rosiers', '4e', 'genuss', 100, 'pita', [2.3595, 48.8572], 'Für die Falafel steht man hier gern an.'),
  { type: 'market', name: 'Flohmarkt', icon: 'tag', quip: 'Ein guter Fund ist immer drin.' },
  P("Marché d'Aligre", '12e', 'genuss', 110, 'fruit', [2.378, 48.849], 'Obst, Gemüse und laute Verkäufer.'),
  { type: 'trap', name: 'Eiffelturm', price: 180, icon: 'eiffel', geo: [2.2945, 48.858], quip: '330 Meter Stahl. Und er gehört vielleicht bald dir.' },
  P('Pigalle', '9e', 'nacht', 120, 'moon', [2.3374, 48.8822], 'Macht erst auf, wenn andere schlafen.'),
  { type: 'park', name: 'Jardin du Luxembourg', geo: [2.3372, 48.8469], short: 'Jardin', icon: 'park', quip: 'Alle Strafen und Gebühren landen hier im Topf. Wer hier landet, bekommt ihn.' },
  P('Moulin Rouge', '18e', 'nacht', 130, 'mill', [2.3323, 48.8842], 'Jeden Abend ausverkauft, seit 1889 im Geschäft.'),
  P('Sacré-Cœur', '18e', 'nacht', 140, 'dome', [2.3431, 48.8868], 'Der beste Blick über deinen Besitz.'),
  M('Châtelet', [2.347, 48.8575]),
  P('Panthéon', '5e', 'kultur', 160, 'columns', [2.346, 48.846], 'Große Namen, dicke Mauern.'),
  E('museum', 'Nacht der Museen', 'frame', 'Heute Nacht hat alles offen. Zieh eine Karte.', 'Nacht der Museen'),
  P('Centre Pompidou', '4e', 'kultur', 170, 'grid', [2.3525, 48.861], 'Die Rohre gehören nach außen. Absicht.'),
  P("Musée d'Orsay", '7e', 'kultur', 190, 'clock', [2.3266, 48.8597], 'Früher Bahnhof, heute Goldgrube.'),
  { type: 'boat', name: 'Seine-Boot', icon: 'boat', quip: 'Leinen los. Das Boot bringt dich zum nächsten Wahrzeichen.' },
  { type: 'jail', name: 'Gefängnis La Santé', geo: [2.3397, 48.8339], short: 'Gefängnis', icon: 'jail', quip: 'Wer hier nur landet, ist zu Besuch. Wer verhaftet wird, sitzt ein.' },
  P('Accor Arena', '12e', 'arena', 200, 'ticket2', [2.3786, 48.8386], 'Konzerte, Finals, volle Ränge.'),
  P('Roland-Garros', '16e', 'arena', 220, 'ball', [2.2492, 48.8472], 'Roter Sand, teure Plätze.'),
  P('Parc des Princes', '16e', 'arena', 230, 'stadium', [2.2531, 48.8414], 'Das Stadion von Paris Saint-Germain.'),
  M('Bastille', [2.369, 48.853]),
  { type: 'trap', name: 'Louvre', price: 180, icon: 'pyramid', geo: [2.3359, 48.861], quip: 'Das meistbesuchte Museum der Welt.' },
  P('Notre-Dame', '4e', 'macht', 250, 'towers', [2.35, 48.8527], 'Nach dem Brand schöner als zuvor.'),
  E('juillet', '14. Juli', 'firework', 'Parade, Ball und Feuerwerk zum Nationalfeiertag. Zieh eine Karte.'),
  P('Palais Garnier', '9e', 'macht', 270, 'note', [2.3317, 48.8719], 'Gold, Marmor und ein Kronleuchter.'),
  P('Élysée-Palast', '8e', 'macht', 290, 'flag', [2.3166, 48.8705], 'Der Präsident wohnt ab jetzt zur Miete.'),
  P('Tour Montparnasse', '15e', 'skyline', 300, 'skyscraper', [2.322, 48.8421], 'Der beste Blick auf Paris, weil man den Turm selbst nicht sieht.'),
  P('Bibliothèque nationale', '13e', 'skyline', 310, 'books', [2.3758, 48.8335], 'Vier Türme wie aufgeklappte Bücher.'),
  { type: 'police', name: 'Razzia', icon: 'police', quip: 'Die Polizei nimmt dich mit. Direkt ins Gefängnis.' },
  P('La Défense', null, 'skyline', 330, 'arche', [2.2358, 48.8928], 'Glas, Stahl und sehr wichtige Meetings.'),
  { type: 'trap', name: 'Triumphbogen', short: 'Triumph\u00adbogen', price: 180, icon: 'arc', geo: [2.295, 48.8738], quip: 'Zwölf Straßen treffen sich hier. Und alle hupen.' },
  P('Galeries Lafayette', '9e', 'luxus', 350, 'bag', [2.3322, 48.8733], 'Zehn Etagen unter einer Glaskuppel.'),
  M('Concorde', [2.321, 48.8656]),
  E('mode', 'Fashion Week', 'hanger', 'Ganz Paris ist ein Laufsteg. Zieh eine Karte.'),
  P('Fondation Louis Vuitton', '16e', 'luxus', 370, 'sails', [2.2633, 48.8766], 'Zwölf Segel aus Glas im Bois de Boulogne.'),
  { type: 'ticket', name: 'Falschparker', short: 'Falsch\u00adparker', icon: 'receipt', quip: '10 % deines Bargelds, mindestens 40 €.' },
  P('Champs-Élysées', '8e', 'luxus', 400, 'avenue', [2.3075, 48.8697], 'Die teuerste Adresse auf dem Brett.'),
].map((t, id) => ({ id, ...t }));

export const METROS = TILES.filter((t) => t.type === 'metro').map((t) => t.id);
export const JAIL = TILES.findIndex((t) => t.type === 'jail');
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
  koenig:       { name: 'Sonnenkönig',         color: '#f5bd3d' },
  phantom:      { name: 'Phantom der Oper',    color: '#ece4d4' },
  rabe:         { name: 'Rabe von Montmartre', color: '#3cc3f0' },
  diva:         { name: 'Laufsteg-Diva',       color: '#ff7ab8' },
  skelett:      { name: 'Katakomben-Skelett',  color: '#4ecb71' },
  dieb:         { name: 'Meisterdieb',         color: '#9b82ff' },
  koch:         { name: 'Sternekoch',          color: '#ff8a3c' },
  musketier:    { name: 'Musketier',           color: '#4f86ff' },
  mime:         { name: 'Pantomime',           color: '#ee4358' },
  dj:           { name: 'Club-DJ',             color: '#cf5cf2' },
  stuermer:     { name: 'Stürmerstar',         color: '#bfe04a' },
  wasserspeier: { name: 'Wasserspeier',        color: '#93a7c4' },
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
  tourists:{ name: 'Hochsaison',         text: 'Die Schlangen an allen Wahrzeichen explodieren.' },
};

// Brettform: 42 Felder am Rand eines Rasters, am Rechner 13 x 10, am Handy hochkant 8 x 15.
// lx/ly ist der Platz der Figuren innen neben dem Feld.
export const STAGE = { w: 1300, h: 860, cols: 13, rows: 10, tw: 97, th: 83, inX: 78, inY: 69 };
export const tallStage = (w, h) => ({ w, h, cols: 8, rows: 15, tw: w / 8 - 2, th: h / 15 - 2, inX: w / 16 + 12, inY: h / 30 + 12 });
export function layout({ w, h, cols, rows, inX, inY } = STAGE) {
  const C = cols - 1, R = rows - 1;
  return TILES.map((_, i) => {
    const [c, r] = i < C ? [i, 0] : i < C + R ? [C, i - C] : i < 2 * C + R ? [2 * C + R - i, R] : [0, 2 * (C + R) - i];
    const x = (c + 0.5) * w / cols, y = (r + 0.5) * h / rows;
    const nx = c === 0 ? -1 : c === C ? 1 : 0, ny = r === 0 ? -1 : r === R ? 1 : 0;
    return { x, y, nx, ny, lx: x - nx * inX, ly: y - ny * inY };
  });
}
