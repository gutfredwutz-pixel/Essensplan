'use strict';
/* Supplemente prüfen und empfehlen, mit kurzen Rückfragen (Jodsalz, Salzmenge, Sonne).
   Feste Regeln, keine KI. Bedarf nach DGE. Jakob (Dez. 2026) will das Maximum herausholen, nicht nur „empfohlen“:
   Gewarnt wird erst über der sicheren Höchstmenge (EFSA, Tolerable Upper Intake Level), gerechnet aus Essen plus Supplementen.
   Bei Magnesium und Folsäure zählt nur das Supplement (so legt es die EFSA fest). Ohne belegten Wert keine Warnung. */

// [Höchstmenge pro Tag, nur Supplement zählt?, Quelle]
const SUPP_UL = { 9: [100, false, 'EFSA 2023'], 22: [600, false, 'EFSA 2006'], 20: [40, false, 'EFSA 2024'], 19: [250, true, 'EFSA 2006'], 21: [25, false, 'EFSA 2006'], 14: [1000, true, 'EFSA 2006, Folsäure'],
  18: [2500, false, 'EFSA 2012'], 13: [12, false, 'EFSA 2023'], 8: [3000, false, 'EFSA 2006, Retinol'], 10: [300, false, 'EFSA 2006'], 23: [5, true, 'EFSA 2012, EPA und DHA'] };
