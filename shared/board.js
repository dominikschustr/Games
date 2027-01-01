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
  short: { 'Fondation Louis Vuitton': 'Louis Vuitton', 'Centre Pompidou': 'Pompidou', 'Tour Montparnasse': 'Montpar\u00adnasse', 'Bibliothèque nationale': 'Biblio\u00adthèque' }[name],
  base: Math.round(price * 0.14),
  upgrade: Math.round(price * 0.5 / 10) * 10,
  quip,
});
const M = (name, geo) => ({ type: 'metro', name, price: 150, icon: 'metro', geo, quip: 'Täglich Tausende Fahrgäste. Alle zahlen.' });
const E = (deck, name, icon, quip, short) => ({ type: 'card', deck, name, short, icon, quip });

// Start oben links, dann im Uhrzeigersinn. Jede zehnte Stelle ist eine Ecke.
export const TILES = [
  { type: 'start', name: 'Gare du Nord', geo: [2.3553, 48.8811], icon: 'train', quip: 'Jede Durchfahrt bringt 200 €.' },
  P('Belleville', '20e', 'szene', 60, 'spray', [2.3769, 48.8721], 'Street-Art, Dachterrassen, steigende Mieten.'),
  E('metro', 'Métro-Chaos', 'subway', 'Streik, Kontrolle oder falscher Ausgang? Zieh eine Karte.'),
  P('Père Lachaise', '20e', 'szene', 80, 'tree', [2.395, 48.86], 'Die ruhigste Adresse im Osten.'),
  { type: 'ticket', name: 'Falschparker', short: 'Falsch\u00adparker', icon: 'receipt', quip: '10 % deines Bargelds, mindestens 40 €.' },
  M('République', [2.3638, 48.8675]),
  P('Rue Mouffetard', '5e', 'genuss', 90, 'cheese', [2.3495, 48.842], 'Käse, Crêpes, noch mehr Käse.'),
  { type: 'market', name: 'Flohmarkt', icon: 'tag', quip: 'Ein guter Fund ist immer drin.' },
  P('Rue des Rosiers', '4e', 'genuss', 100, 'pita', [2.3595, 48.8572], 'Für die Falafel steht man hier gern an.'),
  P("Marché d'Aligre", '12e', 'genuss', 110, 'fruit', [2.378, 48.849], 'Obst, Gemüse und laute Verkäufer.'),
  { type: 'jail', name: 'Gefängnis La Santé', geo: [2.3397, 48.8339], short: 'Gefängnis', icon: 'jail', quip: 'Wer hier nur landet, ist zu Besuch. Wer verhaftet wird, sitzt ein.' },
  P('Pigalle', '9e', 'nacht', 120, 'moon', [2.3374, 48.8822], 'Macht erst auf, wenn andere schlafen.'),
  { type: 'trap', name: 'Eiffelturm', price: 180, icon: 'eiffel', geo: [2.2945, 48.858], quip: '330 Meter Stahl. Und er gehört vielleicht bald dir.' },
  P('Moulin Rouge', '18e', 'nacht', 130, 'mill', [2.3323, 48.8842], 'Jeden Abend ausverkauft, seit 1889 im Geschäft.'),
  P('Sacré-Cœur', '18e', 'nacht', 140, 'dome', [2.3431, 48.8868], 'Der beste Blick über deinen Besitz.'),
  M('Châtelet', [2.347, 48.8575]),
  P('Panthéon', '5e', 'kultur', 160, 'columns', [2.346, 48.846], 'Große Namen, dicke Mauern.'),
  E('museum', 'Nacht der Museen', 'frame', 'Heute Nacht hat alles offen. Zieh eine Karte.', 'Museumsnacht'),
  P('Centre Pompidou', '4e', 'kultur', 170, 'grid', [2.3525, 48.861], 'Die Rohre gehören nach außen. Absicht.'),
  P("Musée d'Orsay", '7e', 'kultur', 190, 'clock', [2.3266, 48.8597], 'Früher Bahnhof, heute Goldgrube.'),
  { type: 'park', name: 'Jardin du Luxembourg', geo: [2.3372, 48.8469], short: 'Jardin', icon: 'park', quip: 'Alle Strafen und Gebühren landen hier im Topf. Wer hier landet, bekommt ihn.' },
  P('Accor Arena', '12e', 'arena', 200, 'ticket2', [2.3786, 48.8386], 'Konzerte, Finals, volle Ränge.'),
  E('juillet', '14. Juli', 'firework', 'Parade, Ball und Feuerwerk zum Nationalfeiertag. Zieh eine Karte.'),
  P('Roland-Garros', '16e', 'arena', 220, 'ball', [2.2492, 48.8472], 'Roter Sand, teure Plätze.'),
  P('Parc des Princes', '16e', 'arena', 230, 'stadium', [2.2531, 48.8414], 'Das Stadion von Paris Saint-Germain.'),
  M('Bastille', [2.369, 48.853]),
  P('Notre-Dame', '4e', 'macht', 250, 'towers', [2.35, 48.8527], 'Nach dem Brand schöner als zuvor.'),
  P('Palais Garnier', '9e', 'macht', 270, 'note', [2.3317, 48.8719], 'Gold, Marmor und ein Kronleuchter.'),
  { type: 'trap', name: 'Louvre', price: 180, icon: 'pyramid', geo: [2.3359, 48.861], quip: 'Das meistbesuchte Museum der Welt.' },
  P('Élysée-Palast', '8e', 'macht', 290, 'flag', [2.3166, 48.8705], 'Der Präsident wohnt ab jetzt zur Miete.'),
  { type: 'police', name: 'Razzia', icon: 'police', quip: 'Die Polizei nimmt dich mit. Direkt ins Gefängnis.' },
  P('Tour Montparnasse', '15e', 'skyline', 300, 'skyscraper', [2.322, 48.8421], 'Der beste Blick auf Paris, weil man den Turm selbst nicht sieht.'),
  P('Bibliothèque nationale', '13e', 'skyline', 310, 'books', [2.3758, 48.8335], 'Vier Türme wie aufgeklappte Bücher.'),
  { type: 'boat', name: 'Seine-Boot', icon: 'boat', quip: 'Leinen los. Das Boot bringt dich zum nächsten Wahrzeichen.' },
  P('La Défense', null, 'skyline', 330, 'arche', [2.2358, 48.8928], 'Glas, Stahl und sehr wichtige Meetings.'),
  M('Concorde', [2.321, 48.8656]),
  E('mode', 'Fashion Week', 'hanger', 'Ganz Paris ist ein Laufsteg. Zieh eine Karte.'),
  P('Fondation Louis Vuitton', '16e', 'luxus', 370, 'sails', [2.2633, 48.8766], 'Zwölf Segel aus Glas im Bois de Boulogne.'),
  { type: 'ticket', name: 'Luxussteuer', fee: 100, icon: 'gem', quip: 'Wer hier wohnen will, zahlt erst mal 100 € Steuer. Sie landen im Topf.' },
  P('Champs-Élysées', '8e', 'luxus', 400, 'avenue', [2.3075, 48.8697], 'Die teuerste Adresse auf dem Brett.'),
].map((t, id) => ({ id, ...t }));

