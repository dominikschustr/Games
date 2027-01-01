import { TILES } from '../shared/board.js';

// Ereigniskarten, ein Stapel je Ereignisfeld. run(g, p) führt die Wirkung aus.
// text ist die Geschichte, fx sagt knapp, was passiert. chaos: true gibt es nur im Chaos-Modus.
const gain = (n) => (g, p) => g.money(p, n);
const lose = (n, why) => (g, p) => g.charge(p, n, null, why);
const jail = (g, p) => g.arrest(p);
const lawyer = (g, p) => { p.passes++; };
const item = (g, p) => g.giveItem(p);
const step = (n) => (g, p) => g.walk(p, n);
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

const again = (g) => { g.turn.extra++; };
const shield = (g, p) => { p.shield = true; };
const byWorth = (g) => [...g.alive].sort((a, b) => g.netWorth(b) - g.netWorth(a));
const pass = (g, from, to, n) => { const k = Math.min(n, from.money); g.money(from, -k); g.money(to, k); };
/** Der Reichste unter den anderen zahlt an dich. */
const robRich = (n) => (g, p) => { const q = byWorth(g).find((x) => x !== p); if (q) pass(g, q, p, n); };
const levelOut = (n) => (g) => { const list = byWorth(g); if (list.length > 1) pass(g, list[0], list.at(-1), n); };
const richDouble = (g, p) => { const q = byWorth(g).find((x) => x !== p); if (q) q.stink = true; };
/** Alle zahlen in den Topf, du auch. */
const allPay = (n) => (g) => { for (const q of g.alive) { const k = Math.min(n, q.money); g.money(q, -k); g.pot += k; } };
const halfPot = (g, p) => { const n = Math.floor(g.pot / 2); g.pot -= n; g.money(p, n); g.emit('note', { text: n ? `Im Topf waren ${n * 2} €. Die Hälfte gehört ${p.name}.` : 'Der Topf war leider leer.' }); };
const gamble = (win, loss, why) => (g, p) => {
  const ok = g.die() > 3;
  g.emit('note', { text: ok ? `${p.name} hat Glück!` : `${p.name} hat Pech.` });
  if (ok) g.money(p, win); else g.charge(p, loss, null, why);
};
const payDice = (n, why) => (g, p) => { const d = g.die(); g.emit('note', { text: `Gewürfelt: ${d}. Das macht ${d * n} €.` }); g.charge(p, d * n, null, why); };
/** Platz mit einem zufälligen Mitspieler tauschen. Keiner zahlt dabei Miete. */
const swap = (g, p) => {
  const free = others(g, p).filter((q) => !q.stuck);
  if (!free.length) return;
  const q = g.pick(free), from = p.pos;
  p.pos = q.pos; q.pos = from;
  g.emit('jump', { p: p.id, to: p.pos }); g.emit('jump', { p: q.id, to: q.pos });
  g.emit('note', { text: `${p.name} und ${q.name} tauschen die Plätze.` });
};

const AGAIN = 'Du würfelst noch einmal', FREE = 'Deine nächste Miete entfällt', SWAP = 'Platztausch mit einem Mitspieler';
const JAIL = 'Ab ins Gefängnis', LAWYER = 'Anwaltskarte: einmal raus aus dem Gefängnis', ITEM = 'Du bekommst einen Gegenstand';