const SALT_G = { wenig: 1, normal: 2.5, viel: 4 }; // Gramm Salz beim Kochen und Würzen am Tag
const JOD_PER_G = 20; // µg Jod pro Gramm Jodsalz (Durchschnitt Deutschland)
const QUESTIONS = {
  jodsalz: ['Nimmst du Jodsalz?', [['ja', 'Ja'], ['nein', 'Nein'], ['egal', 'Weiß nicht']]],
  salz: ['Wie viel salzt du beim Kochen?', [['wenig', 'Wenig'], ['normal', 'Normal'], ['viel', 'Viel']]],
  sonne: ['Wie oft bist du mittags draußen in der Sonne?', [['kaum', 'Kaum'], ['etwas', 'Manchmal'], ['viel', 'Fast täglich']]],
};
// Form des Supplements (Jakob, Dez. 2026): je nach Verbindung nimmt der Körper unterschiedlich viel auf.
// Die Menge auf der Packung zählt weiter voll, die Form bekommt nur einen Hinweis. [Schlüssel, Name, gut?, Hinweis]
const SUPP_FORMS = {
  19: [['citrat', 'Citrat', true, 'Wird gut aufgenommen.'], ['bisglycinat', 'Bisglycinat', true, 'Wird gut aufgenommen und ist magenschonend, gut am Abend.'], ['malat', 'Malat', true, 'Wird gut aufgenommen.'], ['oxid', 'Oxid', false, 'Viel Magnesium pro Tablette, der Körper nimmt davon aber nur wenig auf und es wirkt eher abführend. Citrat oder Bisglycinat sind besser.'], ['carbonat', 'Carbonat', null, 'Mittel, braucht Magensäure, also lieber zum Essen nehmen.']],
  21: [['bisglycinat', 'Bisglycinat', true, 'Wird gut aufgenommen.'], ['gluconat', 'Gluconat', true, 'Wird gut aufgenommen.'], ['citrat', 'Citrat', true, 'Wird gut aufgenommen.'], ['picolinat', 'Picolinat', true, 'Wird gut aufgenommen.'], ['oxid', 'Oxid', false, 'Wird schlechter aufgenommen als Gluconat oder Bisglycinat.']],
  20: [['bisglycinat', 'Bisglycinat', true, 'Gut verträglich, wird gut aufgenommen.'], ['fumarat', 'Fumarat', null, 'Wirkt gut, macht aber öfter Magenprobleme.'], ['sulfat', 'Sulfat', null, 'Wirkt gut, macht aber öfter Magenprobleme.']],
  9: [['d3', 'D3', true, 'Die wirksamere Form, am besten zu einer Mahlzeit mit etwas Fett.'], ['d2', 'D2', false, 'Hebt den Blutwert schwächer und kürzer als D3.']],
  15: [['cyano', 'Cyanocobalamin', true, 'Stabil und am besten untersucht.'], ['methyl', 'Methylcobalamin', true, 'Wirkt genauso, ist nur weniger stabil.'], ['hydroxo', 'Hydroxocobalamin', true, 'Wird gut gespeichert.']],
  14: [['folsaeure', 'Folsäure', true, 'Wird sehr gut aufgenommen.'], ['methylfolat', 'Methylfolat', true, 'Die fertige Form, wirkt auch, wenn der Körper Folsäure schlecht umwandelt.']],
  18: [['citrat', 'Citrat', true, 'Wirkt auch ohne Essen.'], ['carbonat', 'Carbonat', null, 'Nur zusammen mit dem Essen gut aufgenommen.']],
  23: [['tg', 'Fischöl (Triglycerid)', true, 'Wird gut aufgenommen.'], ['ee', 'Fischöl (Ethylester)', null, 'Wird etwas schlechter aufgenommen, am besten zu einer fettreichen Mahlzeit.'], ['alge', 'Algenöl', true, 'Vegan und wird gut aufgenommen.']],
};
const formOf = s => (SUPP_FORMS[s.i] || []).find(f => f[0] === s.form);
function setSuppForm(label, form) {
  const name = me(), pf = profiles[name]; if (!pf) return;
  const supps = (pf.supps || []).map(x => x.label === label ? Object.assign({}, x, { form }) : x);
  profiles[name] = Object.assign({}, pf, { supps }); db.collection('profiles').doc(name).update({ supps });
  render(); if ($('#ov').classList.contains('on') && suppOpen) openSuppCheck();
}
function formRow(s) {
  const fs = SUPP_FORMS[s.i], cur = formOf(s);
  return h('div', { class: 'lr col ask' }, h('span', { class: 'tx', text: `${s.label}: welche Form?` }),
    h('div', { class: 'chips' }, ...fs.map(([k, l]) => h('button', { class: 'cp' + (s.form === k ? ' on' : ''), onclick: e => { e.stopPropagation(); setSuppForm(s.label, k); } }, l))),
    cur ? h('span', { class: 'sub', text: cur[3] }) : null);
}
const winterNow = () => { const m = new Date().getMonth() + 1; return m >= 10 || m <= 3; };
function setAnswer(key, val) {
  const name = me(); if (!profiles[name]) return;
  profiles[name] = Object.assign({}, profiles[name], { [key]: val });
  db.collection('profiles').doc(name).update({ [key]: val });
  render(); if ($('#ov').classList.contains('on') && suppOpen) openSuppCheck();
}
function askRow(key) {
  const [q, opts] = QUESTIONS[key], cur = (profiles[me()] || {})[key];
  return h('div', { class: 'lr col ask' }, h('span', { class: 'tx', text: q }),
    h('div', { class: 'chips' }, ...opts.map(([v, l]) => h('button', { class: 'cp' + (cur === v ? ' on' : ''), onclick: e => { e.stopPropagation(); setAnswer(key, v); } }, l))));
}
// Jod aus Jodsalz beim Kochen zählt als Teil der Zufuhr (in dayIntake)
function saltVec(pf) {
  if (!pf || pf.jodsalz !== 'ja') return null;
  const g = SALT_G[pf.salz || 'normal'], v = new Array(NV).fill(0); v[22] = g * JOD_PER_G; v[7] = g; return v;
}