/** Ändert sich, sobald Felder andere werden. Gespeicherte Partien passen dann nicht mehr. */
export const BOARD = TILES.map((t) => `${t.type}:${t.name}:${t.price ?? ''}`).join('|');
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

// Brettform: 40 Felder, vier große Ecken und neun Felder je Seite.
// cw/ch: Ecke, ew: Breite der Felder oben und unten, eh: Höhe der Felder links und rechts.
// lx/ly ist der Platz der Figuren innen neben dem Feld.
const GAP = 3;
const stage = (w, h, cw, ch, pad) => ({ w, h, cw, ch, ew: (w - 2 * cw) / 9, eh: (h - 2 * ch) / 9, pad });
export const STAGE = stage(1060, 860, 120, 106, 27);
export const tallStage = (w, h) => stage(w, h, Math.round(w * 0.158), Math.round(Math.max(60, Math.min(112, h * 0.135))), 15);
export function layout(g = STAGE) {
  const { w, h, cw, ch, ew, eh, pad } = g;
  // k-tes Feld einer Seite (0 = Ecke am Anfang), Abstand der Mitte von dieser Ecke
  const along = (k, corner, step) => (k === 0 ? corner / 2 : corner + (k - 0.5) * step);
  return TILES.map((_, i) => {
    const side = Math.floor(i / 10), k = i % 10, corner = k === 0;
    const a = side % 2 ? along(k, ch, eh) : along(k, cw, ew);
    const [x, y] = [[a, ch / 2], [w - cw / 2, a], [w - a, h - ch / 2], [cw / 2, h - a]][side];
    const tw = (corner || side % 2 ? cw : ew) - GAP, th = (corner || side % 2 === 0 ? ch : eh) - GAP;
    const nx = corner ? [-1, 1, 1, -1][side] : [0, 1, 0, -1][side], ny = corner ? [-1, -1, 1, 1][side] : [-1, 0, 1, 0][side];
    return { x, y, tw, th, nx, ny, corner, side, lx: x - nx * (tw / 2 + pad), ly: y - ny * (th / 2 + pad) };
  });
}
