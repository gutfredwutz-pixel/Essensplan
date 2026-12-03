# Essensplan → persönliche Allround-App

Gemeinsame App von Jakob und seiner Freundin Frieda. Sprache überall Deutsch (UI, Antworten, Commit-Nachrichten). Jakob nutzt die App fast nur auf dem iPhone als Home-Bildschirm-App (PWA), arbeitet am iPad. Er ist kein Entwickler: Erklärungen kurz, ohne Fachjargon, Schritte nummeriert.

## Wohin es geht

- Die App wird zur **Allround-App**. Essen (Einkaufsliste, Essenswoche, Rezepte, Nährstoffe) ist künftig nur noch ein Bereich. Dazu kommen **Schlaf**, **tägliche To-dos** und **Nachrichten**, die für Jakob interessant sind.
- Geplanter Aufbau: Startbildschirm mit Übersicht, dahinter je ein Modul. Vorher den Code in Module aufteilen (siehe „Aufbau“): `app.js` hat über 2000 Zeilen.
- **Das Design wird komplett neu gemacht.** Die aktuelle Optik (Glas-Look, hellblauer Verlauf, farbige Wochentage) ist ausdrücklich **kein Vorbild**. Nur die Geschmacksregeln unten gelten weiter. Vor dem Neubau mit Jakob die Richtung klären, am besten mit 2 bis 3 Entwürfen als Bilder.
- Schlaf: Eine Web-App kommt nicht an Apple-Health-Daten. Möglich: selbst eintragen oder per iOS-Kurzbefehl täglich an die App schicken. Echte HealthKit-Anbindung bräuchte eine native iOS-App (Mac + Xcode).
- Nachrichten: Quellen (RSS) über die Supabase-Funktion holen, von der KI kurz zusammenfassen lassen.

## Geschmacksregeln (gelten für jedes Design)

- **Neu (3. Dez. 2026): Alle Hauptseiten in grauen Kästen wie Start** (`#1C1C1E`, 16 px Ecken, ohne Rand; `boxify` in `start.js` macht aus jeder Überschrift `.sh` bis zur nächsten einen Kasten `.gbox`, `.sh.join` bleibt im Kasten davor). Das ersetzt die folgende ältere Regel für Seiten; innerhalb der Kästen weiter Textzeilen. Plus immer als weißer Kreis mit schwarzem Plus, nie loses „+“; Hauptaktion einer Seite als großes Plus oben rechts (`#tadd`, `headPlus`).
- (Alt) **Keine Kästen, keine runden Pillen-Knöpfe.** Zwischen Themen (Abschnitten) eine feine, dezente Linie (Jakob, Ende Nov. 2026: sonst unübersichtlich), aber keine Linien zwischen einzelnen Zeilen. Inhalte stehen als reine Textzeilen auf Schwarz, mit Abstand statt Rahmen (Look wie iOS-Notizen, aber ohne gruppierte Kästen). Abgerundete Karten mit Inhalt drauf wirken für Jakob nach KI-Look; sie wurden zweimal abgelehnt. Hervorgehobenes und Auswahl in Weiß, nicht in Farbe (kein Gelb, kein Orange); Auswahl-Knöpfe als Text. Haken: weißer Kreis, schwarzer Haken, kein Orange.

