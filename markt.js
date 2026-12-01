'use strict';
/* Kalorien und Makros wie auf Supermarkt-Etiketten (Jakob, Dez. 2026: Süßkartoffel 119 kcal in der Tabelle, auf der Packung 86 bis 90).
   Für Grundlebensmittel, bei denen der BLS mehr als 12 % von der USDA-Datenbank abweicht (FoodData Central, SR Legacy, gemeinfrei),
   gelten diese Werte je 100 g: kcal, Eiweiß, Fett, Kohlenhydrate (ohne Ballaststoffe, wie in der EU), Ballaststoffe, Zucker, gesättigte Fettsäuren, Salz.
   kcal nach EU-Regel: 4 × Eiweiß + 9 × Fett + 4 × Kohlenhydrate + 2 × Ballaststoffe. Vitamine und Mineralstoffe bleiben aus dem BLS.
   Erzeugt mit dev/markt_build.py. */
window.MARKT = {
  "Süßkartoffel-Pommes tiefgefroren": [185, 2.2, 8.9, 23.5, 5.7, 10, 1.2, 0.36],
  "Avocado roh": [161, 2.0, 14.7, 1.8, 6.7, 0.7, 2.1, 0.02],
  "Banane roh": [93, 1.1, 0.3, 20.2, 2.6, 12.2, 0.1, 0.0],
  "Batate/Süßkartoffel, roh": [81, 1.6, 0.1, 17.1, 3.0, 4.2, 0.0, 0.14],
  "Brombeere roh": [38, 1.4, 0.5, 4.3, 5.3, 4.9, 0.0, 0.0],
  "Dattel getrocknet": [297, 2.5, 0.4, 67.0, 8.0, 63.4, 0.0, 0.01],
  "Erbse grün, roh": [71, 5.4, 0.4, 8.7, 5.7, 5.7, 0.1, 0.01],
  "Feige roh": [77, 0.8, 0.3, 16.3, 2.9, 16.3, 0.1, 0.0],
  "Forelle roh": [135, 19.9, 6.2, 0, 0, 0, 1.4, 0.13],
  "Gemüsepaprika grün, roh": [20, 0.9, 0.2, 2.9, 1.7, 2.4, 0.1, 0.01],
  "Ingwer/Ingwerwurzel, roh": [81, 1.8, 0.8, 15.8, 2.0, 1.7, 0.2, 0.03],
  "Kartoffel ungeschält, roh": [75, 2.0, 0.1, 15.4, 2.1, 0.8, 0.0, 0.01],
  "Knoblauch roh": [158, 6.4, 0.5, 31.0, 2.1, 1.0, 0.1, 0.04],
  "Lachs roh": [202, 20.4, 13.4, 0, 0, 0, 3.0, 0.15],
  "Makrele roh": [200, 18.6, 13.9, 0, 0, 0, 3.3, 0.23],
  "Schwein Filet/Lende, roh": [104, 21.0, 2.2, 0, 0, 0, 0.7, 0.13],
  "Weintraube roh": [75, 0.7, 0.2, 17.2, 0.9, 15.5, 0.1, 0.01],
  "Wildlachs roh": [136, 19.8, 6.3, 0, 0, 0, 1.0, 0.11]
};
// Werte in den festen Listen gleich ersetzen; die alten Werte bleiben für ältere Einträge auffindbar (fullIdx)
window.MARKT_OLD = [];
function marktV(name, v) { const m = window.MARKT[name]; if (!m || !v) return v; window.MARKT_OLD.push(v); const w = v.slice(); for (let i = 0; i < 8; i++) w[i] = m[i]; return w; }
(function () {
  const D = window.NUTRI_DESC || {}, N = window.NUTRI || {};
  for (const k of Object.keys(N)) if (window.MARKT[D[k]]) N[k] = marktV(D[k], N[k]);
  for (const f of window.DIARY_FOODS || []) if (window.MARKT[f[1]]) f[4] = marktV(f[1], f[4]);
  for (const g of window.VARIANTS || []) for (const o of g.o) if (window.MARKT[o[2]]) o[1] = marktV(o[2], o[1]);
})();
