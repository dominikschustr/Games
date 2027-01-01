// "C'est la vie"-Karten. run(g, p) führt die Wirkung aus.
const gain = (n) => (g, p) => g.money(p, n);
const lose = (n, why) => (g, p) => g.charge(p, n, null, why);

export const CARDS = [
  { icon: '🥐', title: 'Croissant-Lotterie', text: 'In deinem Croissant steckt ein Goldzahn. Der Juwelier zahlt 120 ₣.', run: gain(120) },
  { icon: '🎻', title: 'Straßenmusik', text: 'Du spielst Akkordeon in der Métro. Die Leute zahlen 80 ₣, damit du aufhörst.', run: gain(80) },
  { icon: '🎬', title: 'Statistenrolle', text: 'Du läufst schlecht gelaunt durch einen Kunstfilm. 100 ₣ Gage.', run: gain(100) },
  { icon: '🧾', title: 'Ein Wasser, bitte', text: 'Auf der Terrasse kostete das Wasser 70 ₣. Mit Aussicht.', run: lose(70, 'Wasser mit Aussicht') },
  { icon: '💩', title: 'Glückstreffer', text: 'Eine Taube hat deinen Mantel getroffen. Reinigung: 50 ₣.', run: lose(50, 'Reinigung') },
  { icon: '🛵', title: 'Falsche Spur', text: 'Dein Navi sagt: „Im Kreisverkehr bitte verzweifeln.“ Ab in den Kreisel!', run: (g, p) => g.jam(p) },
  { icon: '🏃', title: 'Letzte Métro', text: 'Du rennst, obwohl es dir egal war. 3 Felder vor.', run: (g, p) => g.walk(p, 3) },
  { icon: '🥖', title: 'Baguette vergessen', text: 'Ohne Brot gehst du nirgendwohin. 2 Felder zurück.', run: (g, p) => g.walk(p, -2) },
  { icon: '🧳', title: 'Koffer vertauscht', text: 'Zurück zur Gare du Nord. Immerhin gibt es dort 200 ₣.', run: (g, p) => g.walk(p, 32 - p.pos) },
  { icon: '🍾', title: 'Runde für alle', text: 'Du hast aus Versehen „für alle“ gesagt. Jeder Mitspieler bekommt 25 ₣ von dir.', run: (g, p) => {
    for (const q of g.alive) if (q !== p) { const n = Math.min(25, p.money); g.money(p, -n); g.money(q, n); }
  } },
  { icon: '🎂', title: 'Geburtstag!', text: 'Du behauptest, heute Geburtstag zu haben. Alle geben dir 30 ₣.', run: (g, p) => {
    for (const q of g.alive) if (q !== p) { const n = Math.min(30, q.money); g.money(q, -n); g.money(p, n); }
  } },
  { icon: '🎁', chaos: true, title: 'Fundbüro', text: 'Niemand vermisst es, also gehört es dir. Du bekommst einen Gegenstand.', run: (g, p) => g.giveItem(p) },
  { icon: '🧹', title: 'Hygienekontrolle', text: 'Jedes deiner Lokale kostet 25 ₣ pro Stufe. Der Inspektor nimmt auch Kuchen.', run: (g, p) => {
    const levels = g.ownedTiles(p.id).reduce((n, i) => n + g.tiles[i].level, 0);
    g.charge(p, levels * 25, null, 'Hygienekontrolle');
  } },
  { icon: '🐦', chaos: true, title: 'Taubenfreund', text: 'Du hast Jacqueline gefüttert. Sie fliegt sofort zum reichsten Mitspieler.', run: (g, p) => {
    const rich = g.alive.filter((q) => q !== p).sort((a, b) => g.netWorth(b) - g.netWorth(a));
    for (const q of rich) { const t = g.ownedTiles(q.id); if (t.length) return g.movePigeon(g.pick(t)); }
  } },
  { icon: '📣', chaos: true, title: 'Spontanstreik', text: 'Du hast „Streik“ geflüstert. Mehr braucht es hier nicht.', run: (g) => g.startEvent('strike') },
  { icon: '🖼️', title: 'Kunstkenner', text: 'Dein Kaffeefleck wird als Spätwerk verkauft. 150 ₣.', run: gain(150) },
];