function suppCheck(name) {
  const pf = profiles[name]; if (!pf) return null;
  const refs = allRefs(needsOf(pf)), supps = pf.supps || [];
  const days = [...Array(14)].map((_, i) => ymd(addDays(new Date(), i - 13)));
  const d = rangeData(name, days), enough = d.logged >= 5;
  const dose = new Array(NV).fill(0); for (const s of supps) suppVec(s).forEach((x, i) => dose[i] += x);
  const food = i => d.n ? Math.max(0, d.total[i] / d.n - dose[i]) : 0; // im Schnitt ohne Supplemente
  const pct = i => refs[i] ? Math.round(food(i) / refs[i][0] * 100) : 0;
  const unit = i => (refs[i] || REF[i] || [0, '', ''])[2];
  const hints = [], recs = [], asks = [];
  // 1. Was du schon nimmst: über der sicheren Höchstmenge (Essen plus Supplement) oder eher unnötig
  const total = i => (SUPP_UL[i] && SUPP_UL[i][1] ? 0 : food(i)) + dose[i];
  const mine = supps.map(s => {
    const v = suppVec(s), keys = v.map((x, i) => x > 0 ? i : -1).filter(i => i >= 0);
    let state = 'ok', txt = '';
    const high = keys.find(i => SUPP_UL[i] && total(i) > SUPP_UL[i][0] * 1.02);
    if (high != null) {
      state = 'high'; const [ul, only] = SUPP_UL[high];
      txt = `${only ? 'Aus Supplementen' : 'Mit dem Essen zusammen'} ${de(total(high), 1)} ${unit(high)} am Tag. Als sicher gelten höchstens ${de(ul, 1)} ${unit(high)}${only ? ' aus Supplementen' : ''}.`;
    } else if (s.i !== 'multi' && enough && s.i !== 9 && !(s.i === 15 && pf.diet === 'vegan') && pct(s.i) >= 150 && !SUPP_UL[s.i]) {
      state = 'extra'; txt = `Übers Essen hattest du im Schnitt schon ${pct(s.i)} % vom Bedarf. Das Supplement bringt dir dafür kaum mehr.`;
    } else if (s.i !== 'multi' && refs[s.i]) {
      const ul = SUPP_UL[s.i];
      txt = (d.n ? `Zusammen im Schnitt ${Math.min(999, pct(s.i) + Math.round(dose[s.i] / refs[s.i][0] * 100))} % vom Bedarf.` : '') + (ul ? ` Sicher bis ${de(ul[0], 1)} ${unit(s.i)} am Tag${ul[1] ? ' aus Supplementen' : ''}.` : '');
    } else txt = 'Nichts über den sicheren Höchstmengen.';
    const fo = formOf(s); if (fo && fo[2] === false) { txt = (txt + ' ' + fo[1] + ': ' + fo[3]).trim(); if (state === 'ok') hints.push({ kind: 'form', title: `${s.label}: schlecht aufnehmbare Form`, txt: fo[3] }); }
    if (state === 'high') hints.push({ kind: 'high', title: `${s.label}: über der sicheren Höchstmenge`, txt });
    return { s, state, txt: txt.trim(), keys };
  });
  // 2. Vitamin D: im Winter für fast alle, im Sommer je nach Sonne. Sicher bis 100 µg (4000 IE) am Tag.
  if (dose[9] < 20) {
    const need = winterNow() || pf.sonne === 'kaum';
    if (need) recs.push({ i: 9, title: 'Vitamin D im Winter', txt: (winterNow() ? 'Von Oktober bis März bildet die Haut in Deutschland kaum Vitamin D, übers Essen kommen nur wenige µg. ' : 'Ohne viel Sonne bildet die Haut zu wenig Vitamin D. ') + 'Die DGE rechnet mit 20 µg (800 IE) am Tag, viele Fachleute halten 25 bis 50 µg (1000 bis 2000 IE) für sinnvoller. Sicher sind bis 100 µg (4000 IE) am Tag (EFSA). Am genauesten: einmal den Blutwert messen lassen, gut sind 30 bis 50 ng/ml.' });
    else if (!pf.sonne) asks.push('sonne');
  }
  // 3. Jod: erst Jodsalz und Seefisch, Supplement nur, wenn das nicht reicht
  if (!pf.jodsalz) asks.push('jodsalz');
  else if (pf.jodsalz === 'ja' && !pf.salz) asks.push('salz');
  if (enough && dose[22] < 50 && pct(22) < 70) {
    recs.push({ i: 22, title: 'Jod', txt: (pf.jodsalz !== 'ja' ? 'Am einfachsten: Jodsalz statt normalem Salz. ' : '') + `Dazu 1 bis 2 Mal pro Woche Seefisch wie Seelachs oder Kabeljau. Reicht das nicht, gehen 100 µg am Tag als Supplement. Im Schnitt hattest du ${pct(22)} %.` });
  }
  // 4. B12 bei veganer oder vegetarischer Ernährung
  if (dose[15] <= 0 && (pf.diet === 'vegan' || (pf.diet === 'vegetarisch' && enough && pct(15) < 60)))
    recs.push({ i: 15, title: 'Vitamin B12', txt: pf.diet === 'vegan' ? 'Vegan brauchst du ein B12-Supplement. Die Menge am besten in der Apotheke klären und einmal im Jahr den Blutwert messen lassen.' : `Im Schnitt hattest du ${pct(15)} %. Mehr Milchprodukte und Eier helfen, sonst ein B12-Supplement.` });
  // 5. Omega-3 und Eisen: zuerst übers Essen
  if (enough && dose[23] <= 0 && pct(23) < 50)
    recs.push({ i: 23, title: 'Omega-3', txt: pf.diet === 'alles' || !pf.diet ? `1 bis 2 Mal pro Woche fetter Fisch wie Lachs, Hering oder Makrele. Im Schnitt hattest du ${pct(23)} %.` : 'Leinöl, Walnüsse oder Leinsamen. Für EPA und DHA gibt es Algenöl als Supplement.' });
  if (enough && dose[20] <= 0 && pct(20) < 60)
    recs.push({ i: 20, title: 'Eisen', txt: `Im Schnitt ${pct(20)} %. Besser übers Essen, etwa Linsen oder Haferflocken mit etwas Vitamin C dazu. Eisen nur nach einem Bluttest einnehmen, zu viel schadet.` });
  return { pf, mine, recs, asks, hints, enough, logged: d.logged, food, dose, refs, unit, n: d.n };
}
function suppCount(c) { return c ? c.hints.length + c.recs.length + c.mine.filter(m => m.state === 'extra').length : 0; }