- Lange Listen zum Auswählen (z. B. Suche) bekommen feine Linien zwischen den Zeilen (`.ln.sep`, Jakob Dez. 2026: sonst „unclean“). Eingabefelder ohne Kasten, kein Plus daneben: reiner Text mit grauem Platzhalter, Enter übernimmt.
- Unterseiten in Sheets haben oben links „‹ Zurück“ (erscheint automatisch, sobald `sheetBack` gesetzt ist, `showSheetBack` in `app.js`) und führen zur vorigen Seite, nie zum Start. Die Pille oben bleibt beim Scrollen stehen (`.sheet .grab` sticky mit schwarzem Streifen).
- Statistik-Reihenfolge (Jakob, Dez. 2026): Schlaf, Kalorien + Nährstoffe zusammen (ohne Linie, `.sh.join`), Training, Gewicht („im Schnitt … am Tag“ über den Zeitraum), Mehr, Ziele.
- Statistik: Schlaf- und Trainingsbalken gedrückt halten zeigt oben rechts den Wert des Balkens (Woche: nur Wochentag, Monat: Wochentag + Tag; Dauer, Uhrzeiten), Finger über die Balken fahren wechselt (`barScrub` in `start.js`).
- Statistik/Nährwerte: Nährstoff-Gruppen als Kreise (3 oben, 2 unten, `.rgs`), Füllung = Anteil, Farbe = Bewertung, Antippen öffnet die Liste (`openNutList`). Keine Liste direkt auf der Seite.
- **Eckige Kästen erlaubt** (Jakob, Dez. 2026): Wo viel Text und Zahlen zusammenkommen und bei antippbarem grauem Text: weißer 1-px-Strich, Ecken nicht gerundet (`.nbox`, `.qbox`). Detailseiten (`openNutDetail`) über `detailLayout`: oben Kasten mit allen Werten, darunter Erklärungen je Wert (`.nex`), dann „Genauer hingeschaut“ (`nutAnalysis`, feste Regeln mit Rechenbeispielen). Standard-Mahlzeiten im Eintragen-Fenster als eckige Kästen.
- Statistik: Knopf „Wochenschnitt“ (bzw. Monats-/Jahresschnitt) neben Kalorien wechselt Kalorien + Nährstoffe zu „Heute“ und zurück (`statNutDay`).
- Keine Legenden und keine Bewertungswörter („gut“, „knapp“, „zu wenig“) bei Nährstoffen: die Farbe des Balkens reicht (Jakob, Dez. 2026).
- Keine grauen Bedienhinweise („antippen zum Ändern“, „tippen zum Suchen“). Was antippbar ist, zeigt das selbst: Zeile mit › rechts (Jakob, Dez. 2026).
- Kein typischer KI-Look: keine Mittelpunkte (·) als Trenner, lieber Slash oder Bindestrich; keine Rauten (#); keine überflüssigen Icons, Untertitel oder Texte, die nur wiederholen; keine ALL-CAPS-Labels.
- **Nichts bewegt sich von selbst.** Keine Dauer-Animationen, keine animierten Icons, kein Hochzählen. Bewegung nur als Antwort auf eine Aktion (Antippen, Wischen, Seitenwechsel, kurz Ring/Balken füllen beim Tageswechsel).
- **Symmetrie und Einheitlichkeit selbst prüfen**, auf allen Seiten, hell und dunkel, bevor etwas an Jakob geht. Gleiche Abstände unter Überschriften, gleiche Ränder, gleiche Elemente gleich gestaltet. Jakob hat „gedrungen“ sehr oft bemängelt: lieber großzügige Abstände.
- Aktueller Look (Nov. 2026): schwarz, flach, ohne Glanz und Schatten. Feedback beim Tippen = kurz minimal kleiner und heller, kein „Eindrücken“.
- Farbe mögen er und Frieda, aber nicht wahllos bunt. Texte müssen auf jedem Hintergrund gut lesbar sein.
- Sheets wie bei Apple: von unten, nach unten wegwischen, kein X, Hintergrund abgedunkelt und unscharf. Zurück in Unteransichten per Wischen nach rechts oder nach unten, nicht per Knopf ganz unten.
- Mikrofon als bekanntes Icon direkt im Textfeld, nicht als Text „Einsprechen“.
- Zahlen mit Dezimalkomma, Eingaben speichern sich sofort (kein Speichern-Knopf nötig).

## Stand des Umbaus (Ende Nov. 2026)

- Fünf Reiter unten mit Symbolen: Start, Statistik, Essen (Mitte), To-dos, News. Interne Reiter-IDs: `start`, `stat`, `list`/`cal`/`rec` (Essen, Umschalter Woche/Rezepte, Einkaufsliste über Wagen-Symbol oben rechts), `todo`, `news`; `nutri` = alte Tagesansicht der Nährstoffe („Einzelne Tage“).
- Neue Seiten in `start.js` (`PAGES.start/stat/todo/news`). Neue Sammlungen: `todos` (mit `repeat`, `doneDays`), `goals` (`days`), `sleep` (`bed`, `wake`), `training` (`kind`, `min`), jeweils mit `who`.
- Kopf überall gleich: Datum (Statistik: Zeitraum) → große Überschrift → ggf. Umschalter. Abstände stehen im CSS-Block „Einheitliche Abstände oben“ am Ende von `index.html`.
- Start: Schlaf als Zeitstrahl (Jakob mag den, nicht entfernen), Eintragen (Training, Gegessen), Heute (To-dos + Ziele), Vorschlag (was noch fehlt, ohne KI über `suggestFoods`), Essen.
- Kopf (Datum, Überschrift, Umschalter) steht beim Scrollen fest (`position:sticky`, CSS-Block „Fester Kopf“ am Ende von `index.html`); `stageClone` setzt ihn in der Wisch-Kopie an dieselbe Stelle.
- Nährwerte einzelner Tage: eigenes Fenster `openDayNut(tageZurück, zurück)` in `start.js` mit Pfeilen; Unterseiten führen per Wischen dorthin zurück (`ctx.home`). Erreichbar über Statistik > Nährstoffe > „Einzelne Tage“, Antippen der Kalorien, Essen > Woche > „Nährwerte“ und das Eintragen-Fenster. Den Umschalter „Tag“ in der Statistik gibt es nicht mehr (nur Woche/Monat/Jahr).
- Im Nährwerte-Fenster wechselt Wischen nach rechts/links den Tag (`.dnswipe`, eigener Touch-Handler; der Sheet-Handler ignoriert dort waagrechtes Wischen, zurück geht per Wischen nach unten).
- Statistik-Reihenfolge (Jakob, Nov. 2026): Schlaf ganz oben, dann Kalorien/Nährstoffe, Training, Ziele. Antippen öffnet Infos statt Eintragen: `openSleepInfo` (Schnitt, Nächte ≥ 7 h, Ein-/Aufwachzeit, Gleichmäßigkeit, Liste der Nächte), `openTrainInfo` (WHO: 150 min Ausdauer, 2 Krafttage pro Woche), `openKcalInfo` (Grundumsatz × Aktivität ± Ziel, einzelne Tage → `openDayNut`). Jakob wünscht sich allgemein: fast überall, wo Fragen entstehen, antippen für Infos.
- Statistik: Schlaf-Balken ab 0 mit 8-h-Linie, Training-Balken, Ziele als Tagesfelder, Kalorien groß, Nährstoffe als Menü mit Unterseiten (Sheets).
- Einstellungen: Menü mit Unterseiten (`setSub`), zurück per Wischen.
- Logo (Entwurf 3, mit Jakob ausgesucht Nov. 2026): zwei weiße Striche, rosa Punkt (`#ff7aa8`) rechts oberhalb, auf Schwarz. Quelle `icons/logo.svg`, PNGs daraus gerendert. Jakob mochte auch die flächige weiße Sonne mit Horizont-Schlitzen.
- Offen: Nährstoff-Darstellung weiter verbessern (Jakob hat noch Punkte), Training in den Kalorienbedarf einrechnen, Uni-Bereich, CSS aufräumen (viele Überschreib-Blöcke), `app.js` in Module teilen.
- Nächste große Punkte (mit Jakob besprochen, Ende Nov. 2026):
  1. **News**: Bereiche KI, Wirtschaft (inkl. auffällige Kursbewegungen/boomende Firmen), Politik Deutschland und Welt, ganz unten Weiterbildung/Arbeitsmarkt. Seriöse Quellen (Tagesschau u. a.) per RSS über die Supabase-Funktion, kurze KI-Zusammenfassungen zum Lesen in der Bahn, wenn möglich mit Bild aus dem Artikel.
     Quellen-Wunsch: Handelsblatt, FAZ, Heise, Tagesschau „und die besten“ (seriös). Wichtig: Artikel wirklich aufbereiten, lesbar für Nicht-Fachleute: Fachbegriffe kurz erklären und Zahlen einordnen (z. B. „DAX +300 Punkte“ = wie viel Prozent, ist das viel, warum). Achtung Bezahlschranken (Handelsblatt/FAZ): per RSS oft nur Teaser; offen damit umgehen und frei lesbare Quellen ergänzen.
  2. ~~Vorrat~~ und 3. ~~Start Essen~~: erledigt (Ende Nov. 2026), siehe unten „Vorrat und Vorschläge“.
  4. ~~Einkaufsliste neu~~ erledigt (Entwurf A): Überschrift „Einkaufsliste“, Eingabe ohne Plus mit Mikrofon, Bereiche als graue Namen, darunter „Fehlt deiner Woche“ (Plus rechts fügt hinzu, Name antippen zeigt Alternativen, Nährstoff antippen öffnet Karte `openNutInfo`), dann „Im Wagen“. Kein Personen-Punkt mehr. CSS-Block „Einkaufsliste (neu“ am Ende von `index.html`.
  5. Ladebildschirm beim Öffnen klären (Screenshot von Jakob abwarten; evtl. alter iOS-Startbildschirm, nach Neu-Hinzufügen weg).
- **Mitteilungen** (Web Push): Einstellungen > Mitteilungen, je Gerät und Person (Sammlung `push`, Doc-ID in `ep_push`). To-dos haben `remind` (Minuten vorher, `'off'`, Standard 15). Die Datenbank ruft jede Minute `push_tick()` auf (pg_cron, `supabase-push.sql`), die Funktion `push` (`supabase/functions/push/index.ts`, Verify JWT aus, keine Secrets) entscheidet und verschickt: Erinnerungen und höchstens 2 Anstupser am Tag (ab ca. 12 und 17:30 Uhr, nicht wenn in der Stunde ein To-do mit Uhrzeit ansteht). Signier-Schlüssel erzeugt die App beim ersten Einschalten, er liegt in `push_config` (nur Datenbank). Rückmeldung per `push_mark` mit Einmal-Token gegen doppelte Meldungen.
- `dev/screens.py` braucht Python-Playwright (`pip install playwright`), nutzt den vorinstallierten Chromium unter `/opt/pw-browsers/chromium`.

## Vorrat und Vorschläge (`vorrat.js`)

- Sammlung `pantry` (ganzer Haushalt): `name`, `qty`, `category`, `added`, `by`. Essen-Umschalter: Woche / Rezepte / Vorrat (Reiter-ID `pan`). Abgehakte Sachen der Einkaufsliste per „In den Vorrat“ übernehmen.
- Start: „Bald essen“ (Vorrat, der Lücken der letzten 7 Tage füllt, dann frische Sachen ab 3 Tagen, eigenes Rezept mit den meisten Zutaten da, „Gericht-Ideen“) und „Einkaufen“ (Tippen setzt auf die Liste). Auswahl schrittweise (`greedy`), damit nicht drei Lebensmittel dieselbe Lücke füllen.
- Verbrauch (Dez. 2026): `pantryLeft` = Menge ab `t0` (Eintragen/Ändern der Menge) minus Gegessenes aller Personen (`sameFood`, Gramm) und gekochte Plan-Rezepte (ganzes Rezept je Tag). Vorrat zeigt „noch ca. …“/„wohl alle“; unter 25 % oder in 2 Tagen leer → „Geht bald aus“ in der Einkaufsliste (`lowBlock`) und oben bei Start > Einkaufen. Nachkauf addiert den Rest (`mergeQty`). Nur mit Mengenangabe.
- Rechnung ohne KI auf dem Gerät. Nur „Gericht-Ideen“ fragt die KI (Aufgabe `meal`), Ergebnis pro Tag und Vorrat in `localStorage` gemerkt. Ohne KI: passende eigene Rezepte.

- Vorschläge nur aus Alltags-Lebensmitteln (`EVERYDAY` in `app.js`, plus was oft gekauft/gegessen wird), passend zur Ernährungsform (`dietOk`) und Portion (`portionOf`). Jakob fand Muscheln/Sardellen/Seelachs für Jod „Quatsch“: Jod fehlt → zuerst Jodsalz (wenn nicht schon im Profil). Vitamin D bekommt keine Lebensmittel-Vorschläge (`NO_FOOD_TIP`). Kauf-Vorschläge haben ein Plus rechts wie die Einkaufsliste; Zeilen, die etwas öffnen, haben ›.
- Gewohnheiten (`habits()`): was in 30 Tagen oft gegessen, gekocht, gekauft wurde. Vertrautes wird bei „Einkaufen“ leicht bevorzugt und geht als Text an die KI (Gericht-Ideen); die KI hat kein Gedächtnis, sie weiß nur, was die App mitschickt.

## Gegessen eintragen (`openDiary` in `tagebuch.js`, Nov. 2026)

- Kein Speichern-Knopf: jede Änderung wird nach 0,5 s gespeichert, beim Schließen/Tag-Wechsel wird Getipptes noch ausgewertet und gespeichert. Unten steht „Gespeichert“ bzw. „Nicht gespeichert, keine Verbindung“.
- Großes buntes Mikrofon (Jakob mag es, nicht entfernen), beim Zuhören wachsen zwei Ringe mit der Lautstärke der Stimme (`--lv`, Analyser), darunter „Ich höre zu. Fertig? Nochmal tippen.“; danach „Verstanden: …“ mit dem erkannten Satz. Neue Einträge kommen oben in die Liste.
- Mischungen („Kokos-Rosinen-Mix“, „Whey Shake“) werden in Einzelteile zerlegt (`findFoods`), Bindestriche zählen als Leerzeichen. Die KI (`diary`) ist ebenfalls angewiesen, Gemischtes aufzuteilen.
- Eigene Ergänzungen außerhalb des BLS stehen in `diaryfoods.js` (u. a. Whey-Protein mit Durchschnittswerten) und erscheinen auch in der Lebensmittel-Suche.
- Unten im Eintragen-Fenster „Nährstoffe an diesem Tag“ → Statistik „Tag“ für dieses Datum (`statDay` = Tage zurück, Pfeile `dayNav`). Im Tag-Modus stehen Kalorien/Nährstoffe zuerst.
- Kalorien-/Nährstoff-Schnitt zählt nur Tage mit Einträgen (`dayIntake().logged` = Essen oder Plan-Anteil eingetragen); nur geplante Tage zählen nicht mehr.
- Essen > Woche hat oben „Heute gegessen“. Umschalter Woche/Rezepte/Vorrat tauscht die Seite ohne Wischeffekt (`switchNow`); Wischen mit dem Finger bleibt.

## Nährwerte erweitert, Meine Lebensmittel (Ende Nov. 2026)

- Nährwert-Listen haben jetzt 49 Werte (`NV` in `app.js`). 0–23 wie bisher, dazu 24 einfach unges., 25 mehrfach unges., 26 Omega-6, 27 ALA, 28 EPA, 29 DHA, 30 DPA, 31 Stärke, 32 Vit. K, 33 Niacin-Äquiv., 34 Pantothensäure, 35 Biotin, 36 Phosphor, 37 Kupfer (mg), 38 Mangan (mg), 39 Laktose, 40–48 unentbehrliche Aminosäuren (g). Erzeugt mit `dev/bls_build.py` aus der BLS-4.0-Datei (blsdb.de > BLS-Daten > Download, CC BY 4.0, Quelle in der App nennen). Selen gibt es im BLS nicht.
- Alte gespeicherte Listen (24 Werte) ergänzt `fullV(v, src)` beim Rechnen (über Werte-Schlüssel oder BLS-Namen; Statistik lädt dafür `bls.json`).
- Bedarf neu: Vit. K, Niacin, Kupfer nach DGE (Geschlecht/Alter), Pantothensäure 5 mg, Biotin 40 µg, Phosphor 550 mg und Mangan 3 mg (EFSA).
- Statistik > Nährstoffe: jeder Nährstoff ist antippbar (Sheet, zurück per Wischen). „Einzelne Tage“ (alte Seite `nutri`, Ringe, Kästen, Knopf „Übersicht“) ist nicht mehr verlinkt, dafür Statistik „Tag“ mit Pfeilen. Farben überall nur grün/gelb/rot (`lvl`: ≥ 80 % / ≥ 50 % / darunter; Höchstwerte ≤ 100 / ≤ 125 / darüber) mit Legende in den Listen.
- Reihenfolge Nährstoff-Menü: Fehlt am meisten, Makros, Lieber nicht zu viel, Ballaststoffe (eigene Zeile, Ziel aus Profil `fibG`, Jakob 25 g), Vitamine, Mineralstoffe, Supplemente. Statistik zeigt Schlaf zuerst, danach Kalorien/Nährstoffe.
- Makro-Farbe hängt nur an Eiweiß (≥ 90 % grün, ≥ 70 % gelb) und Fett-Qualität (`fatQuality`: ungesättigte ≥ 80 % von zwei Dritteln des Fettbedarfs UND gesättigte ≤ 10 % der Kalorien; schlechterer Wert zählt). Kohlenhydrate grau, nur zur Info (Jakob: braucht man nicht zwingend). Jakobs Eiweißziel 150 g (`protG`).
- Ein Tag zählt als eingetragen nur mit Essen (Gramm > 0) oder Plan-Anteil > 0. Plan-Einträge lassen sich im Eintragen-Fenster löschen (Mülleimer neben dem Gericht).
- Diktat live: `SpeechRecognition` des Geräts (de-DE, Zwischenergebnisse im Textfeld, startet nach Pausen neu bis „Fertig“). Fehlt sie oder wird sie verweigert, Rückfall auf Aufnahme + ElevenLabs/Whisper (`ep_livesr` = off merkt sich das).
- Gruppenfarbe (`groupSt`): gelb zählt 1, rot 2, geteilt durch Anzahl; < 0,2 grün, < 0,75 gelb, < 1,25 orange, sonst rot (grün grün rot = gelb, grün gelb rot = orange). Bei „Lieber nicht zu viel“ steht, was zu viel ist.
- Datenverlust 28.11.2026: App war noch nicht fertig geladen, Eintragen-Fenster öffnete leer und speicherte beim Schließen den leeren Tag über den echten. Seitdem: `openDiary` holt beim Öffnen und vor jedem Speichern den Stand aus der Datenbank und behält Unbekanntes (`mergeServer`), Schließen speichert nur bei Änderungen. Datenbank hebt alte Fassungen 60 Tage in `docs_history` auf (Trigger `docs_keep_old`, nur Datenbank), Wiederherstellen per SQL.
- Eintragen-Fenster hat feste Höhe (Klasse `fixh`), damit beim Tageswechsel nichts springt; `subSheet`/`pickProduct` stellen die Sheet-Klassen wieder her.
- Essen > Woche: „Heute gegessen“ und „Nährwerte“ (→ Statistik „Tag“).
- Fett, Kohlenhydrate, Eiweiß und Omega-3 haben eigene Details (`openNutDetail` in `start.js`): Fettarten mit % der Kalorien, Omega-6 zu 3 (Ziel ≤ 5:1), ALA vs. EPA+DHA (250 mg, EFSA), KH-Qualität (≥ 1 g Ballaststoff je 10 g KH = hochwertig, Milchzucker extra), Eiweißqualität als Aminosäure-Score (WHO 2007).
- `produkte.js`: Sammlung `foods` (Haushalt). Strichcode mit ZXing (`lib/zxing.min.js`, lädt erst bei Bedarf) → Open Food Facts; Foto der Nährwerttabelle → KI-Aufgabe `label`. Produkte werden beim Diktieren zuerst erkannt (`findMine`, auch „So sage ich dazu“ und Teilnamen ab 2 Wörtern) und der KI als Kontext mitgegeben. Einstellungen > Meine Lebensmittel. Knöpfe im Eintragen-Fenster und in der Nährwert-Suche.
- Eintragen-Fenster: „Suchen“ (`searchFlow`: eigene Produkte, Diary-Lebensmittel, NUTRI, ganzer BLS, auf Wunsch Open Food Facts; Treffer → Produktfenster mit Gramm → „Eintragen“, danach zurück ins Eintragen-Fenster), „Strichcode“, „Nährwert-Foto“. „Selbst anlegen“ = Produktfenster mit eingebbaren Werten pro 100 g (`opts.edit`).
- Diktat ohne Live-Erkennung des Geräts: alle 2,5 s Zwischenstand über `cloudTranscribe` (ElevenLabs) im Textfeld; liefert die Geräte-Erkennung nichts, wird sie abgeschaltet (`ep_livesr`).
- Netz der Cloud-Umgebung: blsdb.de, USDA, Open Food Facts, heise, MRI sind freigegeben.

## News (`news.js`, `supabase/functions/news`, `supabase-news.sql`, Ende Nov. 2026)

- Die Datenbank ruft stündlich `news_tick()` auf (pg_cron `news-tick`, Minute 7); gebaut wird um 6, 12 und 17 Uhr (Berlin) oder wenn der Stand älter als 8 Std. ist, höchstens alle 20 Min. Öffnet jemand die News und der Stand ist älter als 3 Std., stößt `news_get` neu an.
- Funktion `news` (Verify JWT an, Secret `ANTHROPIC_API_KEY`): RSS von Tagesschau (API mit ganzem Text), Spiegel, Zeit, Deutschlandfunk, heise, t3n, The Decoder, Handelsblatt und FAZ (Bezahlschranke, nur Anriss, höchstens eine je Bereich). Haiku wählt Bereich für Bereich aus (KI, Wirtschaft, Deutschland, Welt, Weiterbildung und Arbeitsmarkt), danach Zusammenfassung mit Einordnung und Begriffen. Börse von Yahoo, alles in Euro: DAX, MSCI ACWI IMI (SPDR-ETF `SPYI.DE`, darin ist Jakob investiert), Bitcoin, Tesla (`TL0.DE`), SpaceX (`SPCX`, Dollar umgerechnet), dazu „Größte Bewegungen im DAX“ (ab 1,5 %, höchstens 5, Liste `DAX` in der Funktion). Je Kurs Monatsverlauf (`trend`) und KI-Erklärung „Warum?“ (`why`, aus Marktberichten und Meldungen, ehrlich wenn kein Anlass). In der App: Zeile antippen (auch die Prozente rechts) öffnet die Übersicht mit Punkten/Euro, Verlauf und Erklärung; Börse in normaler Schrift wie überall. „Größte Bewegungen im DAX“ ist eine Kachel mit › unter der Börse (größte Bewegung als Vorschau), Antippen öffnet ein eigenes Fenster „DAX-Bewegungen“ (`openMovers`), von dort führt „Warum?“ per Zurück wieder zur Liste (Jakob, Dez. 2026: Seite soll nicht voll werden). Bilder kommen verkleinert über wsrv.nl (`newsThumb`, Rückfall Original) und werden nach dem App-Start vorgeladen (`preloadNewsImgs`). Musk-Themen (Tesla, SpaceX, xAI) bei KI/Wirtschaft bevorzugt. Ergebnis über `news_save` mit Einmal-Token in `news_state` (nur Datenbank), Fehler stehen in `news_state.error`.
- Haiku verschachtelt Listen manchmal (`picks:[{picks:[...]}]`), `flat()` fängt das ab.
- App: Seite `PAGES.news`, Artikel als Sheet, Stand im Browser unter `ep_news`. Testdaten in `dev/news.json`.
- App startet erst nach `DOMContentLoaded` (vorher blitzte beim Öffnen kurz die Rezeptseite auf, weil `start.js` noch nicht geladen war).

## Nährwerte übersichtlich (Ende Nov. 2026)

- Jakob: Menüs zum Reintippen und nur Prozente sind „Quatsch“. Statistik und Nährwerte-Fenster zeigen jetzt alle Nährstoffe direkt (Makros, Lieber nicht zu viel, Vitamine, Mineralstoffe) mit echter Menge „gegessen / Bedarf Einheit“ (`amtTxt`, `nf`) und kurzem Balken; Antippen öffnet Details. Darunter „Mehr“: Einzelne Tage, Supplemente.
- Start hat einen Kalorien-Block (`kcalBlock`) mit Eiweiß/Fett/KH in Gramm, Antippen → `openDayNut(0)`. Balken des laufenden Tages weiß (`.mb.w`), nicht rot.

## Lebensmittel-Erkennung und Anlegen (Ende Nov. 2026)

- Jakob: „Hühnchen“ wurde paniertes Schnitzel, „Huhn“ Hühnerfett. `diaryfoods.js` ordnet Alltagswörter jetzt Grundlebensmitteln zu (Hähnchen/Huhn/Chicken = Brust ohne Haut roh, Pute, Rind, Steak, Schwein, Fisch, Gemüse natur und roh; Schnitzel = paniert; Naturreis/Vollkornnudeln/Couscous/Bulgur/Quinoa gekocht, griechischer Joghurt). BLS-Treffer werden mit `blsRank` sortiert (Brühe, Fett, Pulver, Paniertes, Innereien nach hinten, `BLS_ODD`). Ohne Menge höchstens 200 g Portion (vorher Brokkoli 450 g).
- Grundregel (Jakob): Lebensmittel so nehmen, wie sie genannt werden, nichts dazuerfinden (keine Zubereitung, kein Fett, keine Panade). Fleisch/Fisch/Gemüse ohne Angabe roh. Nudeln/Reis/Getreide mit Grammangabe trocken (auch in `parseFoods` ohne KI), mit Portionsangabe gekocht. Bratfett (gesagt oder typisch, z. B. Schnitzel) als eigene Zeile „Öl zum Braten“ (wenig 3–5 g, normal 8–10 g, viel 15 g), Frittiertes/Fertiges mit Fett im Produkt. Sehr energiedichte Lebensmittel (≥ 600 kcal/100 g, z. B. Öl) ohne Menge = 15 g.
- Name und Beschreibung gehören zusammen (Jakob): `nutridesc.js` (`NUTRI_DESC`) nennt zu jedem Standard-Lebensmittel den BLS-Eintrag dahinter; Suche zeigt Name und darunter die Beschreibung und sucht in beiden. Abgleich aller Einträge Ende Nov. 2026, Fehlgriffe korrigiert (Radler, Laugenbrezel, Baked Beans, Fruchtjoghurt, TK-Kaisergemüse, Paniermehl, Ziegenkäse, Weißwurst, weiße Schokolade).
- Nur Einzellebensmittel (Jakob): Gerichte und Mischungen aus dem BLS („Hähnchen mit Kaisergemüse“, Eintopf, Auflauf, Pizza, Döner, Salat mit Marinade, Porridge mit Milch) erkennt `isComposite` in `tagebuch.js` und lässt sie aus Suche und Zuordnung weg (rund 1.800 von 7.140). Fest Zusammengehöriges bleibt (paniertes Schnitzel, „mit Haut“, Brötchen mit Nüssen, Fruchtjoghurt). Die KI teilt Gerichte in Einzelteile mit Gramm; Fett in der Pfanne für mehrere Stücke rechnet sie anteilig um (paniert gut die Hälfte bis zwei Drittel aufgenommen, unpaniert ein Drittel), Panade-Details → Fleisch roh + Paniermehl/Ei/Mehl.
- Rückfragen wie im Chat (Jakob, Ende Nov. 2026): Die KI liefert je Lebensmittel `frage` und `optionen` (label, bls, grams, Nährwerte), wenn es bei der gegessenen Menge mehr als 30 kcal ausmacht; die App fragt nur, wenn die Optionen wirklich > 30 kcal auseinanderliegen (`makeQ`). Im Eintragen-Fenster erscheint eine Frage nach der anderen (`drawQ`, Feld `f.q` im Eintrag): Auswahl als Textzeilen mit kcal je Portion und je 100 g, „Suchen“, „Passt so“ (bei Unbekanntem „Weglassen“), Antwortfeld mit eigenem Mikrofon (geht nicht von selbst an). Freie Antwort → KI rechnet den Eintrag samt Bratfett neu (`answerQ`; Bratfett hängt über `zu`/`gid` am Gericht). Testantworten dazu in `dev/sbmock.js` (Käsekuchen/Schnitzel sind nur Testdaten).
- Diktat: Live-Erkennung des Geräts wird nicht mehr dauerhaft abgeschaltet (früher `ep_livesr` = off nach einem stillen Versuch, danach kam Text nur stückweise), nur für die Sitzung bei Verweigerung (`LIVE_OFF`). Zwischenstand ohne Live-Erkennung alle 1,5 s. Mikrofon wird einmal angefragt und 3 Minuten wiederverwendet (`getMic`/`releaseMic` in `app.js`), damit iOS nicht bei jeder Aufnahme fragt.
- KI (`diary`, Funktion `ai` Version 10) liefert je Lebensmittel `bls` (genaue Beschreibung mit Teilstück und Zubereitung), `alt` (allgemeinere Suchwörter, z. B. Brombeermarmelade → Konfitüre), geschätzte Nährwerte je 100 g und `sicher`. `aiFood` in `tagebuch.js` sammelt Kandidaten (`blsCands` aus bls/Name/alt, dazu `diaryfoods.js`) und nimmt den besten, dessen Kalorien, Eiweiß und Fett zur Schätzung passen. Sonst ähnlichster Eintrag mit von der KI angepassten Hauptwerten („Ähnlich wie …, Werte angepasst“), sonst nur die Schätzung. Eigene Produkte haben Vorrang.
- Jakob: Rezepte nur, wenn er „Rezept“ sagt („Kartoffeln“ = Lebensmittel, nicht das Rezept); auch in den festen Regeln (`parseDiary`). Geplante Gerichte nur bei vollem Titel.
- Nicht gefunden oder `sicher: false` (z. B. Apfelmus mit/ohne Zucker): Eintrag weiß markiert, die Suche öffnet sich automatisch (`fixFood`). In der Suche gibt es „… von der KI bestimmen lassen“. Zusammengesetzte Wörter ohne Treffer: hinterer Teil (Walnussbrötchen → Brötchen), auch ohne KI.
- `diaryfoods.js` geprüft (Ende Nov. 2026): Salami = Salami Ia, Cornflakes gesüßt (vorher mit Zuckerglasur und Erdnüssen), Salat = Kopfsalat roh, Tomatensoße italienisch; Pizza, Lasagne, Döner, Burger, Sushi, Bolognese, Suppe, Porridge, Currywurst, Bratkartoffeln aus der festen Liste entfernt, Studentenfutter eigener Eintrag.
- `pickProduct` (altes Fenster mit Kästen) nutzt jetzt `searchFlow(onUse, suchwort)`. Suche zeigt bei Alltagswörtern den genauen BLS-Namen.
- To-dos: „+ Neu“ öffnet `openNew` (großes Textfeld ohne Kasten, To-do oder Ziel, Wann, Uhrzeit, Wiederholen als Text-Auswahl, speichert beim Tippen). `openTodo`/`openGoal` im selben Stil. „Neues Ziel“/„Für später“ unten entfallen.
- Eintragen-Fenster: Suchen / Strichcode / Packung als weiße Knöpfe mit Symbol.

## Assistent, Befinden, Lang-Drücken (Dez. 2026)

- **Assistent** (`assistent.js`): schwebende Blase unten rechts (`#aib`, außerhalb `#stage`; hell mit schwarzem Logo, schwarzer Ring + Schatten, damit sie klar schwebt, bündig 24 px rechts, Jakob Dez. 2026), öffnet Chat-Sheet (`openAssistant`, Klasse `chsheet`). KI-Aufgabe `chat` mit **Sonnet 5.5** (`MODEL_OF` in der Funktion; Sonnet erlaubt kein erzwungenes Werkzeug, daher `tool_choice: auto` und Text als Rückfall). Kontext aus `aiContext()`: Profil, Supplemente, Vorlagen, To-dos, Einkaufsliste, Vorrat, Rezepte, Plan, letzte 28 Tage (`dayFacts`: kcal, Makros, Zucker, Milchprodukte-Gramm, Süßes, Alkohol, Essen, Schlaf, Training, Befinden, Symptome, vergessene Supplemente). Verlauf in `localStorage` (`ep_chat_<person>`, 40 Nachrichten), „Neu“ oben leert ihn.
- Aktionen der KI (`runAction`): `essen` (→ `logFoodText`, gleiche Auswertung wie das Eintragen-Fenster, ohne Fenster; Rückfragen bleiben am Eintrag), `schlaf`, `befinden`, `supplemente` (vergessen), `todo`, `todo_verschieben`, `einkauf`, `rezept`, `planen`, `vorlage`. Jede Aktion erscheint als antippbare Zeile unter der Antwort.
- **Befinden** (`openBefinden`, Start > Eintragen): Sammlung `journal` (Doc `<person>_<datum>`: `stimmung`, `energie`, `haut`, `wasser` 1–5, `krank`, `symptome[]`, `notiz`, `fotos[]`). Fotos einzeln in Sammlung `skinpics` (base64-JPEG, 1024 px), nur bei Bedarf geladen. „Muster finden“ fragt den Assistenten.
- **Vergessene Supplemente**: Sammlung `suppskip` (`skip[]` mit Supplement-Namen); `dayIntake` zählt sie an dem Tag nicht.
- **Vorlagen** (z. B. Standard-Frühstück): Sammlung `vorlagen` (`who`, `name`, `text`). Im Eintragen-Fenster als Textknöpfe unter dem Feld, lang drücken = bearbeiten/löschen; der Assistent kennt sie.
- **Zuordnung zur Datenbank in zwei Schritten** (Jakob: „Apfel“ wurde „Apfel gedünstet“, Süßkartoffel → Kartoffel, Hack → Rind Bug, Milch 0,7 % → laktosefreie Magermilch): Nach `diary` sammelt `foodCands` Kandidaten, `aiMatch` schickt sie an die KI-Aufgabe `match` (Haiku), die wählt oder -1 sagt; `anpassen` = gleiches Lebensmittel, aber Kalorien/Makros aus der Schätzung (z. B. Hack 5 % Fett). `aiFoodPicked` baut den Eintrag; ohne KI-Antwort wie früher `aiFood`. Die `diary`-Anweisung sagt jetzt ausdrücklich: Angaben der Person (Fett %, Sorte) haben Vorrang, nichts umdeuten.
- **Live-Diktat** (`diktat.js`, `rtStart`): ElevenLabs Scribe Realtime per WebSocket (`stt_token` mit `kind: 'realtime'` → Token-Typ `realtime_scribe`), Audio 16 kHz über ScriptProcessor. Zuerst versucht (Eintragen-Fenster und Assistent), dann Spracherkennung des Geräts, dann Aufnahme. Vorteil: nur die Mikrofon-Abfrage, keine zusätzliche „Spracherkennung“-Abfrage. Die Abfrage bei jedem App-Start kommt von iOS für Home-Bildschirm-Web-Apps und lässt sich nur mit einer echten iOS-App vermeiden. Nur im Browser getestet, auf dem iPhone noch nicht.
- **To-dos ordnen** (Dez. 2026): Gedrückt halten und ziehen verschiebt ein To-do innerhalb seiner Liste (`dragRow` in `start.js`), gedrückt halten und loslassen öffnet weiter das Menü. Reihenfolge als `ord` (1, 2, 3 …) am To-do, sortiert über `ordCmp` vor Uhrzeit/Anlegen; Neues ohne `ord` kommt ans Ende, Verschieben auf einen anderen Tag löscht `ord`. Erledigte bleiben unten, „Später“ bleibt nach Datum.
- **Lang drücken** (`onLong`, `actionSheet` in `app.js`): Einkaufsliste (Menge ändern, Umbenennen, In den Wagen, Löschen; in `makeSwipe` eingebaut) und To-dos (`todoMenu`: Auf morgen, Auf übermorgen, Anderer Tag, Erledigt, Löschen). To-do-Fenster hat „Wann: Heute / Morgen / Übermorgen“.
- Kosten grob: Diktat-Auswertung (Haiku, zwei Schritte) unter 0,1 Cent pro Eintrag; Assistent (Sonnet) etwa 1 bis 3 Cent pro Nachricht.
- Funktion testen ohne App: per SQL `net.http_post` an `/functions/v1/ai` mit dem anon-Schlüssel, Antwort in `net._http_response` (die Cloud-Umgebung selbst darf supabase.co nicht direkt erreichen).

## Supermarkt-Werte und Gedächtnis (Dez. 2026)

- Jakob: Die Datenbank passt nicht zum Supermarkt (BLS-Lachs 180 kcal, gekaufter Zuchtlachs mit Haut 205 bis 220). Seitdem gilt: **Kalorien und Makros wie auf dem Etikett** (Schätzung der KI, `diary`-Anweisung nennt Beispiele), **Vitamine und Mineralstoffe aus der Datenbank**. `aiFoodPicked` ersetzt die Makros, sobald die Kalorien der Datenbank mehr als 5 % (mind. 8 kcal) von der Schätzung abweichen (Quelle dann „…, Werte wie im Supermarkt“).
- **Gedächtnis**: `habitIndex(person)` = wie ein Lebensmittel zuletzt eingetragen wurde (nur Einträge mit Feld `t`, also neue Auswertung, Suche oder gewählte Rückfrage-Option; alte Fehl-Zuordnungen zählen nicht). `habitContext` schickt die passenden als Liste „Gewohnt“ an die KI; sie setzt `gewohnt: true` (dann übernimmt `buildFoodsFor` die gespeicherten Werte direkt, ohne Datenbank und ohne Rückfrage) oder rechnet bei Abweichungen („ohne Haut“) davon ausgehend um.
- Lachs in `nutrition.js`/`diaryfoods.js`/`nutridesc.js` auf Zuchtlachs mit Haut gesetzt (208 kcal, 20,4 g Eiweiß, 13,9 g Fett), damit auch Rezepte stimmen.
- `buildFoodsFor(xs, person)` braucht jetzt die Person.

## Rezept-Sammlung von Claude (Dez. 2026)

- 119 Rezepte (italienisch, asiatisch, orientalisch, mexikanisch, Kartoffelgerichte; etwa ein Drittel vegetarisch für Frieda, viel Eiweiß, genaue Würzanleitung), von Claude selbst geschrieben. Quelle: `dev/rezepte/*.txt` (Format: `## Titel | Portionen | Minuten | Tags`, `- Menge Zutat`, `1. Schritt`), `dev/rezepte/parse.py` erzeugt `dev/rezepte/rezepte.json`, daraus `rezepte_claude.json` (im Hauptordner, wird von der App geladen).
- `seedRecipes()` in `app.js` übernimmt sie einmal pro Haushalt (Merker `seededRecipes` in `settings/household`, Doc-IDs `cl000`…), gelöschte kommen nicht zurück. `source: 'Von Claude'`, `by: 'Claude'`, `min` = Minuten.
- Zutatennamen müssen zur Nährwert-Liste passen (`NUTRI`-Schlüssel, z. B. `Lachsfilet` in Gramm, `Hüftsteak`, `Sojasauce`, `Cherrytomaten`); Stück-Angaben bei Fleisch/Fisch zählen sonst als „ohne Werte“. Udon/Ramen/Reis in der Liste sind Trockenwerte. Prüfen mit Playwright: `recipeNutrition(r).unknown`.
- Chefkoch wird nicht automatisch ausgelesen (Nutzungsbedingungen verbieten das). Einzelne Rezepte per Link übernehmen geht.
- Neue Rezept-Tags `Orientalisch`, `Mexikanisch` (in `USER_TAGS`, `ALL_TAGS`, Kacheln mit `Fisch`). Rezeptansicht: `.nutri2 .mb` setzt die spätere Balken-Regel `.mb` zurück (Kreise lagen vorher über dem Text).

## Supplemente (`supplemente.js`)

- Feste Regeln, keine KI. Prüft eingetragene Supplemente (Summe aller) gegen BfR-Höchstmengen für Supplemente (2024, belegt nur: D 20 µg, Jod 100 µg, Eisen 6 mg, Magnesium 250 mg, Zink 6,5 mg, Folsäure 200 µg; andere ohne Warnung) und meldet „eher unnötig“, wenn das Essen schon 100 % deckt.
- Empfehlungen: Vitamin D 20 µg von Oktober bis März (DGE) bzw. bei wenig Sonne; Jod, B12 (vegan/vegetarisch), Omega-3, Eisen erst übers Essen, Eisen nur nach Bluttest. Prüfungen außer D erst ab 5 eingetragenen Tagen in 14 Tagen.
- Rückfragen im Profil: `jodsalz`, `salz` (wenig/normal/viel = 1/2,5/4 g), `sonne`. Jodsalz zählt in `dayIntake` mit (20 µg Jod pro g). Gefragt wird auf Start (eine Zeile) und im Sheet „Supplemente“ (Statistik > Nährstoffe).

## Aufbau (Stand jetzt)

- Tempo (3. Dez. 2026): `sw.js` liefert App-Dateien sofort vom Gerät (Cache `ep-app-v2`), beim Öffnen holt der Hintergrund alle neu und tauscht sie gemeinsam aus (`refreshAll`, Vergleich über ETag); Neues gilt ab dem nächsten Öffnen, die App lädt still neu, sobald sie in den Hintergrund geht (`appUpdated`, nicht bei offenem Fenster). Vorher wartete jeder Start aufs Netz (bis 1,2 s je Datei) und auf Google Fonts; Schrift Inter liegt jetzt in `lib/inter.woff2`. Tesseract lädt erst bei Bedarf (`loadTesseract`).
- Start ohne Warten und offline (3. Dez. 2026): `init` baut die Datenbank-Verbindung sofort, Gespeichertes aus IndexedDB erscheint vor der Anmeldung. `signIn()` meldet im Hintergrund an und wiederholt ohne Netz (Ereignis `online`, App wieder vorne, alle 20 s); oben steht dann „Offline“ (`netOk`). Vom Server zuerst die Sammlungen der Startseite (`FIRST` in `makeDb`), der Rest danach. Schreiben wartet auf die Anmeldung (`waitReady`, ohne Netz nach 8 s Fehler = „Nicht gespeichert“). Offline eintragen wird noch nicht nachträglich gespeichert. Test: `localStorage.__lag` (ms) und `__offline = '1'` in `dev/sbmock.js`.
- Reines HTML/CSS/JS ohne Build-Schritt, gehostet über **GitHub Pages** (Branch `main`, Push = live nach ca. 1 Minute). Nach Änderungen kommt die neue Fassung beim zweiten Öffnen (bzw. nach einmal Wegwechseln) an.
- `index.html`: Markup + gesamtes CSS (viele nachträgliche „Runde N“-Blöcke am Ende, die frühere Regeln überschreiben; beim Neubau aufräumen).
- `app.js`: fast alles (Daten, Tabs, Wischen, Liste, Woche, Rezepte, Nährstoffe, Einstellungen, KI, Spracherkennung).
- `tagebuch.js`: persönlicher Bedarf (`needsOf`), Tagebuch, Tag/Woche-Ansicht der Nährstoffe.
- `foods.js`, `diaryfoods.js`, `variants.js`, `nutrition.js`, `bls.json`: Lebensmittel und Nährwerte (BLS 4.0, Max Rubner-Institut). Bedarf nach DGE, Grundumsatz Mifflin-St-Jeor bzw. Katch-McArdle.
- Nährstoff-Rechnung läuft komplett auf dem Gerät (Gramm × Wert pro 100 g, Vergleich mit Bedarf), kostet nichts.
- Whisper (`models/`, `ort/`) als Spracherkennung auf dem Gerät, wenn die Cloud nicht erreichbar ist. Tesseract für Texterkennung als Rückfall.

## Daten und Dienste

- **Supabase** (Datenbank + anonyme Anmeldung). Zugriff über einen Adapter im Firestore-Stil: `db.collection('x').doc('y').set/update/delete/onSnapshot`. Sammlungen u. a. `items`, `recipes`, `plan`, `profiles`, `diary`, `settings` (Doc `household`). Tabellen-Setup: `supabase-setup.sql`.
- Projekt-URL und öffentlicher Schlüssel werden in der App eingegeben oder per Einladungslink übergeben, **nie committen**. `config.js` bleibt leer.
- **Niemals** den Supabase-`service_role`-Schlüssel oder das DB-Passwort verwenden oder anfordern. API-Schlüssel nie in die App, ins Repo oder in einen Chat.
- **KI**: Supabase Edge Function `ai` (`supabase/functions/ai/index.ts`). Secrets in Supabase: `ANTHROPIC_API_KEY` (Claude Haiku, Modell `claude-haiku-5-5`, für Rezepte aus Text/Video/Fotos und fürs Tagebuch) und `ELEVENLABS_API_KEY` (Spracherkennung Scribe v3; die Funktion gibt nur Einmal-Schlüssel an die App). Aufgaben: `ping`, `recipe`, `diary`, `match`, `label`, `meal`, `chat`, `stt_token`. Bereitstellen kann Claude die Funktion selbst über den Supabase-Connector (`deploy_edge_function`). Ohne KI greifen die festen Regeln (`recipeFromText`, `parseDiary`). Änderungen an der Funktion müssen in Supabase neu deployt werden (bisher per Kopieren in den Dashboard-Editor; mit Supabase-CLI oder -Connector kann Claude Code das selbst).
- Kosten: Anthropic-Guthaben in der Claude Console (getrennt vom Claude-Abo), ElevenLabs Free-Plan.

## Gelernt auf dem iPhone (wichtig)

- iOS 26 färbt den Streifen hinter der Statusleiste mit der Hintergrundfarbe der Seite oder eines **fest positionierten Elements oben**. Ein durchsichtiges `position:fixed`-Element oben ergibt einen weißen Balken. Beim Öffnen von Sheets wird die Seitenfarbe mit abgedunkelt (`barColor()`).
- `backdrop-filter` auf Dingen, die sich bewegen oder über bewegtem Inhalt liegen, kostet pro Bild viel und ruckelt. Sparsam einsetzen.
- Seitenwechsel per Wischen: Transforms auf dem Inhalt wurden während `touchmove` auf iOS nicht zuverlässig gezeichnet, daher folgt ein Schnappschuss-Klon (`stageClone`) dem Finger; die neue Seite kommt aus einem Zwischenspeicher (`pageCache`) und wird erst nach der Animation neu aufgebaut.
- Elemente mit `position:fixed` innerhalb eines Containers mit Transform springen. Schwebende Bedienelemente (z. B. Vorschlags-Pille) außerhalb von `#stage` halten.
- `stageClone` übernimmt Größen/Abstände der Elemente mit `id` als Inline-Stil vom Original, weil alte CSS-Regeln die Kopie sonst anders zeichnen (Überschrift kleiner, Inhalt 30 px höher, Rahmen um Knöpfe) und beim Loslassen alles springt.
- Neu aufgebaute Umschalter-Marker sofort vor dem ersten Zeichnen setzen, sonst „ploppen“ sie auf.
- Beim offenen Sheet die Seite dahinter festhalten (`lockBody`), sonst lässt sie sich mitwischen.
- `#stage` steckt in `#clipw` (overflow clip/hidden). Grund: Beim Seitenwechsel wird `#stage` um eine Bildschirmbreite verschoben; ohne Rahmen merkt sich iOS die doppelte Breite, die Seite wird seitlich wischbar und rechts abgeschnitten (`overflow-x:clip` auf html/body hilft auf iOS nicht). Test: in Chromium `html,body{overflow:visible}` setzen und `scrollWidth` nach Tab-Wechsel prüfen.

## Arbeitsweise

- Nach jeder Änderung selbst Screenshots machen und ansehen: `python3 dev/screens.py` (nachgebautes Supabase in `dev/sbmock.js`, inkl. gespielter KI-Antworten). Erst dann committen.
- Commit + Push auf `main` nur, wenn es funktioniert. Danach Jakob in wenigen Sätzen sagen, was sich geändert hat und was nur im Browser, nicht auf dem iPhone getestet ist.
- Wenn Jakob Videos oder Screenshots schickt: Bild für Bild ansehen und alle Punkte der Reihe nach abarbeiten, nichts auslassen. Bei unklaren Punkten nachfragen statt raten.
- Kein Fachjargon gegenüber Jakob. Wenn er etwas einrichten muss: nummerierte Schritte mit genauen Namen und Links.

## Dez. 2026 (2): Diktat, Supermarkt-Werte, Rückgängig

- Live-Diktat (ElevenLabs Realtime, `diktat.js`) und Spracherkennung des Geräts sind aus (`RT_OFF = true`): liefen auf dem iPhone nicht zuverlässig, Aufnahme brach ab. Jetzt: Mikrofon tippen = Aufnahme, nochmal tippen = auf einmal aufschreiben lassen (ElevenLabs Batch, Rückfall Whisper). Wort für Wort geht über das Mikrofon der iPhone-Tastatur.
- `markt.js`: Für 17 Grundlebensmittel, bei denen der BLS mehr als 12 % von USDA FoodData Central abweicht (Süßkartoffel 119 → 81, Banane, Kartoffel, Avocado, Datteln, Lachs roh 202, Wildlachs 136 u. a.), gelten Kalorien und Makros nach USDA (kcal nach EU-Regel, KH ohne Ballaststoffe). Wirkt auf `NUTRI`, `DIARY_FOODS`, `VARIANTS` und `bls.json` (in `loadBls`). Erzeugt mit `dev/markt_build.py`.
- Suche (`foodSearch`) neu sortiert: Treffer im Namen vor Treffern nur in der Beschreibung, Wortanfang vor Wortmitte, roh/natur vor Zubereitetem, doppelte BLS-Einträge nur einmal.
- Eintragen-Fenster: Auswahl bei Rückfragen, „Passt so“, Antwort und die Varianten-Zeile (z. B. Lachs Zucht/Wild) haben danach „Rückgängig“ (`snap`). Nennt jemand selbst Nährwerte, gelten diese, keine weitere Rückfrage (App und `diary`-Anweisung).
- Vorlagen: gelten jetzt als „Standard-Mahlzeiten“ (siehe unten). `newTpl` gibt es noch, das Eintragen-Fenster nutzt aber `tplEdit`/`tplPage`.
## Überarbeitung nach Jakobs langer Liste (1. Dez. 2026)

- **Knöpfe**: Jakob will jetzt ausdrücklich Rechtecke mit leicht runden Ecken (10 px, `#1C1C1E`, Auswahl weiß mit schwarzer Schrift) für Knöpfe und Auswahl: Start (`.qb`: Gegessen / Training / Befinden), Rezept-Kategorien (`.rcat`), Auswahl in To-do-/Befinden-Fenstern (`.nwopts` als Raster), Standard-Mahlzeiten im Eintragen-Fenster, Kalorien-Block im Tages-Fenster (`.box`, Antippen = Gegessenes ändern). Inhalte bleiben Textzeilen ohne Kästen. Nichts abschneiden: lieber kürzere Namen („Fleisch“ statt „Fleischgerichte“, `TAG_LABEL`).
- **Feste Seiten**: Wischen zwischen den Reitern ist aus (Touch-Handler steigt sofort aus), Reiterwechsel ohne Gleiten (`goTab` → `switchNow`). Kein Gummiband, keine Scrollbalken, kein Markieren beim Lang-Drücken (CSS-Block „Dez. 2026“ am Ende von `index.html`). Beim Ziehen eines Sheets wird die Unschärfe dahinter nicht mehr pro Bild neu gerechnet.
- **Einkaufsliste** ist ein Fenster (`openShopList`, Klasse `shop`), Wagen-Symbol oben rechts im Essen-Bereich öffnet es; Reiter `list` gibt es praktisch nicht mehr (`goTab('list')` öffnet das Fenster). Reihenfolge: offene Sachen, Im Wagen, Fehlt deiner Woche. Vorschläge haben rechts X (eine Woche nicht mehr vorschlagen, `ep_nobuy`), Haken (hab ich schon: Jodsalz → Profil `jodsalz: 'ja'`, sonst in den Vorrat, `slHaveBtn`) und Wagen (auf die Liste, kurze Sperre gegen Doppeltippen); gilt auch für Start > Einkaufen (Grund unter dem Namen). Lang drücken auf einen Eintrag = Name und Menge direkt in der Zeile ändern. Erledigtes grau statt durchgestrichen (auch To-dos).
- **Essen**: Umschalter Wochenplan / Rezepte / Vorrat. Wochenplan ohne „Heute gegessen“/„Nährwerte“, Kopf = Zeitraum links, Pfeile rechts; „Monat ansehen“ und „Vorwoche übernehmen“ als Text unten. Rezeptliste als Textzeilen mit Herz ohne Kreis; Rezeptansicht neu (`.rview`): Meta-Zeile, Nährwerte als vier Zahlen auf dunklem Verlauf in Logo-Rosa, Zutaten/Schritte bündig, Knöpfe Kochen/Einplanen/Bearbeiten.
- **Planung** (vorher To-dos): Umschalter To-dos / Kalender (`planSub`). To-dos: Heute, Morgen, Tage der nächsten Woche mit Einträgen, Später, Ziele, Wiederkehrend; weniger Trennlinien. Kalender: Monatsraster (Punkt = To-do an dem Tag, Wiederkehrendes ohne Punkt), darunter der gewählte Tag mit „Neu“ (`openNew(kind, datum)`).
- **Start**: Schlaf, Kalorien, drei Knöpfe, „Heutige To-dos“, Bald essen, Einkaufen, Supplemente, Essen. Schlaf zählt wie in Apple Health zum Tag des Aufwachens (Hinweis im Schlaf-Fenster).
- **Statistik**: siehe Geschmacksregeln oben (Kreise, Reihenfolge, Gedrückthalten). Monatsbalken gleich breit.
- **Jod**: keine Lebensmittel-Vorschläge mehr (Eier/Quark für Jod war Quatsch), nur Jodsalz (`NO_FOOD_TIP` = D und Jod).
- **Supplemente** neu (ersetzt den BfR-Abschnitt oben): Jakob will das Maximum, nicht nur „empfohlen“. Gewarnt wird erst über der sicheren Höchstmenge der EFSA (`SUPP_UL`, Essen + Supplement; bei Magnesium, Folsäure, EPA/DHA nur Supplement). Vitamin-D-Tipp nennt DGE 20 µg, 25 bis 50 µg als oft sinnvoller, sicher bis 100 µg, Blutwert 30 bis 50 ng/ml. Jede Zeile antippbar (`suppInfo`: Supplement, Essen, zusammen, Bedarf, sicher bis).
- **Standard-Mahlzeiten** (vorher „Vorlagen“): Einstellungen > Standard-Mahlzeiten (`tplPage`/`tplEdit`, speichert beim Tippen, als Unterseite). Im Eintragen-Fenster nur noch die fertigen als Knöpfe, kein „+ Vorlage“.
- **Eintragen genauer**: Stückzahl ohne Gewicht („2 Äpfel“) rechnet die App mit den Stückgewichten aus `diaryfoods.js` (`pieceGrams`, Apfel 125 g, Ei 55 g, Birne 140 g …), keine reine Größen-Rückfrage dann. Markenprodukte: KI liefert `marke`, App holt Packungswerte bei Open Food Facts (`brandFood`), keine Rückfrage. KI-Regeln: Optionen nur dasselbe Lebensmittel (Riegel nie Proteinpulver), `match` prüft Produktart. Funktion `ai` Version 14.
- **Assistent**: Knopf im Logo-Stil (zwei Striche, rosa Punkt), keine Standardsätze. Mikrofon im Eingabefeld (wie im Eintragen-Fenster: tippen = Aufnahme, nochmal tippen = Text ins Feld), Eingabefeld mit feiner Linie darunter.
- **News**: Bereichs-Überschriften größer (22 px).

## Termine, Erinnerungen, Zurückholen (1. Dez. 2026, abends)

- Assistent kann Termine: `todo` mit `uhrzeit`, `erinnern` (Minuten vorher oder „aus“, Standard 15) und `wiederholen`; `todo_aendern` (Alias `todo_verschieben`) ändert Datum, Uhrzeit, Erinnerung, Text, erledigt oder löscht. Hinweiszeile führt in Planung > Kalender auf den Tag (`openPlanDay`). Kontext enthält alle offenen Termine mit Erinnerung und ob Mitteilungen auf dem Gerät an sind. Funktion `ai` Version 17.
- Erinnerungen kommen über die vorhandenen Mitteilungen (Web Push, `push_tick` jede Minute). Planung zeigt oben „Erinnerungen einschalten“, solange es Termine mit Uhrzeit gibt und Mitteilungen auf dem Gerät aus sind. Erinnern-Auswahl im To-do-Fenster mit kurzen Namen (5 Min., 1 Std.).
- **Zuletzt gelöscht**: Datenbank-Funktionen `history_list(household, tage, sammlung)` und `history_restore(hid)` (`supabase-history.sql`, nur für Mitglieder des eigenen Haushalts). Einstellungen > Zuletzt gelöscht (`trashPage`) zeigt gelöschte Dinge und aus „Gegessen“ entfernte Lebensmittel der letzten 30 Tage, Antippen holt zurück (bei Gegessenem werden nur die fehlenden Lebensmittel wieder eingefügt). Der Assistent kann es auch (`wiederherstellen`, `restoreByText`). Aufbewahrt wird 60 Tage.
- Standard-Mahlzeiten im Eintragen-Fenster: fertige als Knöpfe, dahinter grau „Bearbeiten“ bzw. „Standard-Mahlzeit anlegen“ (öffnet Unterseite, Wischen führt zurück).
- Rückfragen bei Datenbank-Werkzeugen abschalten kann nur Jakob selbst (Regel in `.claude/settings.json`, `permissions.allow`); Claude darf sich das nicht selbst eintragen.

## Supplement-Formen und Rückmeldung des Assistenten (1. Dez. 2026, spät)

- Supplemente haben `form` (`SUPP_FORMS` in `supplemente.js`: Magnesium Citrat/Bisglycinat/Malat/Oxid/Carbonat, Zink, Eisen, D3/D2, B12, Folat, Calcium, Omega-3). Gefragt auf Start (eine Zeile, solange eine fehlt), im Sheet „Supplemente“ unter „Deine Angaben“ und im Supplement-Fenster. Menge zählt weiter voll, schlecht aufnehmbare Form (z. B. Oxid) gibt einen Hinweis. Die Form geht in den KI-Kontext.
- Assistent `supplemente` hat `genommen` (true = doch genommen) und `bis` (mehrere Tage). Nach Aktionen `essen`/`supplemente` zeigt der Chat einen Kasten „Wochenschnitt vorher → jetzt“ (`weekSnap`, `snapRows`, `boxView`, nur geänderte Nährstoffe bzw. die des Supplements) und fragt die KI mit `[Auswertung] …` nach Einordnung, Begründung des Bedarfs (Training/Schlaf der Woche, `weekFacts`) und was heute hilft; `einkauf_vorschlaege` erscheinen mit Wagen. Funktion `ai` Version 18.

## Wochenreview (`review.js`, 1. Dez. 2026)

- Jakob will einmal pro Woche ca. 20 Minuten Rückblick. Sammlung `reviews`, Doc `<person>_<Montag der Woche>` (`who`, `week`, Textfelder `geschafft`, `beweis`, `lernen`, `idee`, `eins`, `prios`, `antrieb`, `energie` 1–10, `done` = irgendein Text ausgefüllt). Speichert beim Tippen.
- Welche Woche dran ist (`reviewWeek`, gleich in der Funktion `push`): Montag und Dienstag noch die vergangene, ab Mittwoch die laufende.
- Fenster `openReview(week)`: Pfeile für Wochen, oben „Letztes Mal vorgenommen“ (die eine Sache vom letzten Review), „Als To-do anlegen“ für die wichtigste Sache (nächster Montag), unten Erinnerung (Aus/Wochentag + Uhrzeit, im Profil `review = { on, day, time }`, beim ersten Öffnen So 19:00).
- Planung: ganz unten „Woche > Wochenreview“; ist es fällig (`reviewDue`, bis 3 Tage nach dem Termin), zusätzlich ganz oben.
- Mitteilung: `push_tick` gibt `review` (aus dem Profil) und `reviewsDone` mit, `plan` schickt am gewählten Tag ab der Uhrzeit (bis 3 Std. später) einmal pro Woche (Schlüssel `w:<Woche>`), Link `./?tab=todo&review=1` öffnet das Fenster.

## Diktat fortlaufend, Assistent wie Claude-App (2. Dez. 2026)

- Diktat überall über `dictStart` (`diktat.js`): normale Aufnahme, an jeder kurzen Sprechpause (spätestens nach gut 5 s, hart nach 12 s) wird ein Abschnitt abgeschnitten, sofort aufgeschrieben (ElevenLabs mit vorab geholtem Einmal-Schlüssel, sonst Whisper) und im Feld angezeigt, während weiter aufgenommen wird. Stille-Abschnitte werden verworfen. Jakob: Text muss beim Sprechen sichtbar sein, sonst wirkt es, als würde nichts gespeichert.
- Assistent: Fenster geht bis ganz oben (`.chsheet`, kein durchscheinender Rand). Eigene Nachrichten als graue Blase rechts, Text linksbündig, lange (> 260 Zeichen) eingeklappt mit „Mehr anzeigen“. Eingabe in grauem Feld mit runden Ecken; beim Diktieren unten X (verwerfen), Sprachbalken, Stopp (beenden, Text bleibt, weiterdiktieren möglich), Senden (beendet das Diktat und schickt ab).
- Flex-Sheets: Kinder brauchen `flex-shrink:0`, sonst schrumpft die Pille oben auf 0 und der Text scrollt darüber.

## Gewicht (3. Dez. 2026)

- Sammlung `weight`, Doc `<person>_<datum>` (`who`, `date`, `kg`), ein Wert pro Tag. Start: vierter Knopf „Gewicht“ (Knöpfe jetzt 2 × 2). Fenster `openWeight` in `start.js`: Tag mit Pfeilen, große Zahl mit „kg“ direkt dahinter, speichert beim Tippen, leeres Feld löscht, darunter „Zuletzt“ (8 Einträge, antippen springt zum Tag).
- Das neueste Gewicht wird ins Profil übernommen (`weightToProfile`), damit Kalorien- und Eiweißbedarf mitgehen.
- Statistik: „Gewicht“ als weiße Linie nach Training (`weightChart`), oben rechts aktueller Wert / Veränderung im Zeitraum, gestrichelte Linien bei Höchst- und Tiefstwert, gedrückt halten zeigt Tag und Wert. Ohne Eintrag im Zeitraum: Zeile mit letztem Wert.
- Der Assistent sieht das Gewicht im Tageskontext (`dayFacts`), eintragen kann er es noch nicht.

## Aufgeräumt nach Jakobs Liste (3. Dez. 2026)

- **To-do-Fenster**: ein Fenster für Neu und Ändern (`todoSheet` in `start.js`, `openNew`/`openTodo` rufen es auf). Wann als drei Knöpfe (Heute / Morgen / Datum), Uhrzeit als Zeile mit Wert rechts, Erinnern und Wiederholen als Zeilen, deren Auswahl erst beim Antippen aufklappt (`.nwfold`). Speichert beim Tippen.
- **Fenster schloss sich manchmal beim Loslassen**: Klick auf den dunklen Hintergrund schließt nur noch, wenn der Finger dort auch aufgesetzt hat und das Fenster nicht gerade erst aufging (`ovDown`, `sheetAt` in `app.js`).
- **Schlaf eintragen** (Jakob, 3. Dez. 2026: zu viele Knöpfe): drei Zeilen im grauen Kasten, Nacht / Eingeschlafen / Aufgewacht; Antippen klappt ein Drehrad auf (Nacht: letzte 14 Nächte, „Letzte Nacht“ vorausgewählt). Standard 22:00 bis 07:00 (Jakob: 22 Uhr erinnert ans frühere Schlafengehen). Stundenrad fürs Einschlafen beginnt bei 12 (`timeWheel(…, 12)`), damit nach 23 gleich 00 kommt.
- **Assistent**: Nur der Verlauf (`.chwrap`) scrollt, Kopf mit „Neuer Chat“ bleibt oben; dort lässt sich das Fenster immer nach unten wegwischen (Sheet-Handler prüft `.chwrap`-Scroll). Nach 6 Std. Pause beginnt ein neuer Chat (Nachrichten haben `t`). Auswertung nach Essen/Supplementen: Kasten höchstens 4 Zeilen (nur Änderungen ≥ 4 Prozentpunkte), KI-Text höchstens 3 Sätze, bezogen auf die Woche. Einkaufs-Vorschläge kommen aus der App-Rechnung (`chatBuy` = `jodTip` + `buyCandidates`), nicht mehr von der KI. Funktion `ai` Version 19.
- **Bald essen / Einkaufen**: `gapState` rechnet mit den letzten 7 ganzen Tagen ohne heute (heute fehlt oft noch Essen). Unter „Bald essen“ steht, was in der Woche wenig war (`.tipwk`), Gründe als „für Vitamin C, …“. Einkaufen: höchstens 2 Sachen, die ausgehen, dann Wochenlücken-Vorschläge.
- **Statistik Tag-Modus**: Kalorien + Nährstoffe seitlich wischen wechselt den Tag (`statNutOff`, `daySwipe`, `statSwipe`); Knopf zeigt Heute/Gestern/Datum.
- **Schneller Start**: Sammlungen liegen zusätzlich in IndexedDB (`idbGet`/`idbSet`, Datenbank `ep-cache`) und erscheinen sofort, der Server-Stand ersetzt sie (Laden vom Server erst nach `join_household`). Neu zeichnen beim Laden gebündelt (`renderSoon`). `canon` und `catOf` merken sich Ergebnisse (Start-Aufbau war ~7× langsamer). Tesseract lädt erst bei Bedarf.
- **Börse** (News): Nur die Prozente rechts (mit ›) öffnen das Fenster, „Warum?“ steht dort oben; Name und Kurs sind nicht antippbar (Jakob, 3. Dez. 2026).
- **Leiste unten schwebt** (Jakob, 3. Dez. 2026): 14 px vom Rand, abgerundet (28 px), `#1C1C1E` undurchsichtig, feiner Rand und Schatten, keine Linie über die ganze Breite (letzter CSS-Block in `index.html`).

## Startseite, Rezepte, Wochenplan neu (3. Dez. 2026)

- **Start** (Jakob: nichts darf hinter der schwebenden Leiste liegen, kein Scrollen): oben eine kleine Übersicht (`.sov`): Kalorienring (70 px) mit Eiweiß/Fett/KH als dünne Balken (`kcalRing`, Antippen = Gegessen eintragen `openDiary`), darunter drei Spalten Schlaf / Training / Gewicht (`dayLines`, Antippen = eintragen). Dann „Heute“ mit höchstens 3 To-dos (sonst „N weitere ›“ → Planung) und „Vorschlag“ mit 1 bis 2 Gerichten (`dishTips`): Lebensmittel, das eine Wochenlücke füllt (erst Vorrat, dann `buyCandidates`), dazu ein eigenes Rezept damit; Wagen setzt die fehlenden Zutaten auf die Einkaufsliste. Befinden ist jetzt unter Statistik > Mehr. Die alten Blöcke (`inputBlock`, `kcalBlock`, `foodTips`, `suppTip`) stehen nicht mehr auf Start.
- **Training-Fenster** (`openTraining`): Wann (Heute/Gestern), Art, Dauer als Knöpfe (Antippen = gespeichert), andere Dauer, Liste des Tages mit ✕.
- **Statistik kompakt** (Klasse `statc`): Balken 54 px hoch, fünf Nährstoff-Kreise in einer Reihe (54 px, kurze Namen „Mineralien“, „Ballast, Omega-3“, „Nicht zu viel“).
- **Wochenplan als Kacheln** (`renderWeek`): sieben kleine Kacheln in einer Reihe, rosa Punkt (`#ff7aa8`, je Gericht einer, höchstens 3) = etwas geplant, Auswahl weiß; darunter die Gerichte des gewählten Tags (`weekSel`) und „Gericht planen“.
- **Standard-Produkte** (vorher „Meine Lebensmittel“, Sammlung `foods`): Feld „Mein Standard für“ (= `alias`, z. B. Skyr). Einstieg auch oben in Essen > Vorrat. `findMine` nimmt zusätzlich ein einzelnes Wort, das genau ein eigenes Produkt im Namen trägt (nicht bei allgemeinen Wörtern wie Protein, Bio).
- **Rezepte** (`renderRec` in `app.js`): keine ABC-Liste. Suche, Filterzeile als Text (Küche, Zutaten, Nährwerte, Zeit → ein Filter-Fenster `openRecFilter`, Zustand `recF`, aktive Filter oben mit ✕), Umschalter Kacheln / Liste (`ep_recview`). Ohne Filter: „Oft gekocht“ (sonst Favoriten), darunter „Kategorien“ zum Aufklappen, Reihenfolge per Gedrückthalten und Ziehen (`dragRow` mit `onOrder`), gespeichert im Profil `recCats`, Proteinreich zuerst (Tag oder ≥ 40 g Eiweiß pro Portion). Sortierung: oft gekocht, Favorit, zuletzt gekocht, dann Eiweiß pro Portion. Jakob mag den Vegetarisch-Filter.


## Erkennbar antippbar (3. Dez. 2026)

- Jakob: Eine fremde Person muss ohne Hinweistexte sehen, wo sie tippen kann. Eintragen = weißer Kreis mit schwarzem Plus (`plusBadge` in `start.js`, wie der Haken), z. B. am Kalorienring und bei Schlaf/Training/Gewicht auf Start (leer = „–“ statt „Eintragen“). Überschriften, hinter denen Infos stehen, haben › rechts und sind selbst antippbar (`tapHead`, Statistik Schlaf/Training). Zeilen, die etwas öffnen, haben ›; kein Haken als bloße Statusanzeige.

## Start, Wochenplan, Kalender, To-dos (3. Dez. 2026, abends)

- **Start oben**: Schlaf und Training nebeneinander, darunter „Essen“ mit Kalorienring und Makros. Jede Überschrift hat rechts einen weißen Kreis (ersetzt dort `plusBadge`) mit schwarzem Plus (`plusHead`, `.pluc`) = eintragen; Antippen der Nährwerte öffnet `openDayNut(0)`. Gewicht steht nicht mehr auf Start.
- **Wochenplan** (neu, 3. Dez. 2026 abends): ein grauer Kasten (`.wk7.sqb`) wie auf Start, Wochentage ohne Datum als Zeilen mit feiner Linie dazwischen (`.wkr`), rechts Plus-Kreis = für den Tag planen (`openDay`), links daneben rosa Dreieck nach unten, wenn etwas geplant ist; Antippen klappt auf (`weekSel`). Kopf „3.–9. Dezember“ mit Strich, groß und fett (auch Kalender-Kopf); Wischen seitlich = andere Woche (`calSwipe`), unten „Nächste/Vorige Woche“, „Monat ansehen“.
- **Kalender** (Planung): Standard Woche (`calMode`, `calWeek`) als Raster aus Kästen (#1C1C1E): je zwei Tage nebeneinander, Sonntag über die ganze Breite (Jakob); darin die To-dos mit Punkt in Bereichsfarbe und Uhrzeit, höchstens zwei Zeilen je Eintrag, Tag antippen = neues To-do. „Monate“ zeigt Monate untereinander zum Scrollen (`calMonths`), Tag antippen führt in dessen Woche. To-dos und Kalender sind dieselben Daten.
- **Bereiche**: Filter oben in To-dos (`catFilter`, `todoCat` in `ep_tfil`; Neues bekommt den gefilterten Bereich), lang drücken > „Bereich“ (`catMenu`). To-do-Feld `cat` (`TCATS`: privat grün `#30D158`, uni orange `#FF9F0A`, arbeit lila `#BF5AF2`), Kreis vor dem To-do in der Farbe, zuletzt gewählter Bereich in `ep_tcat`.
- **Drehrad** (`wheel`, `timeWheel` in `start.js`): Uhrzeit im To-do und im Schlaf-Fenster (Stunden, Minuten in 5er-Schritten).
- **Erinnern**: Standard aus. Aus / 60 Min. / 1 Tag, darunter Drehrad (5 Min. bis 3 Std. bzw. 1 bis 7 Tage). `remind` in Minuten (1 Tag = 1440); ohne Uhrzeit gilt 9 Uhr. Funktion `push` Version 3 prüft dafür die nächsten Tage.
- **Training-Arten**: Brust, Rücken, Arme, Beine, Cardio, Sonstiges (`TRAIN`); alte `kraft`/`ausdauer` bleiben lesbar (`TRAIN_ALL`). Für die WHO-Rechnung zählt alles außer Cardio/Sonstiges als Kraft (`isStrength`).
- **Mitteilungen repariert**: `push_setup` wurde vor der Anmeldung aufgerufen und abgelehnt, deshalb hatte sich nie ein Gerät angemeldet. Jetzt wartet `pushKey` auf `window.epReady`. Die App sucht auch beim Zurückholen nach neuer Fassung (`check` an `sw.js`) und lädt sofort neu, wenn kein Fenster offen ist.

## Start-Übersicht als Kacheln (3. Dez. 2026, abends)

- Oben Kalorienkreis (104 px): Plus mittig in der oberen Hälfte, Kalorien in der unteren (`kru`/`krl`); Kreis = Essen eintragen, Makros daneben = `openDayNut(0)`.
- Darunter drei Kacheln Schlaf / Training / Gewicht (`.stile`, feiner grauer Rand, 14 px Ecken, Plus oben rechts im Eck), darunter Befinden als breite Zeile im selben Stil. Heute zeigt höchstens 2 To-dos, Vorschlag 1 Gericht, damit nichts hinter der Leiste liegt.
- Knopf „Standard-Mahlzeit anlegen“/„Bearbeiten“ im Eintragen-Fenster jetzt mit 10 px runden Ecken (Jakob: komplett eckig wirkte alt).
- Kästen auf Start (Jakob, 3. Dez. 2026): einfach grau gefüllt (`.sqb`, `#1C1C1E`, 16 px Ecken), ohne Rand (feiner Rand und Squircle-Ecken wurden verworfen). Fortschrittsbalken der Übersicht dick (10 px) in Logo-Rosa `#ff7aa8`, nicht rot/grün/grau.
- Planung: neues To-do über großen weißen Plus-Kreis oben rechts im Kopf (`#tadd`, nur im Reiter Planung, im Kalender für den gewählten Tag); „+ Neu“-Zeilen in der Liste entfallen.
- Start (Reihenfolge, Jakob 3. Dez. 2026 spät): Kalorien-Kasten (Kreis 124 px, Ring 8 statt 10 dick, Rand oben/unten/links gleich 15 px; Plus mittig oben, Kalorien mittig unten, je 22 px von der Mitte), „Heute“ (3 To-dos), Kacheln Schlaf / Training / Gewicht (Gewicht mit Veränderung zur Vorwoche), darunter breite Leiste „Persönliches“ mit Kontakt-Symbol und › (öffnet `openPersonal` mit Gewicht und Befinden, Unterseiten mit Zurück). „Vorschlag“ (`dishTips`) steht nicht mehr auf Start (Jakob: lieber 3 To-dos). Alles muss oberhalb des Assistenten-Knopfs enden (bei 390 × 844 bis ca. y = 690).

## Training eintragen neu (3. Dez. 2026, spät)

- Jakob: zu viele Auswahlknöpfe. `openTraining`: Wann (Heute/Gestern), Art als graue Kacheln mit Symbol (`trkinds`, eigene Linien-Symbole `TR_ICON`/`trIcon` in `start.js`: Oberkörper, Rücken mit Wirbelsäule, Bizeps, Beine, Herz mit Puls, Hantel), Dauer als Drehrad im grauen Kasten (5 bis 240 min, 60 vorausgewählt, immer in Minuten), ein weißer Knopf „Eintragen“. Eingetragenes darunter im grauen Kasten mit Symbol.
- Einheitlich graue Kästen (`.sqb`) wie auf Start: auch Schlaf-Uhrzeiten (`.slpbox`) und Menü „Persönliches“ (`.persbox`). Drehrad im grauen Kasten bekommt Verlauf/Band passend zu `#1C1C1E` (`.sqb .whl`).


## Einheitlicher Look und Statistik neu (3. Dez. 2026, Runde 2)

- **Eine Akzentfarbe**: Logo-Rosa `#ff7aa8` (CSS-Variable `--pk`) für alle Balken, Kreise, Schlaf-/Trainingsbalken, Ziel-Felder, eigene Chat-Blasen und das Mikrofon. Die Ampelfarben (grün/gelb/rot, `--lv-*`) zeigen jetzt alle auf Rosa; keine anderen Farben mehr für Bewertungen. Ausnahme: To-do-Bereiche (grün/orange/lila).
- **Graue Kästen überall** (`#1C1C1E`, 16 px Ecken, kein Rand), wie auf Start. In Fenstern packt `boxify` (in `app.js`, läuft per MutationObserver bei jeder Änderung im `#sheet`) Überschrift (`.sh`) + folgende Zeilen (`.ln`), Infotexte (`.slinfo`) und Vorschläge (`.slideas`) automatisch in `.gbox`. Abschalten mit Klasse `nobox`. Nur Läufe mit Inhalt einpacken, sonst Endlosschleife. Alte Formulare (`.fsec`, `.frow`, `.palopt`, `.btn`, `.form .fl`, `label.nwsec`, `.dygrp`, `.rsec`, `.slgrp`) sind per CSS-Block „Alte Formular-Fenster im Look der Startseite“ am Ende von `index.html` umgestellt.
- **Statistik** (`PAGES.stat`): oben Schlaf und Training klein nebeneinander (`sleepTile`/`trainTile` → `statTile`, Gedrückthalten zeigt den Wert des Balkens im Kasten), dann ein Kasten Kalorien + Nährstoffe: vier von unten gefüllte Kreise ohne Prozentzahl (`fillCircle`: Makros, Vitamine, Mineralien, Ballast/Omega-3). Antippen klappt die Liste im Kasten auf (`nutOpen`), kein eigenes Fenster mehr. „Nicht zu viel“ (Salz, Zucker, gesättigte Fette) als Zeilen mit Menge in eigenem Kasten, kein Kreis. Danach Banner `guessBanner` (fehlende Angaben, mit denen die App sonst rät: Geschlecht, Alter, Größe, Gewicht, Körperfett, Schritte, Sport; „Später“ = 14 Tage aus, `ep_guess_<Person>`), Gewicht, Supplemente, Ziele. „Einzelne Tage“ und „Befinden“ stehen nicht mehr unter Mehr (Tage über den Umschalter Wochenschnitt/Heute, Befinden über Start > Persönlich). Das Nährwerte-Fenster `openDayNut` nutzt dieselbe `nutStats`.
- **Salz**: 6 g ist nur die DGE-Orientierung; die Grenze steigt mit Sport aus dem Profil (1,5 g pro Trainingsstunde, Schweiß), `needsOf` in `tagebuch.js`. Trinkmenge ändert daran wenig.
- **Assistent**: Begrüßung ist eine Nachricht. Beide Seiten als Blasen (KI grau links, eigene rosa rechts mit schwarzer Schrift). Diktat: Wellenbalken in Rosa, ausschlagender (Wurzel der Lautstärke × 40 px), Stopp-Knopf mit Ring nach Lautstärke.
- **Eintragen**: Mikrofon rosa in grauem Kasten, Ringe wachsen stark mit der Stimme (bis 2,7-fach).
- Fenster durchsehen: `python3 dev/sheets.py [name …]` fotografiert jedes Fenster einzeln nach `dev/out/sheets/`, `python3 dev/montage.py` macht Übersichtsbilder (`m_N.png`).

## Einheitlicher Kasten-Look, Plus oben, Gewicht + Wellbeing (3. Dez. 2026, spät)

- Plus oben rechts (`#tadd`, weißer Kreis) auf Start und Statistik (Auswahl „Eintragen“: Gegessen, Schlaf, Training, Gewicht, Wellbeing, To-do, `quickAdd`), Planung (neues To-do), Wochenplan (Gericht planen für gewählten Tag), Rezepte (Neu, Plus neben der Suche entfällt), Vorrat (`openPantryAdd`: Feld, Enter übernimmt, Fenster bleibt offen). Reihenfolge im Kopf: Wagen, Plus, Zahnrad. News ohne Plus.
- Start: Kacheln Schlaf / Training / Gewicht (Wert, darunter Veränderung zur Vorwoche), darunter „Wellbeing“ über die ganze Breite (Personen-Symbol als Strichzeichnung, öffnet `openBefinden`). „Persönlich“-Menü entfällt. „Heute“ zeigt 3 offene, „N weitere“ klappt direkt auf Start auf und zu (`startTodosOpen`), kein Sprung zur Planung.
- Fenster (Sheets) ebenso: `openSheet` ruft `sheetBoxify` (Überschrift + Liste = Kasten, Liste allein = Kasten, kleine Einstellungs-Seiten `.setsub` = ein Kasten `.setbox`). Per CSS als Kästen: Formular-Zeilen `.nwfold`, `label.nwsec`, `.nwrow`, Abschnitte `.fsec` (Gericht planen), `.rsec` (Rezept), `.dygrp` (Gegessen), `actionSheet`. Auswahl-Knöpfe bleiben graue Knöpfe auf Schwarz, in Kästen `#2C2C2E`. Einkaufsliste wird bei jedem Neuzeichnen mit `boxify(body, true)` gegliedert.