export const DECKS = {
  metro: [
    { title: 'Letzte Métro', text: 'Du schaffst es durch die Tür. Dein Croissant nicht.', fx: '3 Felder vor', run: step(3) },
    { title: 'Verschollen in Châtelet', text: 'Du suchst den Ausgang seit Dienstag. Inzwischen grüßen dich die Ratten.', fx: '2 Felder zurück', run: step(-2) },
    { title: 'Nur kurz umsteigen', text: 'Vierzehn Treppen, ein Laufband und ein Mann mit Panflöte.', fx: 'Weiter zur nächsten Métro-Station', run: visit((t) => t.type === 'metro') },
    { title: 'Ticketkontrolle', text: 'Dein Ticket klebt am Kaugummi. Der Kaugummi klebt am Kontrolleur.', fx: '60 € Strafe', run: lose(60, 'Schwarzfahren') },
    { title: 'Akkordeon in Linie 6', text: 'Du kannst genau ein Lied. Der ganze Wagen zahlt, damit du aufhörst.', fx: '+80 €', run: gain(80) },
    { title: 'Koffer vertauscht', text: 'In deinem sind jetzt neun Kilo Camembert. Der Waggon bittet dich auszusteigen.', fx: 'Weiter zur Gare du Nord', run: visit((t) => t.type === 'start') },
    { title: 'Über die Sperre gesprungen', text: 'Die Jury gibt dir eine 9,5. Die Jury trägt leider Uniform.', fx: JAIL, run: jail },
    { title: 'Der Sitz ist noch warm', text: 'Beunruhigend warm. Du bleibst trotzdem sitzen.', fx: AGAIN, run: again },
    { title: 'Zwei Türen, zwei Züge', text: 'Du und ein Mitspieler steigt gleichzeitig in den falschen ein.', fx: SWAP, run: swap },
    { title: 'Rolltreppe außer Betrieb', text: 'Seit 1998. Ein Techniker wurde gesichtet, aber nie bestätigt.', fx: '1 Feld zurück', run: step(-1) },
    { title: 'Verspätung, amtlich', text: 'Die Métro bescheinigt dir schriftlich, dass du existierst. Nur später.', fx: FREE, run: shield },
    { title: 'Schal in der Tür', text: 'Er ist jetzt in Versailles. Manchmal schreibt er.', fx: '−45 €', run: lose(45, 'Neuer Schal') },
    { title: 'Falsche Weste', text: 'Alle halten dich für Personal. Du schickst sie überzeugend in die falsche Richtung.', fx: '40 € Gehalt, plus 40 € je eigene Station', run: (g, p) => g.money(p, 40 + 40 * g.ownedTiles(p.id).filter((i) => TILES[i].type === 'metro').length) },
    { chaos: true, title: 'Generalstreik', text: 'Heute streikt sogar der Streik.', fx: 'Diese Runde zahlt niemand Miete', run: (g) => g.startEvent('strike') },
  ],
  markt: [
    { title: 'Ein echter Picasso', text: 'Unterschrieben mit „Pikasso“. Ein Tourist nimmt ihn trotzdem.', fx: '+120 €', run: gain(120) },
    { title: 'Omas Lampe', text: 'Gestern hässlich, heute „Vintage“.', fx: '+70 €', run: gain(70) },
    { title: '50 kleine Eiffeltürme', text: 'Der Verkäufer hat fünf gesagt. Du hast genickt.', fx: '−50 €', run: lose(50, 'Eiffeltürme') },
    { title: 'Stuhl von Ludwig XV.', text: 'Auf der Unterseite klebt noch das Preisschild vom Baumarkt.', fx: '−90 €', run: lose(90, 'Antiker Baumarktstuhl') },
    { title: 'Feilschen auf Pariser Art', text: 'Du seufzt so lange, bis alle nachgeben.', fx: 'Jeder gibt dir 20 €', run: collect(20) },
    { title: 'Das Sofa passt nicht in die Métro', text: 'Du hast es trotzdem versucht. Zur Hauptverkehrszeit.', fx: '3 Felder zurück', run: step(-3) },
    { title: 'Anwalt, gebraucht', text: 'Leichte Kratzer, redet aber noch.', fx: LAWYER, run: lawyer },
    { title: 'Eichhörnchen mit Béret', text: 'Ausgestopft. Es schaut dich an, als wüsste es, was du dafür bezahlt hast.', fx: 'Glückssache: +150 € oder −70 €', run: gamble(150, 70, 'Eichhörnchen mit Béret') },
    { title: 'Napoleons Hut', text: 'Auf dem Etikett steht „Karneval, Einheitsgröße“.', fx: '−60 €', run: lose(60, 'Napoleons Hut') },
    { title: 'Fremdes Familiensilber', text: 'Du verkaufst aus Versehen den Besteckkasten des reichsten Mitspielers.', fx: 'Der Reichste gibt dir 60 €', run: robRich(60) },
    { title: 'Die Drehorgel', text: 'Du drehst einmal. Sie hört nicht mehr auf. Alle brauchen Ohrstöpsel.', fx: 'Alle zahlen 25 € in den Topf', run: allPay(25) },
    { title: 'Liebesbriefe von 1920', text: 'Sie sind an dich adressiert. Unheimlich, aber wertvoll.', fx: '+110 €', run: gain(110) },
    { title: 'Zu schnell genickt', text: 'Du wolltest eine Vase und hast dein Leben getauscht.', fx: SWAP, run: swap },
    { chaos: true, title: 'Wühltisch', text: 'Ganz unten liegt etwas, das sich bewegt.', fx: ITEM, run: item },
    { chaos: true, title: 'Kiste voller Krempel', text: 'Die Hälfte davon gehörte mal dir.', fx: ITEM, run: item },
  ],
  museum: [
    { title: 'Die Mona Lisa zwinkert', text: 'Nur dir. Und den 400 Leuten mit Selfiestick vor dir.', fx: 'Weiter zum Louvre', run: to('Louvre') },
    { title: 'Moderne Kunst', text: 'Du hast dein Baguette liegen lassen. Es heißt jetzt „Einsamkeit II“.', fx: '+150 €', run: gain(150) },
    { title: 'Seerosen für alle', text: 'Dein Poster hängt schief. Der Kurator nennt es mutig.', fx: '+90 €', run: gain(90) },
    { title: 'Vernissage', text: 'Niemand versteht die Kunst, alle verstehen den Champagner.', fx: 'Du gibst jedem 25 €', run: treat(25) },
    { title: 'Nicht anfassen!', text: 'Die Skulptur hatte vorher zwei Arme.', fx: '−100 €', run: lose(100, 'Kaputte Skulptur') },
    { title: 'Nachts im Museum', text: 'Du bist auf einer Bank eingeschlafen. Drei Besucher haben dich bewertet.', fx: '2 Felder zurück', run: step(-2) },
    { title: 'Kunstliebender Anwalt', text: 'Er redet zwei Stunden über Rodin. Du hörst zu. Das zahlt sich aus.', fx: LAWYER, run: lawyer },
    { title: 'Audioguide auf Finnisch', text: 'Du verstehst kein Wort. Beim dritten Bild weinst du trotzdem.', fx: '+60 €', run: gain(60) },
    { title: 'Die Statue hat geblinzelt', text: 'Es war der Pantomime von der Brücke. Er macht hier Nachtschicht.', fx: AGAIN, run: again },
    { title: 'Seit 47 Jahren falsch herum', text: 'Du drehst das Gemälde um. Jetzt ist es ein Pferd. Der Direktor weint.', fx: '+130 €', run: gain(130) },
    { title: 'Ab ins Grüne', text: 'Nach 900 Porträts mit Halskrause brauchst du einen Stuhl im Park.', fx: 'Weiter zum Jardin du Luxembourg', run: visit((t) => t.type === 'park') },
    { title: 'Stille Auktion', text: 'Du hast nur geniest. Es zählte als Gebot.', fx: 'Du zahlst 20 € je Würfelauge', run: payDice(20, 'Geniestes Gemälde') },
    { title: 'Sehr höflicher Dieb', text: 'Er klaut deinen Mantel und hängt dir einen besseren hin.', fx: FREE, run: shield },
    { chaos: true, title: 'Fundbüro im Museum', text: '„Das gehört bestimmt Ihnen.“ Tut es nicht.', fx: ITEM, run: item },
  ],
  juillet: [
    { title: 'Falsch abgebogen', text: 'Du wolltest nur Brot holen. Jetzt führst du die Militärparade an.', fx: 'Weiter zu den Champs-Élysées', run: to('Champs-Élysées') },
    { title: 'Balkon mit Eiffelturmblick', text: 'Man sieht ihn, wenn man sich weit rauslehnt und daran glaubt.', fx: '+120 €', run: gain(120) },
    { title: 'Ball der Feuerwehr', text: 'Du tanzt auf dem Löschwagen. Alle zahlen, damit es dabei bleibt.', fx: 'Jeder gibt dir 30 €', run: collect(30) },
    { title: 'Brandschutz', text: 'Der Prüfer findet deine Fonduegeräte. Alle elf.', fx: '25 € je Ausbaustufe', run: (g, p) => {
      const levels = g.ownedTiles(p.id).reduce((n, i) => n + g.tiles[i].level, 0);
      g.charge(p, levels * 25, null, 'Brandschutz');
    } },
    { title: 'Sturm auf die Bastille', text: 'Du kommst 200 Jahre zu spät, aber mit Anwalt.', fx: LAWYER, run: lawyer },
    { title: 'Böller im Hof', text: 'Madame Dubois aus dem dritten Stock hat Notizen gemacht. Mit Uhrzeit.', fx: '−70 €', run: lose(70, 'Ruhestörung') },
    { title: 'Zu viel Revolution', text: 'Du hast das Rathaus gestürmt. Es war Tag der offenen Tür.', fx: JAIL, run: jail },
    { title: 'Spendenbox am falschen Tisch', text: 'Jemand hat sie vor dir abgestellt. Du klärst das nicht auf.', fx: 'Du bekommst die Hälfte vom Topf', run: halfPot },
    { title: 'Sollen sie doch Kuchen essen', text: 'Du sagst es als Scherz. Historisch kein guter Ort dafür.', fx: '−80 €', run: lose(80, 'Kuchen für alle') },
    { title: 'Liberté, Égalité, Portemonnaie', text: 'Die Nationalversammlung tagt auf deinem Balkon und beschließt Umverteilung.', fx: 'Der Reichste gibt dem Ärmsten 100 €', run: levelOut(100) },
    { title: 'Die Marseillaise', text: 'Du kennst nur die erste Zeile. Die aber sehr laut.', fx: '+65 €', run: gain(65) },
    { title: 'Rakete rückwärts', text: 'Sie flog nach unten. Alle rennen. Du am schnellsten.', fx: AGAIN, run: again },
    { title: 'Salut mit 21 Baguettes', text: 'Sie werden feierlich gebrochen. Die Stadtreinigung ist nicht gerührt.', fx: 'Alle zahlen 20 € in den Topf', run: allPay(20) },
    { chaos: true, title: 'Tauben auf der Flucht', text: 'Das Feuerwerk war ihnen zu laut. Sie ziehen zu jemandem mit Geld.', fx: 'Tauben zum reichsten Mitspieler', run: (g, p) => {
      for (const q of others(g, p).sort((a, b) => g.netWorth(b) - g.netWorth(a))) { const t = g.ownedTiles(q.id); if (t.length) return g.movePigeon(g.pick(t)); }
    } },
  ],
  seine: [
    { title: 'Bateau Mouche', text: 'Du winkst allen auf den Brücken. Niemand winkt zurück. Es ist Paris.', fx: 'Weiter zum nächsten Wahrzeichen', run: visit((t) => t.type === 'trap') },
    { title: 'Handy in der Seine', text: 'Es filmt jetzt Fische. Der Kanal läuft besser als deiner.', fx: '−110 €', run: lose(110, 'Neues Handy') },
    { title: 'Magnetangeln', text: 'Ein Fahrrad. Noch ein Fahrrad. Ein Tresor!', fx: '+160 €', run: gain(160) },
    { title: 'Liebesschloss', text: 'Die Stadt schneidet es von der Brücke. Die Beziehung war schon vorher durch.', fx: '−40 €', run: lose(40, 'Schlossentsorgung') },
    { title: 'Mutprobe', text: 'Du bist in die Seine gesprungen. Die anderen waren zum Glück klüger.', fx: 'Jeder gibt dir 30 €', run: collect(30) },
    { title: 'Der Pantomime', text: 'Er macht dich nach. Alle lachen, er teilt die Einnahmen. Wortlos.', fx: '+90 €', run: gain(90) },
    { title: 'Kapitän in der Mittagspause', text: 'Sie dauert zwei Stunden. Das Boot treibt so lange rückwärts.', fx: '2 Felder zurück', run: step(-2) },
    { title: 'Kreuzfahrt der Ratten', text: 'Sie haben die bessere Kabine. Und das Buffet.', fx: '−35 €', run: lose(35, 'Rattenbuffet') },
    { title: 'Der Bücherstand am Ufer', text: 'Dein Ratgeber heißt „Reich werden in Paris“. Seite eins: Ratgeber verkaufen.', fx: '+75 €', run: gain(75) },
    { title: 'Der Pont Neuf', text: 'Die „neue Brücke“ ist die älteste der Stadt. Du erklärst das allen, bis sie zahlen.', fx: 'Jeder gibt dir 15 €', run: collect(15) },
    { title: 'Rettungsring', text: 'Er steht dir ausgezeichnet. Du behältst ihn im Restaurant an.', fx: FREE, run: shield },
    { title: 'Hut über Bord', text: 'Du und ein Mitspieler springt demselben Hut hinterher. Er gehörte keinem von euch.', fx: SWAP, run: swap },
    { title: 'Der Käsefrachter', text: 'Vierzig Tonnen Roquefort sind gekentert. Die Fische ziehen aus.', fx: 'Glückssache: +140 € oder −60 €', run: gamble(140, 60, 'Roquefort-Bergung') },
    { chaos: true, title: 'Flaschenpost', text: 'Absender: du, nach dem letzten Silvester.', fx: ITEM, run: item },
  ],
  mode: [
    { title: 'Erste Reihe', text: 'Jemand mit sehr großer Sonnenbrille will unbedingt deinen Platz.', fx: '+140 €', run: gain(140) },
    { title: 'Entdeckt!', text: 'Du wolltest nur zur Toilette und warst plötzlich auf dem Laufsteg.', fx: '+100 €', run: gain(100) },
    { title: 'Neues Outfit', text: 'Es ist ein Müllsack. Aber einer mit Konzept.', fx: '−130 €', run: lose(130, 'Designer-Müllsack') },
    { title: 'Einladung zur Schau', text: 'Dresscode: „Mut“. Du kommst in Jogginghose und giltst als Genie.', fx: 'Weiter zur Fondation Louis Vuitton', run: to('Fondation Louis Vuitton') },
    { title: 'Absatz gegen Kopfsteinpflaster', text: 'Es steht 0 zu 1.', fx: '3 Felder zurück', run: step(-3) },
    { title: 'Aftershow-Party', text: 'Du hast „Ich lade euch ein“ gesagt. Auf Französisch. Aus Versehen.', fx: 'Du gibst jedem 25 €', run: treat(25) },
    { title: 'Gefälschte Handtaschen', text: 'Auf allen vierzig steht „Schanell“.', fx: JAIL, run: jail },
    { title: 'Béret-Pflicht', text: 'Ab heute müssen alle eins tragen. Du hast zufällig vierhundert dabei.', fx: 'Jeder gibt dir 25 €', run: collect(25) },
    { title: 'Pudel im Partnerlook', text: 'Er trägt dasselbe wie du. Alle sind sich einig, wem es besser steht.', fx: '−75 €', run: lose(75, 'Trostoutfit') },
    { title: 'Der neue Trend: Baguette', text: 'Man trägt es quer.', fx: '+120 €', run: gain(120) },
    { title: 'Sonnenbrille bei Nacht', text: 'Sehr schick. Der Brunnen kam überraschend.', fx: '1 Feld zurück', run: step(-1) },
    { title: 'Umkleide verwechselt', text: 'Ein Mitspieler läuft jetzt als du herum. Überzeugend.', fx: SWAP, run: swap },
    { title: 'Die Augenbraue', text: 'Die strengste Kritikerin von Paris hebt eine. Mehr Lob gibt es nicht.', fx: AGAIN, run: again },
    { title: 'Buffet mit einer Olive', text: 'Der reichste Mitspieler hat sie gegessen. Das spricht sich herum.', fx: 'Der Reichste zahlt die nächste Miete doppelt', run: richDouble },
    { chaos: true, title: 'Goodie Bag', text: 'Drei Parfümproben und etwas Brauchbares.', fx: ITEM, run: item },
  ],
};