// Zahlen zu einem Supplement: Dosis, Essen, zusammen, Bedarf, sichere Höchstmenge
function suppInfo(c, m) {
  const ks = m.s.i === 'multi' ? m.keys : [m.s.i];
  const rows = ks.filter(i => c.refs[i]).map(i => {
    const u = c.unit(i), ul = SUPP_UL[i], tot = c.food(i) + c.dose[i];
    return [secHead(c.refs[i][1]), h('div', { class: 'ln' },
      nutLine('Aus Supplementen', `${nf(c.dose[i])} ${u}`, null, null),
      nutLine('Aus dem Essen', c.n ? `${nf(c.food(i))} ${u}` : 'noch nichts eingetragen', null, null),
      nutLine('Zusammen', `${nf(tot)} ${u}`, null, null),
      nutLine('Bedarf (DGE)', `${nf(c.refs[i][0])} ${u}`, Math.min(100, tot / c.refs[i][0] * 100), lvl(tot / c.refs[i][0] * 100)),
      ul ? nutLine('Sicher bis', `${nf(ul[0])} ${u}${ul[1] ? ' aus Supplementen' : ''}`, Math.min(100, (ul[1] ? c.dose[i] : tot) / ul[0] * 100), (ul[1] ? c.dose[i] : tot) > ul[0] ? 'r' : 'g', `${ul[2]}. Bis hierhin ist auch dauerhaft kein Schaden zu erwarten.`) : nutLine('Sicher bis', 'keine Obergrenze festgelegt', null, null))];
  }).flat();
  subSheet(m.s.label, [h('p', { class: 'slinfo', text: m.txt }), ...(SUPP_FORMS[m.s.i] ? [secHead('Form'), h('div', { class: 'ln' }, formRow(m.s))] : []), ...rows, h('div', { class: 'sheetnote', text: 'Werte aus dem Essen: Schnitt der eingetragenen Tage der letzten 14 Tage.' })]);
}
let suppOpen = false;
function openSuppCheck() {
  const name = me(), c = suppCheck(name); if (!c) return openProfileEdit(name, () => render());
  const rowOf = (title, txt, strong) => h('div', { class: 'lr col' }, h('span', { class: 'tx' + (strong ? ' strong' : ''), text: title }), txt ? h('span', { class: 'sub', text: txt }) : null);
  const word = { ok: 'passt', high: 'zu viel', extra: 'eher unnötig' };
  const content = [
    c.mine.length ? secHead('Was du nimmst') : null,
    c.mine.length ? h('div', { class: 'ln' }, ...c.mine.map(m => h('div', { class: 'lr col tap', onclick: () => suppInfo(c, m) },
      h('div', { class: 'top' }, h('span', { class: 'tx', text: `${m.s.label}, ${de(m.s.amt, 1)} ${m.s.i === 'multi' ? 'Tablette' : REF[m.s.i][2]}${Math.abs((+m.s.freq || 1) - 1) > 0.01 ? ' ' + (FREQ.find(f => Math.abs(f[0] - m.s.freq) < 0.01) || ['', ''])[1].toLowerCase() : ''}` }), h('span', { class: 'n' + (m.state === 'high' ? ' strong' : ''), text: word[m.state] }), h('span', { class: 'chev', text: '›' })),
      h('span', { class: 'sub', text: m.txt })))) : null,
    secHead('Empfehlung'),
    h('div', { class: 'ln' }, ...(c.recs.length ? c.recs.map(r => rowOf(r.title, r.txt)) : [rowOf('Gerade nichts', c.enough ? 'Was du isst und nimmst, passt.' : '')]),
      !c.enough ? rowOf('Noch zu wenig eingetragen', `Du hast an ${c.logged} der letzten 14 Tage eingetragen, was du gegessen hast. Ab 5 Tagen prüft die App auch Jod, Omega-3, Eisen und ob ein Supplement unnötig ist.`) : null),
    h('div', { class: 'ln' },
      lrow({ class: 'lr tap', onclick: () => { suppOpen = false; openProfileEdit(name, () => openSuppCheck()); } }, h('span', { class: 'tx', text: 'Supplemente eintragen oder ändern' }), h('span', { class: 'chev', text: '›' }))),
    secHead('Deine Angaben'),
    h('div', { class: 'ln' }, ...(c.pf.supps || []).filter(x => SUPP_FORMS[x.i]).map(formRow), ...[...c.asks, ...['jodsalz', 'salz', 'sonne'].filter(k => !c.asks.includes(k) && (k !== 'salz' || c.pf.jodsalz === 'ja'))].map(askRow)),
    h('div', { class: 'greytxt sm', text: 'Ersetzt keinen Arzt. Bedarf nach DGE, sichere Höchstmengen nach EFSA.' }),
  ];
  suppOpen = true; const sc = $('#ov').classList.contains('on') ? $('#sheet').scrollTop : 0;
  openSheet('Supplemente', content); $('#sheet').scrollTop = sc;
}

// Auf Start höchstens eine Zeile: Warnung vor Frage vor Empfehlung
function suppTip() {
  const c = me() && suppCheck(me()); if (!c) return [];
  let row = null;
  if (c.hints[0]) row = lrow({ class: 'lr tap', onclick: openSuppCheck }, h('span', { class: 'tx', text: c.hints[0].title }), h('span', { class: 'chev', text: '›' }));
  else if (c.asks[0]) row = askRow(c.asks[0]);
  else if ((c.pf.supps || []).some(x => SUPP_FORMS[x.i] && !x.form)) row = formRow(c.pf.supps.find(x => SUPP_FORMS[x.i] && !x.form));
  else if (c.recs[0]) row = lrow({ class: 'lr tap', onclick: openSuppCheck }, h('span', { class: 'tx', text: c.recs[0].title }), h('span', { class: 'chev', text: '›' }));
  return row ? [secHead('Supplemente'), h('div', { class: 'ln' }, row)] : [];
}
