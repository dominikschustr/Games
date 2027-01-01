# Pleite in Paris

Ein Brettspiel für 2 bis 8 Leute, jeder im eigenen Browser. Kaufen, ausbauen, streiken, pleitegehen.

## Starten

```bash
npm install
npm start
```

Dann http://localhost:3011 öffnen. Im gleichen WLAN können andere über die Adresse mitspielen,
die beim Start im Terminal steht. Anderer Port: `PORT=8080 npm start`.

Raum öffnen, Link verschicken, fertig. Wer allein ist, fügt Computergegner hinzu.

## Spielarten

**Klassisch** (Standard): kaufen, Miete kassieren, ganze Viertel sammeln, gleichmäßig ausbauen,
verpfänden, handeln, versteigern. Mit Gefängnis, Razzia, Strafen-Topf im Park und sechs Ereignisfeldern.

Gehandelt wird jederzeit, auch wenn man nicht dran ist: Geld und Orte, mit Gegenangebot.

**Pariser Chaos**: zusätzlich mit allem, was unten steht.

## Besonderheiten im Pariser Chaos

- **Tauben** setzen sich jede Runde auf ein Feld; dort gibt es keine Miete.
- **Métro**: auf jeder Station einmal umsteigen.
- **Wahrzeichen**: Die Schlange wächst, wer landet, zahlt alles.
- **Stadtereignisse** alle drei Runden, **Gegenstände** von Ereigniskarten.
- Verbindung weg? Neu laden genügt. Nach 20 Sekunden übernimmt der Autopilot, bis du zurück bist.

## Aufbau

| Ort | Inhalt |
| --- | --- |
| `shared/board.js` | Felder, Preise, Figuren, Gegenstände, Brettform |
| `server/engine.js` | Spielregeln, ohne Netzwerk |
| `server/cards.js` | Ereigniskarten, ein Stapel je Feld (Métro-Chaos, Flohmarkt, Nacht der Museen, 14. Juli, Seine-Boot, Fashion Week): hier neue Karten ergänzen |
| `server/bot.js` | Computergegner und Autopilot |
| `server/room.js`, `server/index.js` | Räume, Verbindungen, Webserver |
| `public/` | Oberfläche, Zeichnungen, Stadtplan, Geräusche |

Tests: `npm test`

Räume liegen nur im Arbeitsspeicher. Ein Neustart des Servers beendet laufende Partien.

## GitHub Pages (ohne Server)

Spielen: https://dominikschustr.github.io/Games/

`npm run build` erzeugt in `dist/` eine Fassung, die nur aus Dateien besteht. `.github/workflows/pages.yml`
testet, baut und veröffentlicht sie bei jedem Push auf `main` (einmalig unter *Settings → Pages → Source*
„GitHub Actions“ wählen).

- Der Raum läuft im Browser des **Gastgebers**, die anderen verbinden sich per WebRTC direkt mit ihm.
  Seine Seite muss offen bleiben, am besten auf einem Computer.
- Der Spielstand liegt im Browser des Gastgebers. Nach dem Neuladen geht die Partie weiter.
- Den Kontakt vermittelt der kostenlose Dienst von PeerJS (`0.peerjs.com`). Manche Firmennetze blockieren das.
- Der Gastgeber könnte theoretisch schummeln, weil bei ihm alles läuft. Für Runden unter Freunden ist das in Ordnung.

## Ins Internet stellen (Render)

Render braucht das Projekt in einem GitHub-, GitLab- oder Bitbucket-Repository.

1. Privates Repository anlegen und das Projekt hochladen.
2. Auf https://render.com ein Konto anlegen und mit dem Git-Anbieter verbinden.
3. **New > Blueprint** wählen und das Repository auswählen. Die Einstellungen stehen in `render.yaml`.
4. Die angezeigte `onrender.com`-Adresse öffnen, Raum öffnen, Link verschicken.

Im Gratis-Tarif schläft der Server nach 15 Minuten ohne Besuch ein. Der nächste Aufruf dauert dann
etwa eine Minute. Solange jemand im Raum ist, bleibt er wach.

Andere Anbieter: Das `Dockerfile` läuft überall, wo WebSockets erlaubt sind.
Wichtig: nur **eine** Instanz, weil die Räume im Arbeitsspeicher liegen.

Stadtgrenze im Stadtplan: geo.api.gouv.fr (Etalab). Verlauf der Seine: © OpenStreetMap-Mitwirkende (ODbL).
