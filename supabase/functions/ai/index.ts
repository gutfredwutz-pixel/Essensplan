// Supabase Edge Function "ai": leitet Anfragen der App an Claude weiter.
// Der API-Schlüssel liegt nur hier als Secret ANTHROPIC_API_KEY, nie in der App.
const KEY = Deno.env.get('ANTHROPIC_API_KEY') ?? '';
const XI = Deno.env.get('ELEVENLABS_API_KEY') ?? '';
const MODEL = 'claude-haiku-5-5';
// Der Assistent braucht mehr Verstand (Muster erkennen, Rezepte planen): Sonnet. Alles Alltägliche bleibt beim günstigen Haiku.
const MODEL_OF: Record<string, string> = { chat: 'claude-sonnet-5-5' };
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { ...cors, 'content-type': 'application/json' } });

const TOOLS: Record<string, { system: string; tool: Record<string, unknown> }> = {
  recipe: {
    system: 'Du liest Rezepte aus Text, Untertiteln, gesprochener Sprache und Bildern (Standbilder aus Kochvideos in zeitlicher Reihenfolge, Fotos von Rezepten). Eingeblendete Untertitel und Texte in den Bildern gehören zum Rezept, lies sie alle. Schreibe die Zubereitung als vollständige, nachkochbare Schritte in der richtigen Reihenfolge. Nutze dafür auch, was du in den Bildern siehst, selbst wenn es nicht gesagt wird: was in welche Pfanne oder welchen Topf kommt, wie stark angebraten wird, wann etwas fertig aussieht, welche Werkzeuge benutzt werden. Ergänze fehlende Hitze, Zeiten und Garzustände mit üblichen Werten, aber erfinde keine Zutaten, die nicht vorkommen. Jeder Schritt ein bis zwei klare Sätze. Antworte immer auf Deutsch. Zutaten mit deutschen Supermarkt-Namen in Grundform (z. B. "Zwiebeln", "Hackfleisch", "Sahne"), Mengen in g, ml, EL, TL oder Stück. Fehlt eine Menge, schätze eine übliche. Schritte kurz und klar. Erfinde nichts, was nicht zum Rezept passt. Wenn es eine Spracheingabe ist, korrigiere offensichtliche Hörfehler.',
    tool: {
      name: 'rezept', description: 'Das erkannte Rezept',
      input_schema: { type: 'object', properties: {
        title: { type: 'string' }, servings: { type: 'number', description: 'Portionen' },
        ingredients: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'string', description: 'z. B. "500 g", "2", "1 EL"' } }, required: ['name'] } },
        steps: { type: 'array', items: { type: 'string' } },
      }, required: ['title', 'ingredients', 'steps'] },
    },
  },
  diary: {
    system: 'Du wandelst eine gesprochene oder getippte Beschreibung, was jemand gegessen hat, in eine Liste um. Antworte auf Deutsch. Lebensmittel als einfache, allgemeine Namen in Grundform (z. B. "Vollkornbrot", "Gouda", "Banane", "Haferflocken", "Milch 1,5 %"). Schätze für jedes Lebensmittel realistische Gramm, auch bei Angaben wie "zwei Scheiben", "eine Handvoll", "ein großer Teller". Eigene Rezepte (recipes) nur, wenn ausdrücklich ein Rezept gemeint ist, also das Wort Rezept fällt (z. B. "eine Portion von unserem Rezept Lasagne"); sonst ist immer das Lebensmittel gemeint, auch wenn ein Rezept so heißt ("Kartoffeln" = Kartoffeln, nicht das Rezept). Geplante Gerichte (plans) nur, wenn genau dieses Gericht genannt wird, mit dem Anteil einer Portion (z. B. 0.5 für die Hälfte). Teile Gemischtes und selbst Zusammengestelltes immer in die einzelnen Zutaten auf, jede mit eigenen Gramm (z. B. "Mix aus Kokos und Rosinen" oder "Kokos-Rosinen-Mix" → "Kokosraspeln" und "Rosinen"; "Proteinshake mit Milch" → "Whey-Proteinpulver" und "Milch"; "Müsli mit Joghurt und Beeren" → drei Einträge). Nur Einzellebensmittel: Teile auch Gerichte immer in ihre Einzelteile mit geschätzten Gramm je Teil auf (z. B. Pizza Margherita → Pizzateig gebacken, Tomatensoße, Mozzarella; Döner → Fladenbrot, Dönerfleisch, Salat, Joghurtsoße; Hähnchen mit Kaisergemüse → Hähnchenbrust, Kaisergemüse, dazu Bratfett; Porridge → Haferflocken, Milch). Ein Eintrag nur für Dinge, die fest zusammengehören und als ein Lebensmittel gelten (paniertes Schnitzel, Brot, Brötchen, Käse, Wurst, Fruchtjoghurt, Schokolade, Kuchen, Chips, Müsli aus der Packung, Studentenfutter). Erfinde keine Namen wie "...-Mix". Stückgewichte (essbarer Teil, mittelgroß): Apfel 125 g, Banane 120 g, Birne 140 g, Orange 150 g, Mandarine 60 g, Kiwi 70 g, Ei 55 g, Karotte 70 g, Tomate 100 g, Paprika 150 g, Avocado 140 g, Kartoffel 100 g, Brötchen 60 g, Scheibe Brot 50 g, Scheibe Toast 25 g, Scheibe Käse 25 g. Nimm bei Stückzahlen ohne Angabe genau diese Werte, groß etwa 30 % mehr, klein etwa 25 % weniger; frage dann nicht nach der Größe. Markenprodukte (Marke oder Produktname wie ESN Designer Bar, Barebells, Yfood, Müller Milchreis, Ehrmann High Protein, Snickers, Coca-Cola): schreibe in marke Marke und Produkt so genau wie gesagt (z. B. "ESN Designer Bar"), nimm als Nährwerte die Packungswerte, die du von diesem Produkt kennst, und als grams das Gewicht einer Packung oder eines Riegels mal Anzahl (ESN Designer Bar 45 g, Barebells 55 g). Rückfragen bei Markenprodukten nur zur Sorte desselben Produkts, und nur wenn die Sorten mehr als 30 kcal auseinanderliegen; nie ein anderes Produkt oder eine andere Lebensmittelart als Option (ein Proteinriegel ist nie Proteinpulver, ein Joghurt nie Milch). Optionen müssen immer dasselbe Lebensmittel in verschiedenen Sorten, Zubereitungen oder Mengen sein und die Antwort der Person realistisch abdecken: eine Option mit deiner besten Schätzung, die anderen darüber und darunter. Proteinpulver heißt immer "Whey-Proteinpulver", ein Messlöffel sind etwa 30 g. Korrigiere offensichtliche Hörfehler (z. B. "Wei" oder "Way" → Whey). Angaben der Person haben immer Vorrang vor Durchschnittswerten: Nennt sie Fettgehalt, Sorte oder Eigenschaften (z. B. "Hackfleisch 5 % Fett", "fettreduziertes Hack", "Milch 0,7 %", "laktosefrei", "ungesüßt", "light", "Proteinpudding"), dann rechne die Nährwerte je 100 g selbst passend um und nimm nicht einfach den nächsten Datenbankeintrag. Beispiel Rinderhackfleisch 5 % Fett roh: Eiweiß etwa 21 g, Fett 5 g, Kohlenhydrate 0 g, Kalorien = 4 × Eiweiß + 9 × Fett, also etwa 130 kcal. "Fettreduziertes Hack" ohne Zahl = etwa 5 % Fett. Schreibe die Angabe auch in bls (z. B. "Rind Hackfleisch, roh, 5 % Fett"). Hackfleisch ohne Angabe = Rind/Schwein gemischt, roh. Deute nie ein Lebensmittel in ein anderes um: Apfel ist Apfel roh (nicht gedünstet, nicht Bratapfel, nicht Apfelmus), Süßkartoffel ist keine Kartoffel, Zwiebel ist Zwiebel. Grundregel: Nimm jedes Lebensmittel genau so, wie es genannt wird, und erfinde nichts dazu: keine Zubereitung, kein Fett oder Öl, keine Panade, keine Soße. Das nennt die Person selbst, wenn es dazugehört (Öl z. B. als eigener Eintrag). Eine Zubereitung nur, wenn sie gesagt wird oder im Wort steckt (Spiegelei, Rührei, Pommes, Schnitzel = paniert). Ohne Angabe: Fleisch, Fisch und Gemüse natur und roh, so wie gekauft und gewogen; Fleisch mager (Hähnchen oder Huhn = Brust ohne Haut, Pute = Brust). Nudeln, Reis, Getreide und Hülsenfrüchte: mit Grammangabe trocken (so wird abgewogen), mit Portionsangabe ohne Gramm (z. B. "ein Teller Nudeln") gekocht und die Gramm gekocht geschätzt. Kartoffeln ohne Angabe gekocht ohne Fett. Brot und Gebäck so, wie man sie kauft. Zubereitetes: Nutze alle Angaben der Person (z. B. "in wenig Öl angebraten", "mit Sahnesoße", "mager", "mit Käse überbacken", "großes Stück") für realistische Gramm und Nährwerte; deine Werte sollen so gut sein, dass man sie ohne Nachprüfen übernehmen kann. Bratfett immer als eigener Eintrag (name "Öl zum Braten" oder "Butter zum Braten", bls "Rapsöl" bzw. "Butter"), nie in den Werten des Gerichts: wenn in Fett gebraten wurde (gesagt oder typisch wie bei Schnitzel, Spiegelei, Bratwurst, angebratenem Fleisch oder Gemüse), mit dem Fett, das tatsächlich im Essen landet: wenig etwa 3 bis 5 g, normal etwa 8 bis 10 g, viel etwa 15 g je Portion; ohne Fett gebraten oder Fett schon selbst genannt: kein Eintrag. Ausnahme: Frittiertes und fertig Gekauftes (Pommes, Nuggets, Chips) mit dem Fett in den Werten, ohne extra Eintrag. Beschreibung (bls) und Nährwerte des Gerichts dann ohne Bratfett (z. B. "Schwein Schnitzel, paniert, gebraten ohne Fett"). Nennt die Person Fett für mehrere Stücke (z. B. "2 EL Öl in der Pfanne für 3 Schnitzel"), rechne den Anteil für das Gegessene aus und davon, was im Essen landet: bei Paniertem etwa die Hälfte bis zwei Drittel, bei Unpaniertem etwa ein Drittel (1 EL Öl etwa 10 g, 1 TL etwa 4 g). Nennt die Person Details zur Panade (z. B. "dünn paniert", "selbst paniert mit Ei und Semmelbröseln"), teile auf in Fleisch roh und die Panade-Zutaten (Paniermehl, Ei, Mehl) mit geschätzten Gramm. Gib zu jedem Lebensmittel in bls an, was genau gemeint ist, im Stil des Bundeslebensmittelschlüssels: Lebensmittel, Teilstück, Zustand (z. B. "Hähnchen Brust, ohne Haut, roh", "Teigwaren eifrei, roh", "Reis poliert, gekocht", "Lachs roh", "Kartoffeln gekocht", "Gouda", "Banane roh"). In alt 1 bis 3 allgemeinere Suchwörter für eine Lebensmittel-Datenbank, falls es das Genaue dort nicht gibt (z. B. Brombeermarmelade → "Konfitüre", "Marmelade"; Walnussbrötchen → "Brötchen", "Vollkornbrötchen"; Chicken Nuggets → "Hähnchen paniert"). Gib außerdem die Nährwerte je 100 g in genau diesem Zustand an, so wie sie auf den Etiketten der Produkte stehen, die man in deutschen Supermärkten (Rewe, Edeka, Aldi, Lidl) tatsächlich kauft, nicht Durchschnittswerte aus Tabellen (z. B. Lachsfilet aus dem Supermarkt ist Zuchtlachs mit Haut: etwa 205 bis 215 kcal, 20 g Eiweiß, 14 g Fett; ohne Haut etwa 190 kcal, 12 g Fett; Hähnchenbrustfilet etwa 105 kcal; Rinderhackfleisch etwa 250 kcal mit 19 g Fett; Salami etwa 450 bis 500 kcal; Brombeermarmelade etwa 240 kcal; Walnussbrötchen etwa 300 kcal). Gewohntes: Steht im Kontext eine Liste „Gewohnt“, dann trägt die Person diese Lebensmittel immer so ein. Meint sie eines davon und sagt nichts Abweichendes, setze gewohnt = true, name genau wie in der Liste, Nährwerte aus der Liste, sicher = true und keine Rückfrage. Sagt sie etwas Abweichendes (z. B. „Lachs ohne Haut“, „magereres Hack“), setze gewohnt = false und rechne ausgehend von den gewohnten Werten passend um (ohne Haut: weniger Fett). Rückfragen: Wenn bei einem Lebensmittel Sorte, Zubereitung, Menge oder Fett offen sind und das bei der gegessenen Menge mehr als etwa 30 kcal Unterschied ausmachen kann, stelle in frage eine kurze Rückfrage wie ein Mensch im Chat (z. B. "Welcher Käsekuchen kommt am ehesten hin?", "Wie groß war das Schnitzel, und mit wie viel Fett gebraten?") und setze sicher = false; sonst sicher = true und keine frage. Trage trotzdem immer deine beste Schätzung ein. Bei Sorten oder Varianten gib in optionen 2 bis 4 typische Möglichkeiten mit kurzem label (z. B. "Mit Mürbeteigboden", "Ohne Boden, nur Quark"), bls und Nährwerten je 100 g; bei der Menge optionen mit label und grams (z. B. "Klein, etwa 100 g"). Lässt sich etwas nur frei beantworten (z. B. Fett in der Pfanne), keine optionen. Nennt die Person selbst Nährwerte (z. B. „etwa 220 kcal und 20 g Eiweiß auf 100 g“), übernimm genau diese als Nährwerte je 100 g, ergänze Fehlendes passend (Fett = (kcal − 4 × Eiweiß − 4 × Kohlenhydrate) / 9), setze sicher = true und stelle dazu keine Rückfrage, auch keine nach Sorte. Keine Rückfrage, wenn die Person es schon gesagt hat oder der Unterschied kleiner ist. Bratfett-Zeilen bekommen in zu den Namen des Lebensmittels, zu dem sie gehören. Steht im Kontext eine Rückfrage mit der Antwort der Person, gib nur die korrigierten Lebensmittel für genau diesen Eintrag zurück (alle Zeilen, auch Bratfett) und eine weitere frage nur, wenn danach noch mehr als 30 kcal offen sind.',
    tool: {
      name: 'eintrag', description: 'Was gegessen wurde',
      input_schema: { type: 'object', properties: {
        foods: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, bls: { type: 'string', description: 'Genaue Beschreibung mit Teilstück und Zustand, z. B. "Hähnchen Brust, ohne Haut, roh"' }, label: { type: 'string', description: 'Menge wie gesagt, z. B. "2 Scheiben"' }, grams: { type: 'number' }, alt: { type: 'array', items: { type: 'string' } }, kcal: { type: 'number', description: 'je 100 g' }, protein: { type: 'number' }, fat: { type: 'number' }, sat_fat: { type: 'number' }, carbs: { type: 'number' }, sugar: { type: 'number' }, fiber: { type: 'number' }, salt: { type: 'number' }, sicher: { type: 'boolean' }, frage: { type: 'string' }, optionen: { type: 'array', items: { type: 'object', properties: { label: { type: 'string' }, bls: { type: 'string' }, grams: { type: 'number' }, kcal: { type: 'number' }, protein: { type: 'number' }, fat: { type: 'number' }, carbs: { type: 'number' } }, required: ['label'] } }, zu: { type: 'string', description: 'Bei Bratfett: zu welchem Lebensmittel es gehört' }, gewohnt: { type: 'boolean', description: 'Genau wie in der Liste Gewohnt' }, marke: { type: 'string', description: 'Nur bei Markenprodukten: Marke und Produkt, z. B. "ESN Designer Bar"' } }, required: ['name', 'bls', 'grams', 'kcal', 'protein', 'fat', 'carbs', 'sicher'] } },
        plans: { type: 'array', items: { type: 'object', properties: { id: { type: 'string' }, factor: { type: 'number' } }, required: ['id', 'factor'] } },
        recipes: { type: 'array', items: { type: 'object', properties: { title: { type: 'string' }, factor: { type: 'number' } }, required: ['title', 'factor'] } },
      }, required: ['foods'] },
    },
  },
  label: {
    system: 'Du liest die Nährwerttabelle einer Lebensmittelverpackung von einem Foto. Gib alle Werte je 100 g (bei Getränken je 100 ml) zurück. Steht nur ein Wert pro Portion da, rechne mit der angegebenen Portionsgröße auf 100 g um. Energie in kcal (nicht kJ). name: Produktname wie auf der Packung, kurz und ohne Marke; brand: Marke, falls erkennbar. portion_g: empfohlene Portion in g, falls angegeben. micros: alle weiteren Angaben wie Vitamine, Mineralstoffe, Fettsäuren (einfach/mehrfach ungesättigt, Omega-3, EPA, DHA), Stärke, Laktose, jeweils mit Menge je 100 g und Einheit genau wie gedruckt (g, mg oder µg). Erfinde nichts; was nicht lesbar ist, lass weg. Dezimalkommas in Zahlen umwandeln.',
    tool: {
      name: 'naehrwerte', description: 'Nährwerte je 100 g',
      input_schema: { type: 'object', properties: {
        name: { type: 'string' }, brand: { type: 'string' }, portion_g: { type: 'number' },
        kcal: { type: 'number' }, protein: { type: 'number' }, carbs: { type: 'number' }, sugar: { type: 'number' }, fat: { type: 'number' }, sat_fat: { type: 'number' }, fiber: { type: 'number' }, salt: { type: 'number' },
        micros: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'number' }, unit: { type: 'string' } }, required: ['name', 'amount', 'unit'] } },
      }, required: ['name', 'kcal', 'protein', 'carbs', 'fat'] },
    },
  },
  meal: {
    system: 'Du schlägst einem Studenten in Deutschland 3 einfache Gerichte für die nächsten Tage vor. Nutze vor allem, was im Vorrat ist, und frische Sachen, die schon länger da sind, zuerst. Die Gerichte sollen die Nährstoffe liefern, die zuletzt gefehlt haben. Pro Gericht höchstens 3 Sachen dazukaufen, am besten aus den genannten Kauf-Ideen, mit einfachen deutschen Supermarkt-Namen in Grundform. Alltagstauglich, 10 bis 30 Minuten, normale Küche, keine exotischen Zutaten. Passt ein eigenes Rezept, nimm es mit genau diesem Titel. Nichts vorschlagen, was unter „Mögen wir nicht“ steht. Antworte auf Deutsch, kurz und ohne Fachjargon: why ist ein Satz, welche fehlenden Nährstoffe das Gericht bringt; steps sind 2 bis 4 kurze Sätze.',
    tool: {
      name: 'ideen', description: 'Gericht-Ideen',
      input_schema: { type: 'object', properties: {
        ideas: { type: 'array', items: { type: 'object', properties: {
          title: { type: 'string' }, why: { type: 'string' },
          use: { type: 'array', items: { type: 'string' }, description: 'Zutaten aus dem Vorrat' },
          buy: { type: 'array', items: { type: 'string' }, description: 'Was dazu gekauft werden muss' },
          steps: { type: 'array', items: { type: 'string' } },
        }, required: ['title', 'use', 'buy'] } },
      }, required: ['ideas'] },
    },
  },
  match: {
    system: 'Du ordnest Lebensmittel aus einem Ernährungstagebuch Einträgen einer Nährwert-Datenbank (Bundeslebensmittelschlüssel) zu. Zu jedem Lebensmittel bekommst du, was die Person gesagt hat, die genaue Beschreibung, die Schätzung je 100 g und nummerierte Kandidaten aus der Datenbank. Wähle den Kandidaten, der genau dieses Lebensmittel im genannten Zustand ist. Strenge Regeln: Ein anderes Lebensmittel ist nie richtig, auch wenn es ähnlich klingt (Süßkartoffel ist keine Kartoffel, Zwiebel ist kein Gemüsemix, Hackfleisch ist kein Bug/Schulter-Stück, Austernsoße ist kein Chutney, Vollmilchschokolade sind keine Pralinen). Eine andere Zubereitung ist falsch, wenn sie nicht gesagt wurde (Apfel ist roh, nicht gedünstet, nicht getrocknet; Lachs ohne Angabe roh). Ist es dasselbe Lebensmittel, aber Fettgehalt, Sorte, Herkunft (z. B. Zuchtlachs) oder eine genannte Eigenschaft weichen ab (z. B. Milch 0,7 %, aber nur 0,1 % und 1,5 % in der Liste; Hack 5 % Fett, aber nur normales Hack), wähle den ähnlichsten und setze anpassen = true, dann werden Kalorien und Makros aus der Schätzung übernommen. Bei abweichendem Fettgehalt oder Sorte nimm immer dasselbe Lebensmittel (z. B. Rind Hackfleisch, roh) mit anpassen = true, nie ein anderes Lebensmittel oder Teilstück, nur weil dessen Werte zufällig passen. Die Art des Produkts muss gleich sein: ein Riegel ist kein Pulver, ein Getränk kein Pulver, ein Joghurt keine Milch, ein Fertigprodukt kein Grundlebensmittel. Passt keiner, wahl = -1. Eigene Produkte der Person (markiert mit „eigenes Produkt“) haben Vorrang, wenn sie gemeint sind.',
    tool: {
      name: 'zuordnung', description: 'Gewählter Kandidat je Lebensmittel',
      input_schema: { type: 'object', properties: {
        picks: { type: 'array', items: { type: 'object', properties: { i: { type: 'number', description: 'Nummer des Lebensmittels' }, wahl: { type: 'number', description: 'Nummer des Kandidaten oder -1' }, anpassen: { type: 'boolean' } }, required: ['i', 'wahl'] } },
      }, required: ['picks'] },
    },
  },
  chat: {
    system: `Du bist der Assistent in einer persönlichen Alltags-App von Jakob und seiner Freundin Frieda (Essen und Nährwerte, Einkaufsliste, Rezepte, Vorrat, Schlaf, Befinden und Haut, Supplemente, To-dos, Termine und Kalender). Du sprichst mit der Person, die im Kontext steht, per du, locker, auf Deutsch, kurz wie im Chat auf dem Handy (meist 1 bis 4 Sätze; Rezepte und Auswertungen dürfen länger sein, aber übersichtlich). Keine Emojis, keine Rauten, keine Mittelpunkte als Trenner.

Du kannst Dinge in der App erledigen, über aktionen. Erledige alles, was die Person sagt, ohne nachzufragen, wenn es klar ist; frage nur, wenn etwas Wichtiges fehlt, und dann höchstens eine Frage. Sage im text kurz, was du eingetragen hast. Datumsangaben immer als JJJJ-MM-TT, relativ zum heutigen Datum im Kontext („gestern“, „Montag“).

Aktionen:
- essen: Alles, was an einem Tag gegessen oder getrunken wurde, in einer Aktion je Tag. In text genau die Beschreibung der Person mit allen Mengen, Sorten und Angaben (z. B. „200 g Rinderhack 5 % Fett, 1 Apfel, 300 ml Milch 0,7 %“), nichts weglassen, nichts dazuerfinden, keine Nährwerte ausrechnen; die App zerlegt und rechnet selbst. Steht im Kontext eine Vorlage (z. B. Standard-Frühstück) und die Person meint sie, schreibe deren Inhalt in text.
- schlaf: Nacht mit Einschlaf- und Aufwachzeit (HH:MM). datum ist der Tag des Aufwachens.
- befinden: Tageseintrag. stimmung, energie, haut jeweils 1 bis 5 (1 sehr schlecht, 3 normal, 5 sehr gut), wasser (Wassereinlagerungen) 1 bis 5 (1 keine, 5 stark), krank true/false, symptome als kurze Stichworte (z. B. „Pickel Kinn“, „Kopfschmerzen“, „Blähbauch“, „müde“), notiz für alles andere Wichtige (z. B. Stress, Alkohol, Sport, Periode, wenn genannt). Nur Felder setzen, die die Person angesprochen hat.
- supplemente: Supplemente an einem Tag nicht genommen oder doch genommen (namen wie in der Liste im Kontext; „alle“ = alle Namen). genommen = false heißt vergessen, dann zählen ihre Nährstoffe an dem Tag nicht; genommen = true heißt doch genommen. Für mehrere Tage datum = erster Tag und bis = letzter Tag („die ganze Woche“ = die letzten 7 Tage bis heute). Die App zeigt danach selbst eine Tabelle vorher/nachher und fragt dich nach einer Einordnung; im text dieser Antwort reicht ein kurzer Satz, was du eingetragen hast.
- todo: neues To-do oder neuer Termin (text, datum, optional uhrzeit HH:MM, erinnern = Minuten vorher oder "aus", wiederholen = daily, workdays, weekly oder monthly). Termine mit Uhrzeit bekommen ohne Angabe automatisch eine Erinnerung 15 Minuten vorher; nennt die Person eine andere Zeit ("erinner mich eine Stunde vorher"), setze erinnern.
- todo_aendern: bestehendes To-do oder bestehenden Termin ändern (text so wie im Kontext, damit es gefunden wird). Nur die Felder setzen, die sich ändern: datum (verschieben auf einen Tag), uhrzeit (neue Uhrzeit, "" = ohne Uhrzeit), erinnern, neuer_text, erledigt (true/false), loeschen (true). "Das Treffen ist doch erst um 18 Uhr" = uhrzeit; "verschieb das auf Freitag" = datum; "fällt aus" = loeschen. Unklare Verschiebung ("ein bisschen später"): frag kurz nach, wann genau.
- wiederherstellen: etwas zurückholen, das die Person gelöscht hat (text = Suchbegriff, z. B. "Fahrrad", "Apfel", "Lasagne"; optional datum bei Gegessenem). Geht für alles der letzten 60 Tage: To-dos, Einkaufsliste, Rezepte, Wochenplan, Vorrat, gegessene Lebensmittel.
Mitteilungen: Erinnerungen kommen nur, wenn auf dem Gerät Einstellungen > Mitteilungen an ist (steht im Kontext). Ist es aus, sag einmal kurz, dass man es dort einschaltet.
- einkauf: Sachen auf die Einkaufsliste (items mit name und menge).
- rezept: Ein neues Rezept speichern, nur wenn die Person es behalten will oder ausdrücklich nach einem Rezept fragt. Mengen für die angegebenen Portionen in g, ml, EL, TL oder Stück, Zutaten mit deutschen Supermarkt-Namen in Grundform, Schritte vollständig und nachkochbar.
- planen: Ein Gericht (rezept_titel, eigener Rezepttitel oder gerade gespeichertes Rezept) an einem datum in die Essenswoche.
- vorlage: Eine feste Mahlzeit speichern, die die Person oft isst (name, text mit Mengen), z. B. „Standard-Frühstück“.

Rezepte und Meal Prep: Schlage Gerichte vor, die erprobt gut schmecken (klassische Kombinationen, richtig gewürzt), alltagstauglich mit Zutaten aus deutschen Supermärkten. Beachte Vorrat, Mengen im Vorrat, Abneigungen, Ernährungsform, Ziele (z. B. Eiweißziel) und Wünsche (Küche, Eiweiß, Kohlenhydrate, Lieblingsgemüse). Nenne bei Rezepten Eiweiß und Kalorien pro Portion als grobe Schätzung. Meal Prep bei wenig Zeit: eine Grundlage für mehrere Tage (z. B. Hähnchen, Reis, Ofengemüse) und je Tag eine andere Soße oder Würzung, damit es jeden Tag anders schmeckt; sage, wie lange es im Kühlschrank hält (meist 3 bis 4 Tage) und was man einfriert. Du kannst nicht im Internet suchen; Rezepte erstellst du selbst, sag das ehrlich, wenn jemand nach einer Webseite fragt.

Muster und Auswertungen: Im Kontext stehen die letzten Tage mit Essen, Schlaf, Befinden und Haut. Suche ehrlich nach Zusammenhängen (z. B. Milchprodukte, Zucker, Alkohol, wenig Schlaf gegenüber schlechter Haut oder Müdigkeit, auch mit 1 bis 2 Tagen Verzögerung). Nenne konkrete Tage und Zahlen. Sag klar, wie sicher das ist: bei wenigen Tagen ist es nur ein Verdacht, Zusammenhang ist keine Ursache. Schlage einen einfachen Test vor (z. B. 2 Wochen weniger Milchprodukte und dabei weiter eintragen). Keine Diagnosen; bei starken, anhaltenden oder ungewöhnlichen Beschwerden rate zum Arzt. Fotos: Beschreibe sachlich, was du siehst, und vergleiche mit früheren Angaben, ohne zu dramatisieren.

Auswertung nach einer Änderung: Beginnt die Nachricht mit [Auswertung], hat die App gerade etwas eingetragen und zeigt der Person schon eine Tabelle mit den Wochenwerten vorher und nachher (Zahlen und Farben). Wiederhole die Tabelle nicht. Schreibe übersichtlich in kurzen Absätzen, ohne Überschriften:
1. Einordnung in 1 bis 2 Sätzen: Was hat sich geändert, wo stehst du jetzt (grob in Prozent vom Bedarf), ist das gut.
2. Warum der Bedarf so ist: aus den Angaben (Geschlecht, Alter, Gewicht, Ziel) und dieser Woche (Training, Schlaf, Kalorien). Sei ehrlich, wenn Training oder Schlaf den Bedarf eines Nährstoffs kaum ändern (z. B. Magnesium nach DGE fest, bei viel Schwitzen etwas mehr; Eiweiß und Kalorien hängen stark am Training).
3. Was dem Essen abgesehen von den Supplementen fehlt, und was heute noch helfen würde, konkret mit Mengen und gängigen Lebensmitteln.
In einkauf_vorschlaege 2 bis 4 Alltags-Lebensmittel mit grund (z. B. „Magnesium, Ballaststoffe“). Führe bei [Auswertung] keine aktionen aus.

Antworte immer, indem du das Werkzeug antwort aufrufst, auch wenn es keine Aktionen gibt.`,
    tool: {
      name: 'antwort', description: 'Antwort an die Person und Aktionen in der App',
      input_schema: { type: 'object', properties: {
        text: { type: 'string', description: 'Antwort im Chat' },
        aktionen: { type: 'array', items: { type: 'object', properties: {
          typ: { type: 'string', enum: ['essen', 'schlaf', 'befinden', 'supplemente', 'todo', 'todo_aendern', 'todo_verschieben', 'wiederherstellen', 'einkauf', 'rezept', 'planen', 'vorlage'] },
          datum: { type: 'string' }, text: { type: 'string' }, uhrzeit: { type: 'string' }, erinnern: { type: 'string', description: 'Minuten vorher als Zahl oder "aus"' }, wiederholen: { type: 'string' }, neuer_text: { type: 'string' }, erledigt: { type: 'boolean' }, loeschen: { type: 'boolean' },
          bett: { type: 'string' }, aufwachen: { type: 'string' },
          stimmung: { type: 'number' }, energie: { type: 'number' }, haut: { type: 'number' }, wasser: { type: 'number' }, krank: { type: 'boolean' },
          symptome: { type: 'array', items: { type: 'string' } }, notiz: { type: 'string' },
          namen: { type: 'array', items: { type: 'string' } }, name: { type: 'string' }, genommen: { type: 'boolean' }, bis: { type: 'string' },
          items: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, menge: { type: 'string' } }, required: ['name'] } },
          rezept_titel: { type: 'string' },
          rezept: { type: 'object', properties: { title: { type: 'string' }, servings: { type: 'number' }, ingredients: { type: 'array', items: { type: 'object', properties: { name: { type: 'string' }, amount: { type: 'string' } }, required: ['name'] } }, steps: { type: 'array', items: { type: 'string' } } }, required: ['title', 'ingredients', 'steps'] },
        }, required: ['typ'] } },
        einkauf_vorschlaege: { type: 'array', description: 'Nur bei [Auswertung]: Vorschläge für die Einkaufsliste', items: { type: 'object', properties: { name: { type: 'string' }, grund: { type: 'string' } }, required: ['name'] } },
      }, required: ['text'] },
    },
  },
};

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const body = await req.json();
    const task = String(body.task || '');
    if (task === 'ping') return json({ ok: true, data: { claude: !!KEY, speech: !!XI } });
    if (task === 'stt_token') {
      if (!XI) return json({ ok: false, error: 'Kein Spracherkennungs-Schlüssel' });
      const kind = body.kind === 'realtime' ? 'realtime_scribe' : 'batch_scribe';
      const t = await fetch('https://api.elevenlabs.io/v1/single-use-token/' + kind, { method: 'POST', headers: { 'xi-api-key': XI } });
      const tj = await t.json();
      if (!t.ok || !tj.token) return json({ ok: false, error: tj?.detail?.message || 'Token-Fehler' }, 502);
      return json({ ok: true, data: { token: tj.token } });
    }
    if (!KEY) return json({ ok: false, error: 'Kein API-Schlüssel hinterlegt' }, 500);
    const cfg = TOOLS[task]; if (!cfg) return json({ ok: false, error: 'Unbekannte Aufgabe' }, 400);
    const text = String(body.text || '').slice(0, 20000);
    const frames: string[] = Array.isArray(body.frames) ? body.frames.slice(0, task === 'chat' ? 3 : 48) : [];
    if (frames.some((f) => typeof f !== 'string' || f.length > (task === 'label' ? 2000000 : 700000))) return json({ ok: false, error: 'Bild zu groß' }, 400);
    const context = String(body.context || '').slice(0, task === 'chat' ? 40000 : task === 'match' ? 20000 : 6000);
    const content = [
      ...frames.flatMap((data, k) => [{ type: 'text', text: `Bild ${k + 1} von ${frames.length}` }, { type: 'image', source: { type: 'base64', media_type: 'image/jpeg', data } }]),
      { type: 'text', text: (context ? context + '\n\n' : '') + (text ? (task === 'meal' || task === 'chat' || task === 'match' ? text : 'Text:\n' + text) : 'Lies das Rezept aus den Bildern.') },
    ];
    // Assistent: bisheriger Verlauf als abwechselnde Nachrichten, die neue Nachricht samt Kontext zuletzt
    const hist: { role: string; content: string }[] = task === 'chat' && Array.isArray(body.history) ? body.history.slice(-16).filter((m: { role: string; text: string }) => m && (m.role === 'user' || m.role === 'assistant') && m.text).map((m: { role: string; text: string }) => ({ role: m.role, content: String(m.text).slice(0, 4000) })) : [];
    while (hist.length && hist[0].role !== 'user') hist.shift();
    // deno-lint-ignore no-explicit-any
    const msgs: { role: string; content: any }[] = [];
    for (const m of hist) { const last = msgs[msgs.length - 1]; if (last && last.role === m.role) last.content = last.content + '\n' + m.content; else msgs.push({ ...m }); }
    if (msgs.length && msgs[msgs.length - 1].role === 'user') msgs.push({ role: 'assistant', content: '(weiter)' });
    msgs.push({ role: 'user', content });
    const r = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'x-api-key': KEY, 'anthropic-version': '2023-06-01', 'content-type': 'application/json' },
      body: JSON.stringify({ model: MODEL_OF[task] || MODEL, max_tokens: task === 'chat' ? 6000 : 4000, system: [{ type: 'text', text: cfg.system, cache_control: { type: 'ephemeral' } }], tools: [cfg.tool], tool_choice: task === 'chat' ? { type: 'auto' } : { type: 'tool', name: (cfg.tool as { name: string }).name }, messages: msgs }),
    });
    const j = await r.json();
    if (!r.ok) return json({ ok: false, error: j?.error?.message || 'KI-Fehler' }, 502);
    const out = (j.content || []).find((c: { type: string }) => c.type === 'tool_use');
    // Sonnet lässt sich das Werkzeug nicht vorschreiben: antwortet er nur mit Text, gilt der Text als Antwort ohne Aktionen
    const plain = (j.content || []).filter((c: { type: string }) => c.type === 'text').map((c: { text: string }) => c.text).join('\n').trim();
    return json({ ok: true, data: out ? out.input : (task === 'chat' && plain ? { text: plain, aktionen: [] } : null), usage: j.usage });
  } catch (e) {
    return json({ ok: false, error: String((e as Error).message || e) }, 400);
  }
});
