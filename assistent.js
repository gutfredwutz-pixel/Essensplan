'use strict';
/* Assistent (Jakob, Dez. 2026): schwebende Blase unten rechts, Chat mit der KI (Aufgabe "chat", Sonnet).
   Man sagt einfach alles („Briefing“): Essen, Schlaf, Befinden, Haut, vergessene Supplemente, To-dos, Einkauf, Rezeptwünsche.
   Die KI antwortet und schickt Aktionen, die hier ausgeführt werden. Sie hat kein Gedächtnis: Sie weiß nur,
   was aiContext() mitschickt (Profil, letzte 28 Tage, Vorrat, Rezepte, To-dos, Vorlagen) und den Chatverlauf.
   Dazu: Befinden-Fenster (Sammlung journal) mit Fotos (Sammlung skinpics, je Foto ein Dokument). */

/* ---------- Befinden ---------- */
const jKey = (who, ds) => `${slug(who)}_${ds}`;
function journalOf(ds, who) { who = who || me(); return journal.find(x => x.who === who && x.date === ds); }
async function saveJournal(ds, part, who) {
  who = who || me(); const ref = db.collection('journal').doc(jKey(who, ds));
  let cur = journalOf(ds, who);
  // Nach dem Nachsehen auf dem Server noch einmal prüfen: inzwischen kann schon etwas gespeichert sein (z. B. Form + Stimmung kurz nacheinander)
  if (!cur) { const srv = (await ref.get().catch(() => null) || { data: () => null }).data(); cur = journalOf(ds, who) || srv || {}; }
  const next = Object.assign({ who, date: ds }, cur, part);
  if (part.symptome && cur.symptome) next.symptome = [...new Set([...cur.symptome, ...part.symptome])];
  if (part.notiz && cur.notiz && !cur.notiz.includes(part.notiz)) next.notiz = cur.notiz + '\n' + part.notiz;
  await ref.set(next); return next;
}
// Fragen neu (Jakob, 25. Dez. 2026): Stress und Schlafqualität dazu, weil sie am meisten über Energie, Laune und Infekte sagen.
// Wassereinlagerung ist kein Tageswert von 1 bis 5 mehr, sondern ein Symptom zum Antippen; alte Werte bleiben in der Auswertung.
const SCALE = [['stimmung', 'Stimmung', 'schlecht', 'super'], ['energie', 'Energie', 'müde', 'fit'], ['stress', 'Stress', 'keiner', 'sehr viel'], ['schlafq', 'Schlafqualität', 'schlecht', 'super'], ['haut', 'Haut', 'schlecht', 'super']];
const SCALE_ALL = [...SCALE, ['wasser', 'Wassereinlagerungen', 'keine', 'stark']];
const SYMS = ['Kopfschmerzen', 'Halsweh', 'Schnupfen', 'Husten', 'Bauchweh', 'Blähbauch', 'Pickel', 'Muskelkater', 'Wasser eingelagert'];
function befindenTxt(j) {
  if (!j) return '';
  const p = []; for (const [k, l] of SCALE_ALL) if (j[k]) p.push(`${l} ${j[k]}`);
  if (j.krank) p.push('krank'); return p.join(', ');
}
async function addSkinPhoto(ds, b64) {
  const id = `${slug(me())}_${ds}_${Date.now().toString(36)}`;
  await db.collection('skinpics').doc(id).set({ who: me(), date: ds, data: b64, created: Date.now() });
  const j = journalOf(ds) || {}; await saveJournal(ds, { fotos: [...(j.fotos || []), id] }); return id;
}
const picCache = new Map();
async function skinPic(id) { if (picCache.has(id)) return picCache.get(id); const r = await db.collection('skinpics').doc(id).get().catch(() => null); const d = r && r.data() ? r.data().data : null; if (d) picCache.set(id, d); return d; }
function pickImage() { return new Promise(res => { const i = h('input', { type: 'file', accept: 'image/*' }); i.onchange = () => res(i.files[0] || null); i.click(); }); }

/* ---------- Form (Jakob, 26. Dez. 2026) ----------
   Wie der Körper gerade aussieht, frei eingesprochen („verwässert, aber prall“). Feld `form` im Tageseintrag (journal).
   Der Verlauf zeigt alle Tage untereinander mit Gewicht und dem, was am Vortag Wasser und Fülle am meisten beeinflusst (Kohlenhydrate, Salz). */
const FORM_WORDS = [['verwässert', /verwässert|wassrig|wässrig|wasser gezogen|viel wasser/], ['trocken', /trocken/], ['prall', /prall|aufgepumpt/], ['voll', /\bvoll(er|e|es)?\b/], ['flach', /flach/], ['hart', /\bhart|\bhärter/], ['weich', /weich/], ['definiert', /definiert|definition|\bsixpack|bauchmuskeln/], ['Adern', /adern|vaskul/], ['aufgebläht', /aufgebläht|blähbauch/], ['schlank', /schlank|schmal/]];
// „nicht so prall“ zählt nicht als prall
function formTags(t) { t = (t || '').toLowerCase(); return FORM_WORDS.filter(([, re]) => { for (const m of t.matchAll(new RegExp(re.source, 'g'))) if (!/(nicht|kein\w*|kaum|wenig(er)?|ohne)\s+(\S+\s+)?$/.test(t.slice(0, m.index))) return true; return false; }).map(x => x[0]); }
const formsOf = who => journal.filter(x => x.who === (who || me()) && (x.form || '').trim()).sort((a, b) => a.date < b.date ? 1 : -1);
function formFacts(ds, who) {
  who = who || me(); const wg = weights.find(x => x.who === who && x.date === ds), d = dayIntake(who, ymd(addDays(parseYmd(ds), -1)));
  return [wg ? kgTxt(wg.kg) : '', d.logged ? `Vortag ${fmtInt(d.tot[3])} g Carbs, ${de(d.tot[7], 1)} g Salz` : ''].filter(Boolean).join(', ');
}
function openForms(back, only) {
  const all = formsOf(), cnt = new Map(); all.forEach(x => formTags(x.form).forEach(t => cnt.set(t, (cnt.get(t) || 0) + 1)));
  const tags = [...cnt].sort((a, b) => b[1] - a[1]).map(x => x[0]), list = only ? all.filter(x => formTags(x.form).includes(only)) : all, y = String(new Date().getFullYear());
  openSheet('Form', [h('div', { class: 'nw dom-well' },
    tags.length ? h('div', { class: 'bfchips fmtags' }, ...tags.map(t => h('button', { class: t === only ? 'on' : '', onclick: () => openForms(back, t === only ? null : t) }, t))) : null,
    list.length ? h('div', { class: 'ln sep' }, ...list.map(x => { const f = formFacts(x.date), d = parseYmd(x.date);
      return h('div', { class: 'lr tap fmr', onclick: () => openBefinden(x.date, () => openForms(back, only)) }, h('div', { class: 'fmtx' }, h('span', { class: 'fmd', text: x.date === today() ? 'Heute' : `${WD[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MON[d.getMonth()]}${x.date.startsWith(y) ? '' : ' ' + d.getFullYear()}` }), h('b', { text: x.form }), f ? h('span', { text: f }) : null), h('span', { class: 'chev', text: '›' })); }))
      : h('p', { class: 'slinfo', text: 'Noch nichts eingetragen.' }))]);
  if (back) sheetBack = back;
}

function openBefinden(ds0, back) {
  let ds = ds0 || today();
  // Noch nicht gespeicherte Tage merken, damit eine Auswahl sofort sichtbar ist
  const mem = {};
  // Das Form-Feld bleibt beim Neuzeichnen dasselbe, sonst bricht ein laufendes Diktat ab, wenn man nebenbei etwas antippt
  let fb = null;
  const formBar = () => {
    if (fb && fb.ds === ds) return fb.bar;
    if (fb) fb.bar.finish();
    const at = ds, ta = h('textarea', { rows: '1', placeholder: 'z. B. verwässert, aber prall' }); ta.value = (journalOf(at) || {}).form || '';
    let tmr = 0, last = ta.value.trim();
    const save = () => { clearTimeout(tmr); const v = ta.value.trim(); if (v === last) return; last = v; saveJournal(at, { form: v }).then(() => render()).catch(() => { last = null; toast('Nicht gespeichert, keine Verbindung'); }); };
    ta.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(save, 700); }); ta.addEventListener('change', save);
    fb = { ds: at, bar: dictBar(ta, save, true) }; fb.bar.classList.add('inl'); return fb.bar;
  };
  const draw = () => {
    const j = journalOf(ds) || mem[ds] || (mem[ds] = {}), pf = profiles[me()] || {}, skip = (suppSkips.find(x => x.who === me() && x.date === ds) || {}).skip || [];
    const up = part => { Object.assign(j, part); const sc = $('#sheet').scrollTop; draw(); $('#sheet').scrollTop = sc; saveJournal(ds, part).then(() => render()); };
    // Skala: Name links, „1 schlecht / 5 super“ rechts, darunter fünf gleich breite Knöpfe über die ganze Breite
    const scale = ([k, l, lo, hi]) => h('div', { class: 'nwsec' }, h('div', { class: 'bfhd' }, h('span', { class: 'nwlbl', text: l }), h('span', { class: 'bfe', text: `1 ${lo} / 5 ${hi}` })),
      h('div', { class: 'bfsc' }, h('div', { class: 'nwopts' }, ...[1, 2, 3, 4, 5].map(n => h('button', { class: j[k] === n ? 'on' : '', onclick: () => up({ [k]: j[k] === n ? 0 : n }) }, String(n))))));
    const have = j.symptome || [], setSym = l => up({ symptome: l });
    const sym = h('input', { class: 'nwtime bfin', value: have.filter(x => !SYMS.includes(x)).join(', '), placeholder: 'Anderes', onchange: e => setSym([...have.filter(x => SYMS.includes(x)), ...e.target.value.split(',').map(x => x.trim()).filter(Boolean)]) });
    // Notiz unten, immer erreichbar: tippen oder diktieren („Stress wegen Arbeit“). Wird Stress genannt und ist noch nichts gewählt, steht er danach auf 4.
    const note = h('textarea', { class: 'bfnote', rows: '1', placeholder: 'z. B. Stress wegen Arbeit' }); note.value = j.notiz || '';
    const saveNote = () => { const v = note.value.trim(); if (v === (j.notiz || '')) return; const part = { notiz: v }; if (v && !j.stress && /(viel|gro(ß|ss)er|mega|total|echt)?\s*(stress|gestresst)/i.test(v) && !/(kein|ohne|wenig|kaum|nicht)\s+(viel\s+)?(stress|gestresst)/i.test(v)) part.stress = 4; const at = ds; saveJournal(at, { notiz: '' }).then(() => saveJournal(at, part)).then(() => render()); Object.assign(j, part); if (part.stress) draw(); };
    note.addEventListener('change', saveNote);
    const pics = h('div', { class: 'bfpics' });
    for (const id of j.fotos || []) { const im = h('img', { alt: '' }); skinPic(id).then(d => { if (d) im.src = 'data:image/jpeg;base64,' + d; }); pics.appendChild(onLong(h('button', { class: 'bfpic', onclick: () => im.src && openPic(im.src) }, im), () => actionSheet('Foto', [['Löschen', () => { db.collection('skinpics').doc(id).delete(); up({ fotos: (j.fotos || []).filter(x => x !== id) }); }, 'red']]))); }
    pics.appendChild(h('button', { class: 'bfpic add', onclick: async () => { const f = await pickImage(); if (!f) return; toast('Foto wird gespeichert'); await addSkinPhoto(ds, await toJpeg64(f, 1024)); draw(); } }, '+'));
    openSheet('Wellbeing', [h('div', { class: 'nw bf dom-well' },
      dayStrip(ds, d => { ds = d; draw(); }, d => { const x = journalOf(d); return !!x && !!(befindenTxt(x) || (x.symptome || []).length || x.notiz || x.form); }),
      h('div', { class: 'nwbody' },
        h('div', { class: 'nwsec' }, h('div', { class: 'bfhd' }, h('span', { class: 'nwlbl', text: 'Form' }), formsOf().length ? h('button', { class: 'bflink fmall', onclick: () => { const d = ds; openForms(() => openBefinden(d, back)); } }, 'Verlauf ›') : null), formBar()),
        ...SCALE.map(scale),
        h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Krank' }), h('div', { class: 'nwopts two' }, h('button', { class: j.krank === false ? 'on' : '', onclick: () => up({ krank: false }) }, 'Nein'), h('button', { class: j.krank ? 'on' : '', onclick: () => up({ krank: true }) }, 'Ja'))),
        h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Symptome' }), h('div', { class: 'bfchips' }, ...SYMS.map(x => h('button', { class: have.includes(x) ? 'on' : '', onclick: () => setSym(have.includes(x) ? have.filter(y => y !== x) : [...have, x]) }, x))), sym),
        // Nur das Vergessene zählt: sonst müsste man jeden Tag alles bestätigen (Jakob, 25. Dez. 2026)
        (pf.supps || []).length ? h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Supplemente nicht genommen' }),
          h('div', { class: 'bfchips' }, ...pf.supps.map(s => h('button', { class: skip.includes(s.label) ? 'on' : '', onclick: () => { setSuppSkip(ds, s.label, !skip.includes(s.label)); const sc = $('#sheet').scrollTop; draw(); $('#sheet').scrollTop = sc; } }, s.label)))) : null,
        h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Fotos, z. B. Haut' }), pics),
        h('button', { class: 'bflink', onclick: () => { closeSheet(); openAssistant('Gibt es Muster zwischen meinem Essen, Schlaf, Stress und Befinden? Sei ehrlich, wie sicher das ist.'); } }, 'Muster finden ›')),
      dictBar(note, saveNote))]);
    if (back) sheetBack = back;
  };
  draw();
}
function openPic(src) { openSheet('', [h('img', { src, class: 'bfbig', alt: '' })]); }
function setSuppSkip(ds, label, skipIt, who) {
  who = who || me(); const cur = suppSkips.find(x => x.who === who && x.date === ds) || { who, date: ds, skip: [] };
  const skip = new Set(cur.skip || []); skipIt ? skip.add(label) : skip.delete(label);
  const doc = { who, date: ds, skip: [...skip] }; const i = suppSkips.indexOf(cur); if (i >= 0) suppSkips[i] = doc; else suppSkips.push(doc);
  return db.collection('suppskip').doc(jKey(who, ds)).set(doc);
}

/* ---------- Was die KI über die Person erfährt ---------- */
const DAIRY = /milch|joghurt|käse|kase|quark|skyr|sahne|butter|whey|molke|mozzarella|gouda|feta|frischkäse|kefir|buttermilch|eis\b|speiseeis|latte|cappuccino|pudding/i;
const SWEET = /schokolade|kuchen|keks|gummi|eis\b|speiseeis|nutella|nuss-nougat|zucker|honig|sirup|marmelade|konfitüre|cola|limo|saft|plätzchen|lebkuchen|praline|riegel|dattel/i;
const ALC = /(^|[\s,(-])(bier|wein|weinschorle|sekt|schnaps|wodka|gin|rum|likör|radler|aperol|cocktail|alkohol)\b|weißwein|rotwein|roséwein|weizenbier|pils\b/i;
function dayFacts(name, ds, times) {
  const e = diary[name + '_' + ds], d = dayIntake(name, ds), out = [];
  if (d.logged) {
    let dairy = 0, sweet = 0, alc = 0; const names = [];
    for (const f of (e && e.foods) || []) { if (!f.gr) continue; const k = (f.name || '') + ' ' + (f.src || ''); if (DAIRY.test(k)) dairy += f.gr; if (SWEET.test(k)) sweet += f.gr; if (ALC.test(k)) alc += f.gr; names.push(`${f.name} ${Math.round(f.gr)} g${times && f.t ? ` [${hmOf(f.t)}]` : ''}`); }
    out.push(`${Math.round(d.tot[0])} kcal, ${Math.round(d.tot[1])} g Eiweiß, ${Math.round(d.tot[2])} g Fett, ${Math.round(d.tot[3])} g KH, ${Math.round(d.tot[5])} g Zucker, ${Math.round(d.tot[4])} g Ballaststoffe`);
    out.push(`Milchprodukte ${Math.round(dairy)} g${sweet ? `, Süßes ${Math.round(sweet)} g` : ''}${alc ? `, Alkoholisches ${Math.round(alc)} ml` : ''}`);
    for (const p of planOn(ds)) { const fac = e && e.plans && e.plans[p.id]; if (fac) names.push(`${p.title} (${String(fac).replace('.', ',')} Portion)`); }
    if (names.length) out.push('Essen: ' + names.slice(0, times ? 40 : 18).join(', '));
  }
  const sl = sleeps.find(x => x.who === name && x.date === ds), m = sleepMinutes(sl); if (m != null) out.push(`Schlaf ${hm(m)} (${sl.bed} bis ${sl.wake})`);
  const tr = trainings.filter(x => x.who === name && x.date === ds); if (tr.length) out.push('Training ' + tr.map(x => `${x.min} min ${typeof trainLbl === 'function' ? trainLbl(x.kind) : x.kind}`).join(', '));
  const wg = weights.find(x => x.who === name && x.date === ds); if (wg) out.push(`Gewicht ${String(wg.kg).replace('.', ',')} kg`);
  const j = journalOf(ds, name); if (j) { const b = befindenTxt(j); if (b) out.push(b); if ((j.symptome || []).length) out.push('Symptome: ' + j.symptome.join(', ')); if (j.form) out.push('Form: ' + j.form.replace(/\n/g, ' / ')); if (j.notiz) out.push('Notiz: ' + j.notiz.replace(/\n/g, ' / ')); if ((j.fotos || []).length) out.push(`${j.fotos.length} Foto(s)`); }
  const sk = (suppSkips.find(x => x.who === name && x.date === ds) || {}).skip || []; if (sk.length) out.push('Supplemente vergessen: ' + sk.join(', '));
  return out;
}
function aiContext(days = 28) {
  const name = me(), pf = profiles[name] || {}, now = new Date(), t = today();
  const L = [`Heute ist ${WDL[now.getDay()]}, ${t}, ${pad(now.getHours())}:${pad(now.getMinutes())} Uhr. Du sprichst mit ${name || 'der Person'}.`];
  if (profiles[name]) { const nd = needsOf(pf); L.push(`Profil: ${pf.sex === 'w' ? 'Frau' : 'Mann'}, ${pf.age || '?'} Jahre, ${pf.height || '?'} cm, ${pf.weight || '?'} kg, Ziel ${pf.goal || 'halten'}, Ernährung ${pf.diet || 'alles'}${pf.protG ? `, Eiweißziel ${pf.protG} g` : ''}, Kalorienbedarf etwa ${Math.round(nd.kcal)} kcal${pf.special ? ', Besonderes: ' + pf.special : ''}.`); }
  if ((pf.supps || []).length) L.push('Supplemente täglich: ' + pf.supps.map(s => `${s.label} ${de(s.amt, 1)} ${s.i === 'multi' ? 'Tablette' : (REF[s.i] || [0, '', ''])[2]}${formOf(s) ? ' als ' + formOf(s)[1] : ''}`).join(', ') + '.');
  const vl = vorlagen.filter(v => v.who === name); if (vl.length) L.push('Vorlagen: ' + vl.map(v => `${v.name} = ${v.text}`).join('; '));
  const never = (hhSet.never || []); if (never.length) L.push('Mögen wir nicht: ' + never.join(', '));
  const open = mine(todos).filter(x => !x.repeat && !x.done).sort((a, b) => (a.date || '') < (b.date || '') ? -1 : 1).slice(0, 60);
  if (open.length) L.push('Offene To-dos und Termine: ' + open.map(x => `${x.text} (${x.date || t}${x.time ? ' ' + x.time + (x.remind === 'off' ? ', ohne Erinnerung' : `, Erinnerung ${x.remind === undefined || x.remind === '' ? 'aus' : x.remind + ' min vorher'}`) : ''})`).join('; '));
  const rep = mine(todos).filter(x => x.repeat); if (rep.length) L.push('Wiederkehrend: ' + rep.map(x => `${x.text} (${x.repeat}${x.time ? ' ' + x.time : ''})`).join('; '));
  L.push('Mitteilungen auf diesem Gerät: ' + (typeof pushDoc === 'function' && pushDoc() ? 'an' : 'aus (einschalten unter Einstellungen > Mitteilungen)'));
  const shop = items.filter(i => !i.checked); if (shop.length) L.push('Einkaufsliste: ' + shop.map(i => i.name + (i.qty ? ' ' + i.qty : '')).join(', '));
  if (typeof hintContext === 'function') { const hc = hintContext(); if (hc) L.push(hc); }
  L.push('Bei der Aktion befinden gibt es zusätzlich die Felder stress (1 keiner bis 5 sehr viel) und schlafq (Schlafqualität, 1 schlecht bis 5 super). Setze sie, wenn die Person davon spricht, den Grund für Stress in notiz.');
  if (pantry.length) L.push('Vorrat: ' + pantry.map(p => `${p.name}${p.qty ? ' ' + p.qty : ''}${(t => t ? ', ' + t : '')(typeof leftTxt === 'function' ? leftTxt(pantryLeft(p)) : null)} (seit ${Math.max(0, Math.round((Date.now() - (p.added || Date.now())) / 864e5))} Tagen)`).join(', '));
  if (recipes.length) L.push('Eigene Rezepte: ' + recipes.map(r => r.title).slice(0, 250).join(', '));
  const next = plan.filter(p => p.date >= t && p.date <= ymd(addDays(now, 7))).sort((a, b) => a.date < b.date ? -1 : 1); if (next.length) L.push('Geplant: ' + next.map(p => `${p.date} ${p.title}`).join('; '));
  L.push(`\nLetzte ${days} Tage (neueste zuerst; bei Gegessenem der letzten 3 Tage in [ ] die Uhrzeit des Eintragens):`);
  for (let i = 0; i < days; i++) { const ds = ymd(addDays(now, -i)), f = dayFacts(name, ds, i < 3); L.push(`${ds} ${WD[(parseYmd(ds).getDay() + 6) % 7]}: ${f.length ? f.join('; ') : 'nichts eingetragen'}`); }
  L.push('\nTabelle (alle Tage der letzten 90 Tage, Semikolon getrennt, leer = nicht eingetragen):\n' + analysisTable(90));
  return L.join('\n');
}
const hmOf = t => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}`; };
// Alle Daten als Tabelle (Jakob, Dez. 2026: der Assistent soll Schlaf, Befinden, Haut, Essen und Training wirklich gegeneinander auswerten).
// Eine Zeile je Tag, damit die KI mit Python rechnen kann statt zu raten.
function analysisTable(days = 90, name = me()) {
  const cell = v => v == null || v === '' ? '' : String(v).replace(/[;\n\r]+/g, ', ');
  const num = (v, k = 0) => v == null || !isFinite(v) ? '' : String(Math.round(v * 10 ** k) / 10 ** k);
  const head = ['datum', 'wochentag', 'essen_eingetragen', 'kcal', 'eiweiss_g', 'fett_g', 'ges_fett_g', 'kh_g', 'zucker_g', 'ballaststoffe_g', 'salz_g', 'milchprodukte_g', 'suesses_g', 'alkohol_ml', 'letztes_essen_uhr', 'bett', 'aufgewacht', 'schlaf_h', 'training_min', 'training_art', 'gewicht_kg', 'stimmung', 'energie', 'stress', 'schlafqualitaet', 'haut', 'wassereinlagerung', 'krank', 'symptome', 'form', 'notiz', 'supplemente_vergessen', 'lebensmittel'];
  const rows = [head.join(';')], now = new Date();
  for (let i = days - 1; i >= 0; i--) {
    const ds = ymd(addDays(now, -i)), e = diary[name + '_' + ds], d = dayIntake(name, ds), r = {};
    r.datum = ds; r.wochentag = WD[(parseYmd(ds).getDay() + 6) % 7]; r.essen_eingetragen = d.logged ? 1 : 0;
    if (d.logged) {
      let dairy = 0, sweet = 0, alc = 0, last = 0; const names = [];
      for (const f of (e && e.foods) || []) { if (!f.gr) continue; const k = (f.name || '') + ' ' + (f.src || ''); if (DAIRY.test(k)) dairy += f.gr; if (SWEET.test(k)) sweet += f.gr; if (ALC.test(k)) alc += f.gr; if (f.t && f.t > last) last = f.t; names.push(`${f.name} ${Math.round(f.gr)} g`); }
      for (const p of planOn(ds)) { const fac = e && e.plans && e.plans[p.id]; if (fac) names.push(`${p.title} ${fac} Portion`); }
      Object.assign(r, { kcal: num(d.tot[0]), eiweiss_g: num(d.tot[1]), fett_g: num(d.tot[2]), ges_fett_g: num(d.tot[6]), kh_g: num(d.tot[3]), zucker_g: num(d.tot[5]), ballaststoffe_g: num(d.tot[4]), salz_g: num(d.tot[7], 1), milchprodukte_g: num(dairy), suesses_g: num(sweet), alkohol_ml: num(alc), letztes_essen_uhr: last && ymd(new Date(last)) === ds ? hmOf(last) : '', lebensmittel: names.slice(0, 25).join(', ') });
    }
    const sl = sleeps.find(x => x.who === name && x.date === ds), m = sleepMinutes(sl); if (m != null) Object.assign(r, { bett: sl.bed, aufgewacht: sl.wake, schlaf_h: num(m / 60, 2) });
    const tr = trainings.filter(x => x.who === name && x.date === ds); if (tr.length) Object.assign(r, { training_min: tr.reduce((a, x) => a + (+x.min || 0), 0), training_art: tr.map(x => typeof trainLbl === 'function' ? trainLbl(x.kind) : x.kind).join(', ') });
    const wg = weights.find(x => x.who === name && x.date === ds); if (wg) r.gewicht_kg = num(+wg.kg, 1);
    const j = journalOf(ds, name); if (j) { for (const [k] of SCALE_ALL) if (j[k]) r[k === 'wasser' ? 'wassereinlagerung' : k === 'schlafq' ? 'schlafqualitaet' : k] = j[k]; if (typeof j.krank === 'boolean') r.krank = j.krank ? 1 : 0; r.symptome = (j.symptome || []).join(', '); r.form = j.form || ''; r.notiz = j.notiz || ''; }
    const sk = (suppSkips.find(x => x.who === name && x.date === ds) || {}).skip || []; if (sk.length) r.supplemente_vergessen = sk.join(', ');
    rows.push(head.map(k => cell(r[k])).join(';'));
  }
  return rows.join('\n');
}
// Fragen nach Mustern und Zusammenhängen bekommen das gründlichere Modell und die Tabelle als Datei zum Rechnen
const DEEP_Q = /muster|zusammenh|warum|wieso|weshalb|analys|auswert|korrel|liegt das|einfluss|auswirk|trend|entwickl|vergleich|immer wenn|jedes mal|woran|ursache|hängt .* ab|haut|pickel|unreine|blähbauch|müde|schlapp|schlecht geschlafen|schlafe .*schlecht|energie|gewicht .*(zu|ab)/i;

/* ---------- Aktionen der KI ausführen ---------- */
const validDs = d => /^\d{4}-\d{2}-\d{2}$/.test(d || '') ? d : today();
// Erinnerung in Minuten vorher; 'off' = keine. Ohne Angabe gilt der Standard (15 Minuten).
const remOf = v => v === undefined || v === null || v === '' ? null : /^(aus|off|keine?|nein|false)$/i.test(String(v)) || v === -1 ? 'off' : Math.max(0, Math.min(1440, Math.round(+v))) || (+v === 0 ? 0 : null);
const remTxt = r => r === 'off' ? ', ohne Erinnerung' : r === 0 ? ', Erinnerung zur Uhrzeit' : r >= 1440 && r % 1440 === 0 ? `, Erinnerung ${r / 1440} Tag(e) vorher` : r ? `, Erinnerung ${r >= 60 && r % 60 === 0 ? r / 60 + ' Std.' : r + ' Min.'} vorher` : '';
function openPlanDay(ds) { planSub = 'cal'; calSel = ds; calMonth = null; if (typeof calWeek !== 'undefined') { calWeek = monday(parseYmd(ds)); calMode = 'week'; } if (typeof closeSheet === 'function') closeSheet(); goTab('todo', 1); if (tab === 'todo') { renderHead(); render(); } }
const hhmm = t => { const m = String(t || '').match(/(\d{1,2})[:.](\d{2})/); return m ? `${pad(+m[1])}:${m[2]}` : ''; };
async function runAction(a, notes, orig) {
  const ds = validDs(a.datum), dl = ds === today() ? 'heute' : ds === ymd(addDays(new Date(), -1)) ? 'gestern' : shortDate(ds);
  try {
    if (a.typ === 'essen' && a.text) {
      notes.push({ text: `Trage Essen für ${dl} ein …`, busy: true });
      const r = await logFoodText(me(), ds, a.text, orig); notes.pop();
      const kc = r.foods.reduce((s, f) => s + (f.v && f.gr ? f.v[0] * f.gr / 100 : 0), 0), qs = r.foods.filter(f => f.unknown).length;
      notes.push({ text: `Essen ${dl}: ${r.foods.map(f => f.name).join(', ')} (${Math.round(kc)} kcal)${qs ? `, ${qs} nicht gefunden` : ''}`, title: `Eingetragen, ${dl}`, sum: Math.round(kc),
        items: r.foods.map(f => ({ n: f.name, g: Math.round(f.gr || 0), k: f.v && f.gr ? Math.round(f.v[0] * f.gr / 100) : null, p: f.v && f.gr ? Math.round(f.v[1] * f.gr / 100) : 0, f: f.v && f.gr ? Math.round(f.v[2] * f.gr / 100) : 0 })), open: () => openDiary(me(), ds, () => openAssistant()) });
    } else if (a.typ === 'schlaf') {
      const b = hhmm(a.bett), w = hhmm(a.aufwachen); if (!b || !w) return;
      await db.collection('sleep').doc(`${slug(me())}_${ds}`).set({ who: me(), date: ds, bed: b, wake: w });
      notes.push({ text: `Schlaf ${dl}: ${b} bis ${w}`, open: () => openSleep(ds) });
    } else if (a.typ === 'befinden') {
      const part = {}; for (const [k] of SCALE_ALL) if (a[k] >= 1 && a[k] <= 5) part[k] = Math.round(a[k]);
      if (typeof a.krank === 'boolean') part.krank = a.krank; if ((a.symptome || []).length) part.symptome = a.symptome.map(String); if (a.notiz) part.notiz = String(a.notiz);
      // Die KI kennt nur „notiz“: Beschreibt die Notiz die Form („verwässert, aber prall“), gehört sie ins Form-Feld (trockene Haut nicht)
      if (part.notiz && !a.form && /verwässert|\bprall|\bflach|definiert|\bform\b|\btrocken/i.test(part.notiz) && !/haut|lippen|husten|hals|augen/i.test(part.notiz)) { a.form = part.notiz; delete part.notiz; }
      if (a.form) { const o = (journalOf(ds) || {}).form || '', n = String(a.form); part.form = o && !o.includes(n) ? o + '\n' + n : o || n; }
      const j = await saveJournal(ds, part); notes.push({ text: `Befinden ${dl}: ${[befindenTxt(j), part.form ? 'Form: ' + part.form : '', (j.symptome || []).join(', ')].filter(Boolean).join(', ') || 'gespeichert'}`, open: () => openBefinden(ds) });
    } else if (a.typ === 'supplemente') {
      const pf = profiles[me()] || {}, all = (pf.supps || []).map(s => s.label);
      const want = (a.namen || []).some(n => /^alle?$/i.test(n)) ? all : all.filter(l => (a.namen || []).some(n => norm(l).includes(norm(n)) || norm(n).includes(norm(l))));
      // genommen = true: doch genommen (Vergessen-Markierung weg); bis: mehrere Tage (Jakob, Dez. 2026)
      const took = a.genommen === true, end = a.bis && validDs(a.bis) > ds ? validDs(a.bis) : ds, dates = [];
      for (let d = ds; d <= end && dates.length < 31; d = ymd(addDays(parseYmd(d), 1))) dates.push(d);
      for (const d of dates) for (const l of want) await setSuppSkip(d, l, !took);
      const span = dates.length > 1 ? `${shortDate(dates[0])} bis ${shortDate(end)}` : dl;
      if (want.length) notes.push({ text: `${took ? 'Genommen' : 'Nicht genommen'} ${span}: ${want.join(', ')}`, open: () => openBefinden(end) });
    } else if (a.typ === 'todo' && a.text) {
      // Termine und To-dos (Jakob, Dez. 2026): mit Uhrzeit, Erinnerung (Minuten vorher) und Wiederholung
      const tm = hhmm(a.uhrzeit), rem = remOf(a.erinnern), rep = ['daily', 'workdays', 'weekly', 'monthly'].includes(a.wiederholen) ? a.wiederholen : '';
      await db.collection('todos').doc().set(Object.assign({ who: me(), text: cap(a.text), date: ds, time: tm, repeat: rep, done: false, doneOn: '', doneDays: {}, created: Date.now() }, rem != null ? { remind: rem } : {}));
      notes.push({ text: `${tm ? 'Termin' : 'To-do'} ${dl}${tm ? ' ' + tm : ''}: ${cap(a.text)}${tm ? remTxt(rem) : ''}`, open: () => openPlanDay(ds) });
    } else if ((a.typ === 'todo_aendern' || a.typ === 'todo_verschieben') && a.text) {
      const k = norm(a.text), hit = y => norm(y.text).includes(k) || k.includes(norm(y.text));
      const x = mine(todos).filter(y => !y.done || a.erledigt === false).sort((p, q) => hit(q) - hit(p) || (p.date || '') < (q.date || '') ? -1 : 1)[0];
      if (!x || !hit(x)) { notes.push({ text: `Nicht gefunden: ${a.text}` }); return; }
      if (a.loeschen) { await db.collection('todos').doc(x.id).delete(); notes.push({ text: `Gelöscht: ${x.text} (lässt sich 60 Tage lang zurückholen)` }); return; }
      const up = {};
      if (a.datum && validDs(a.datum) !== x.date) Object.assign(up, { date: validDs(a.datum), done: false, doneOn: '' });
      if (a.uhrzeit != null && a.uhrzeit !== '') up.time = hhmm(a.uhrzeit); else if (a.uhrzeit === '') up.time = '';
      const rem = remOf(a.erinnern); if (rem != null) up.remind = rem;
      if (a.neuer_text) up.text = cap(a.neuer_text);
      if (typeof a.erledigt === 'boolean') Object.assign(up, x.repeat ? {} : { done: a.erledigt, doneOn: a.erledigt ? today() : '' });
      if (!Object.keys(up).length) return;
      await db.collection('todos').doc(x.id).update(up);
      const d2 = up.date || x.date || today(), t2 = up.time != null ? up.time : x.time;
      notes.push({ text: `${a.erledigt ? 'Erledigt' : 'Geändert'}: ${up.text || x.text}, ${d2 === today() ? 'heute' : shortDate(d2)}${t2 ? ' ' + t2 : ''}${rem != null ? remTxt(rem) : ''}`, open: () => openPlanDay(d2) });
    } else if (a.typ === 'loeschen' || a.typ === 'essen_verschieben') {
      if (a.typ === 'essen_verschieben') a.bereich = 'essen';
      const r = await deleteByAction(a, ds); if (r) notes.push(r);
    } else if (a.typ === 'wiederherstellen' && a.text) {
      notes.push({ text: 'Suche, was gelöscht wurde …', busy: true });
      const r = await restoreByText(a.text, a.datum); notes.pop();
      notes.push({ text: r || `Nichts Passendes gefunden: ${a.text}`, open: () => openTrash() });
    } else if (a.typ === 'einkauf') {
      for (const it of a.items || []) if (it && it.name) addItem((it.menge ? it.menge + ' ' : '') + it.name);
      if ((a.items || []).length) notes.push({ text: 'Auf der Liste: ' + a.items.map(i => i.name).join(', '), open: () => openShopList() });
    } else if (a.typ === 'rezept' && a.rezept && a.rezept.title) {
      const r = a.rezept, ref = db.collection('recipes').doc();
      await ref.set({ title: cap(r.title), servings: String(r.servings || 2), source: 'Assistent', ingredients: (r.ingredients || []).filter(g => g && g.name).map(g => ({ name: cap(g.name), amount: String(g.amount || '').trim() })), steps: (r.steps || []).map(String), tags: [], off: [], mealprep: false, fav: false, thumb: null, hasPhoto: false, updated: Date.now(), created: Date.now(), by: me() });
      notes.push({ text: `Rezept gespeichert: ${cap(r.title)}`, open: () => { const rr = recipes.find(x => x.id === ref.id); if (rr && typeof openRecipe === 'function') openRecipe(rr); else goTab('rec', 1); } });
    } else if (a.typ === 'planen' && a.rezept_titel) {
      const r = recipes.find(x => norm(x.title) === norm(a.rezept_titel)) || recipes.find(x => norm(x.title).includes(norm(a.rezept_titel)));
      // Gleiches Rezept an mehreren Tagen (Meal Prep): Zutaten nur einmal auf die Liste
      const k = r ? r.id : norm(a.rezept_titel), again = notes.some(n => n.plan === k);
      await addPlan({ date: ds, title: r ? r.title : cap(a.rezept_titel), recipeId: r ? r.id : null, noList: again });
      notes.push({ text: `Eingeplant ${dl}: ${r ? r.title : cap(a.rezept_titel)}`, open: () => goTab('cal', 1), plan: k });
    } else if (a.typ === 'vorlage' && a.name && a.text) {
      const ex = vorlagen.find(v => v.who === me() && norm(v.name) === norm(a.name));
      await db.collection('vorlagen').doc(ex ? ex.id : undefined).set({ who: me(), name: cap(a.name), text: a.text, created: ex ? ex.created : Date.now() });
      notes.push({ text: `Vorlage gespeichert: ${cap(a.name)}` });
    }
  } catch (e) { console.error(e); notes.push({ text: 'Konnte nicht alles eintragen, bitte prüfen.' }); }
}


// Löschen durch den Assistenten (Jakob, Dez. 2026: „das, was ich heute Morgen eingetragen habe, soll raus“).
// Alles geht über normale Datenbank-Änderungen, die Datenbank hebt die alte Fassung 60 Tage auf (Zuletzt gelöscht).
const nameHit = (n, ws) => { const a = norm(n || ''); return (ws || []).some(w => { const b = norm(w); return b && (a.includes(b) || b.includes(a) || a.replace(/(n|en|e|s)$/, '') === b.replace(/(n|en|e|s)$/, '')); }); };
const UNDO_TXT = ' (unter Einstellungen > Zuletzt gelöscht 60 Tage lang zurückholbar)';
async function deleteByAction(a, ds) {
  const b = String(a.bereich || 'essen').toLowerCase(), ws = (a.namen || []).concat(a.text ? [a.text] : []).filter(Boolean), dl = ds === today() ? 'heute' : shortDate(ds), who = me();
  const delDocs = async (coll, list) => { for (const x of list) await db.collection(coll).doc(x.id).delete(); return list.length; };
  if (b === 'essen') {
    const id = who + '_' + ds, ref = db.collection('diary').doc(id);
    const cur = (await ref.get()).data() || diary[id]; if (!cur || !(cur.foods || []).length) return { text: `Für ${dl} ist nichts eingetragen.` };
    const mins = t => { const m = String(t || '').match(/(\d{1,2})[:.](\d{2})/); return m ? +m[1] * 60 + +m[2] : null; };
    const von = mins(a.von), bis = mins(a.bis && /:/.test(a.bis) ? a.bis : null);
    const inTime = f => { if (von == null && bis == null) return false; if (!f.t || ymd(new Date(f.t)) !== ds) return false; const d = new Date(f.t), m = d.getHours() * 60 + d.getMinutes(); return (von == null || m >= von) && (bis == null || m <= bis); };
    const tMax = Math.max(0, ...cur.foods.map(f => f.t || 0)), lastBlock = f => a.zuletzt && tMax && f.t && tMax - f.t < 3 * 60e3;
    const gone = cur.foods.filter(f => a.alles || lastBlock(f) || (ws.length && nameHit(f.name, ws)) || (!ws.length && inTime(f)) || (ws.length && (von != null || bis != null) && inTime(f) && nameHit(f.name, ws)));
    if (!gone.length) return { text: `Nichts Passendes gefunden${ws.length ? ': ' + ws.join(', ') : ''}` };
    const e = JSON.parse(JSON.stringify(cur)); e.foods = cur.foods.filter(f => !gone.includes(f)); if (a.alles && !a.nach) e.plans = {};
    // Verschieben (Jakob: „was ich grad eingetragen hab, gehört zu gestern“): auf dem Zieltag einfügen, hier rausnehmen
    const to = a.nach && /^\d{4}-\d{2}-\d{2}$/.test(a.nach) && a.nach !== ds ? a.nach : null;
    if (to) {
      const tid = who + '_' + to, tref = db.collection('diary').doc(tid);
      const tc = (await tref.get()).data() || diary[tid] || { person: who, date: to, text: '', foods: [], plans: {} };
      const te = JSON.parse(JSON.stringify(tc)); te.foods = [...JSON.parse(JSON.stringify(gone)), ...(te.foods || [])]; te.plans = te.plans || {};
      await tref.set(te); diary[tid] = te;
    }
    await ref.set(e); diary[id] = e; render();
    if (to) { const tl = to === today() ? 'heute' : to === ymd(addDays(new Date(), -1)) ? 'gestern' : shortDate(to); return { text: `Verschoben von ${dl} nach ${tl}: ${gone.map(f => f.name).join(', ')}`, open: () => openDiary(who, to, () => openAssistant()) }; }
    return { text: `Gelöscht ${dl}: ${gone.map(f => f.name).join(', ')}${UNDO_TXT}`, open: () => openDiary(who, ds, () => openAssistant()) };
  }
  const pick = { einkauf: ['items', items, x => x.name], vorrat: ['pantry', pantry, x => x.name], rezept: ['recipes', recipes, x => x.title], vorlage: ['vorlagen', vorlagen.filter(v => v.who === who), x => x.name] }[b];
  if (pick) {
    const [coll, list, nm] = pick, hit = list.filter(x => nameHit(nm(x), ws));
    if (!hit.length) return { text: `Nicht gefunden: ${ws.join(', ')}` };
    if (b === 'rezept' && hit.length > 1 && ws.length === 1) hit.splice(1);
    await delDocs(coll, hit); render();
    return { text: `Gelöscht: ${hit.map(nm).join(', ')}${UNDO_TXT}` };
  }
  if (b === 'plan') { const hit = plan.filter(p => p.date === ds && (!ws.length || nameHit(p.title, ws))); if (!hit.length) return { text: `Für ${dl} ist nichts geplant.` }; await delDocs('plan', hit); render(); return { text: `Aus dem Wochenplan ${dl}: ${hit.map(p => p.title).join(', ')}${UNDO_TXT}` }; }
  const one = { schlaf: ['sleep', sleeps, 'Schlaf'], gewicht: ['weight', weights, 'Gewicht'], befinden: ['journal', journal, 'Befinden'] }[b];
  if (one) { const hit = one[1].filter(x => x.who === who && x.date === ds); if (!hit.length) return { text: `${one[2]} ${dl}: nichts eingetragen` }; await delDocs(one[0], hit); render(); return { text: `${one[2]} ${dl} gelöscht${UNDO_TXT}` }; }
  if (b === 'training') { const hit = trainings.filter(x => x.who === who && x.date === ds && (!ws.length || nameHit(typeof trainLbl === 'function' ? trainLbl(x.kind) : x.kind, ws))); if (!hit.length) return { text: `Training ${dl}: nichts gefunden` }; await delDocs('training', hit); render(); return { text: `Training ${dl} gelöscht: ${hit.map(x => `${x.min} min`).join(', ')}${UNDO_TXT}` }; }
  return null;
}

/* ---------- Vorher/Nachher nach Änderungen am Essen oder an Supplementen (Jakob, Dez. 2026) ---------- */
// Wochenschnitt (letzte 7 Tage, nur eingetragene Tage) aller Nährstoffe mit Bedarf
function weekSnap() {
  const pf = profiles[me()]; if (!pf) return null;
  const days = [...Array(7)].map((_, i) => ymd(addDays(new Date(), i - 6))), d = rangeData(me(), days), refs = allRefs(needsOf(pf));
  const v = {}; for (const i in refs) v[i] = d.n ? d.total[i] / d.n : 0;
  return { v, refs, n: d.n };
}
// Zeilen für die Tabelle: was sich geändert hat, sonst die Nährstoffe der genannten Supplemente
function snapRows(a, b, keys) {
  if (!a || !b) return [];
  const pctOf = (x, i) => b.refs[i][0] ? x / b.refs[i][0] * 100 : 0;
  let ks = Object.keys(b.refs).map(Number).filter(i => Math.abs(pctOf(b.v[i], i) - pctOf(a.v[i] || 0, i)) >= 4)
    .sort((x, y) => Math.abs(pctOf(b.v[y], y) - pctOf(a.v[y] || 0, y)) - Math.abs(pctOf(b.v[x], x) - pctOf(a.v[x] || 0, x)));
  for (const k of keys) if (b.refs[k] && !ks.includes(k)) ks.unshift(k);
  return ks.slice(0, 4).map(i => { const r = b.refs[i], lim = LIMIT_KEYS.has(i), p = pctOf(b.v[i], i);
    return { nm: r[1], unit: r[2], a: a.v[i] || 0, b: b.v[i], ref: r[0], p: Math.round(p), st: i === 0 ? (p > 110 ? 'y' : p >= 80 ? 'g' : 'y') : lvl(p, lim) }; });
}
function boxView(rows) {
  return h('div', { class: 'nbox cmbox' }, h('div', { class: 'nbl' }, h('span', { text: 'Wochenschnitt' }), h('span', { text: 'vorher → jetzt' })),
    ...rows.map(r => h('div', { class: 'lr' }, h('span', { class: 'tx', text: r.nm }),
      h('span', { class: 'n' }, Math.abs(r.a - r.b) / Math.max(1e-9, r.ref) * 100 >= 1 ? h('span', { class: 'was', text: nf(r.a) + ' → ' }) : null, h('b', { class: 'lv ' + r.st, text: nf(r.b) }), ` / ${nf(r.ref)} ${r.unit}`),
      h('span', { class: 'mb ' + r.st }, h('i', { style: `width:${Math.min(100, r.p)}%` })))));
}
function weekFacts() {
  const days = [...Array(7)].map((_, i) => ymd(addDays(new Date(), i - 6)));
  const tr = days.reduce((x, d) => x + trainMin(d), 0), sl = days.map(d => sleepMinutes(sleepOf(d))).filter(x => x != null);
  return `Diese Woche: Training ${tr} min an ${days.filter(d => trainMin(d) > 0).length} Tagen, Schlaf im Schnitt ${sl.length ? hm(Math.round(sl.reduce((a, b) => a + b, 0) / sl.length)) : 'nicht eingetragen'}.`;
}

// Einkaufs-Vorschläge für den Chat: dieselbe Rechnung wie Start > Einkaufen (Wochenlücken, nur Alltägliches)
function chatBuy() {
  try { const st = gapState(); if (!st || st.none) return []; return [jodTip(st), ...buyCandidates(st)].filter(Boolean).slice(0, 3).map(f => ({ name: f.name, grund: f.txt || fitTxt(f) })); } catch (e) { return []; }
}

/* ---------- Chat ---------- */
const CHAT_KEY = () => 'ep_chat_' + slug(me() || 'x');
function chatLoad() { try { return JSON.parse(LS.get(CHAT_KEY()) || '[]'); } catch (e) { return []; } }
function chatSave(m) { try { LS.set(CHAT_KEY(), JSON.stringify(m.slice(-40))); } catch (e) { } }
const IDEAS = [
  'Gestern 7 Stunden geschlafen, Haut etwas schlechter, heute Supplemente vergessen',
  'Asiatisches Rezept mit viel Eiweiß und wenig Kohlenhydraten, gern mit Chinakohl',
  'Ich habe die nächsten 3 Tage keine Zeit zum Kochen, plan mir Meal Prep',
  'Gibt es Muster zwischen meinem Essen und meiner Haut?'];
let chatBusy = false;
// Zeichen des Assistenten: Logo in Klein, steht links neben jeder Antwort
const AI_SVG = '<svg viewBox="0 0 100 100"><circle cx="66" cy="31" r="9" fill="currentColor"/><line x1="25" y1="54" x2="75" y2="54" stroke="currentColor" stroke-width="10" stroke-linecap="round"/><line x1="37" y1="71" x2="63" y2="71" stroke="currentColor" stroke-width="10" stroke-linecap="round"/></svg>';
const chAva = () => h('span', { class: 'chava' }, svgEl(AI_SVG));
// Uhrzeit nur, wenn seit der letzten Nachricht mehr als 15 Minuten vergangen sind (wie in Nachrichten-Apps)
function stampOf(m, prev) {
  if (!m.t || (prev && prev.t && m.t - prev.t < 15 * 60e3)) return null;
  const d = new Date(m.t), day = ymd(d) === today() ? 'Heute' : ymd(d) === ymd(addDays(new Date(), -1)) ? 'Gestern' : shortDate(ymd(d));
  return h('div', { class: 'chstamp', text: `${day} ${pad(d.getHours())}:${pad(d.getMinutes())}` });
}
// Eingetragenes Essen als kleine Karte im Chat: je Lebensmittel Menge, Fett, Eiweiß, Kalorien
function foodCard(n, open) {
  return h('button', { class: 'chfood', type: 'button', onclick: open }, h('span', { class: 'chfh' }, h('span', { text: n.title || 'Eingetragen' }), h('b', { text: `${fmtInt(n.sum || 0)} kcal` })),
    ...n.items.map(x => h('span', { class: 'chfr' }, h('span', { class: 'tx' }, x.n, h('small', { text: x.k == null ? 'nicht gefunden' : `${fmtInt(x.g)} g, ${x.f} g Fett, ${x.p} g Eiweiß` })), h('span', { class: 'n', text: x.k == null ? '' : fmtInt(x.k) }))));
}
let busyTxt = 'Einen Moment …';
function openAssistant(prefill) {
  if (!me()) return showWho && showWho();
  // Nach 6 Stunden Pause beginnt ein neuer Chat (Jakob, Dez. 2026: sonst immer der ewig lange alte Verlauf)
  let msgs = chatLoad(); const lastT = msgs.length ? msgs[msgs.length - 1].t || 0 : 0;
  if (msgs.length && Date.now() - lastT > 6 * 3600e3) { LS.del(CHAT_KEY()); msgs = []; }
  let photo = null;
  const list = h('div', { class: 'chat' });
  const inp = h('textarea', { class: 'chin', rows: '1', placeholder: 'Nachricht', enterkeyhint: 'send' });
  const grow = () => { inp.style.height = 'auto'; inp.style.height = Math.min(160, inp.scrollHeight) + 'px'; };
  const mic = h('button', { class: 'chmic', type: 'button', 'aria-label': 'Sprechen' }, ic('microphone'));
  const pic = h('button', { class: 'chpic', type: 'button', 'aria-label': 'Foto' }, ic('image'));
  const send = h('button', { class: 'chsend', type: 'button', 'aria-label': 'Senden' }, svgEl('<svg viewBox="0 0 24 24"><path d="M12 19V5M5.5 11.5 12 5l6.5 6.5"/></svg>'));
  const picLbl = h('div', { class: 'chphoto hidden' });
  const scroll = () => requestAnimationFrame(() => { const s = list.parentElement || $('#sheet'); s.scrollTop = s.scrollHeight; });
  const open_ = new Set(); let clr = null;
  const draw = (keep) => {
    if (clr) clr.classList.toggle('hidden', !msgs.length);
    list.replaceChildren(...(msgs.length ? [] : [h('div', { class: 'cm a' }, chAva(), h('div', { class: 'cmt', text: `Hi ${me()}! Erzähl mir einfach, wie dein Tag war, was du gegessen hast oder was du brauchst.` }))]), // Begrüßung als Nachricht (Jakob, 3. Dez. 2026)
      ...msgs.flatMap((m, i) => [stampOf(m, msgs[i - 1]), h('div', { class: 'cm ' + (m.role === 'user' ? 'u' : 'a') },
        m.role === 'user' ? null : chAva(),
        m.img ? h('div', { class: 'cmimg', text: 'Foto' }) : null,
        m.box ? boxView(m.box) : null,
        m.text && m.role === 'user' && m.text.length > 260 && !open_.has(m) ? [h('div', { class: 'cmt clamp' }, h('span', { text: m.text })), h('button', { class: 'cmmore', type: 'button', onclick: () => { open_.add(m); draw(true); } }, 'Mehr anzeigen')] : m.text ? h('div', { class: 'cmt', text: m.text }) : null,
        ...((m.sugg || []).length ? [h('div', { class: 'cmsug' }, h('div', { class: 'nbl', text: 'Für die Einkaufsliste' }), ...m.sugg.map(x => h('div', { class: 'lr' }, h('span', { class: 'tx' }, x.name, x.grund ? h('span', { class: 'why', text: x.grund }) : null), slAddBtn(x.name))))] : []),
        ...(m.notes || []).map(n => n.items && n.items.length ? foodCard(n, () => noteOpen(n)) : h('button', { class: 'cmn' + (n.open || n.ds ? ' tap' : ''), onclick: () => noteOpen(n) }, n.text + (n.open || n.ds ? ' ›' : ''))))]).filter(Boolean),
      ...(chatBusy ? [h('div', { class: 'cm a' }, h('span', { class: 'chava' }, thinker()), h('div', { class: 'cmt typing', 'aria-label': busyTxt }, h('span', { class: 'shim', text: busyTxt === 'Einen Moment …' ? 'Denke nach …' : busyTxt })))] : []));
    if (!keep) scroll();
  };
  // Hinweise nach dem Neuladen wieder antippbar machen (Funktionen gehen beim Speichern verloren)
  const noteOpen = n => { if (n.open) return n.open(); if (n.kind === 'essen') openDiary(me(), n.ds, () => openAssistant()); else if (n.kind === 'befinden') openBefinden(n.ds); else if (n.kind === 'schlaf') openSleep(n.ds); else if (n.kind === 'todo') openPlanDay(n.ds); else if (n.kind) goTab(n.kind, 1); };
  let sending = false;
  const go = async () => {
    if (chatBusy || sending) return;
    if (dict) { sending = true; await stopDict(); sending = false; }
    const text = inp.value.trim(); if (!text && !photo) return;
    const fr = photo; photo = null; picLbl.classList.add('hidden');
    const history = msgs.slice(-14).map(m => ({ role: m.role, text: m.text + ((m.notes || []).length ? '\n[Erledigt: ' + m.notes.map(n => n.text).join('; ') + ']' : '') }));
    msgs.push({ role: 'user', text: text || 'Schau dir das Foto an.', img: !!fr, t: Date.now() }); inp.value = ''; grow(); chatBusy = true; draw();
    let notes = [];
    if (fr) { try { await addSkinPhoto(today(), fr); notes.push({ text: 'Foto unter Befinden gespeichert', kind: 'befinden', ds: today() }); } catch (e) { } }
    const deep = DEEP_Q.test(text); busyTxt = deep ? 'Ich rechne deine Daten durch, das dauert etwa eine Minute …' : /such|im netz|internet|google|nachschauen|schau mal nach|öffnungszeit|aktuell/i.test(text) ? 'Ich schaue nach …' : 'Einen Moment …';
    const d = await aiCall('chat', { text: text || 'Schau dir das Foto an.', context: aiContext(), history, frames: fr ? [fr] : [], deep, table: deep ? analysisTable(90) : undefined });
    if (!d) { chatBusy = false; msgs.push({ role: 'assistant', text: 'Ich komme gerade nicht an die KI. Prüf die Verbindung und versuch es nochmal.', t: Date.now() }); chatSave(msgs); draw(); return; }
    const acts = (d.aktionen || []).slice().sort((a, b) => (a.typ === 'essen') - (b.typ === 'essen'));
    const am = { role: 'assistant', text: d.text || 'Erledigt.', notes, t: Date.now() }; msgs.push(am); chatBusy = acts.length > 0; draw();
    const nutActs = acts.filter(a => a.typ === 'essen' || a.typ === 'supplemente'), snap0 = nutActs.length ? weekSnap() : null;
    for (const a of acts) { const before = notes.length; await runAction(a, notes, text); const n = notes[notes.length - 1]; if (notes.length > before && n) { n.ds = validDs(a.datum); n.kind = { essen: 'essen', befinden: 'befinden', supplemente: 'befinden', schlaf: 'schlaf', todo: 'todo', todo_verschieben: 'todo', todo_aendern: 'todo', einkauf: 'list', rezept: 'rec', planen: 'cal', loeschen: a.bereich === 'essen' ? 'essen' : null, essen_verschieben: 'essen' }[a.typ]; if (a.typ === 'essen_verschieben' && a.nach) n.ds = validDs(a.nach); } draw(); }
    // Nach Essen oder Supplementen: Tabelle vorher/nachher, dann Einordnung und Vorschläge der KI
    if (snap0) {
      chatBusy = true; draw(); await new Promise(r => setTimeout(r, 700));
      const pf = profiles[me()] || {}, names = nutActs.flatMap(a => a.namen || []);
      const keys = (pf.supps || []).filter(x => x.i !== 'multi' && names.some(n => /^alle?$/i.test(n) || norm(x.label).includes(norm(n)) || norm(n).includes(norm(x.label)))).map(x => x.i);
      const rows = snapRows(snap0, weekSnap(), keys);
      if (rows.length) {
        const bm = { role: 'assistant', box: rows, text: '', t: Date.now() }; msgs.push(bm); draw();
        const tbl = rows.map(r => `${r.nm}: vorher ${nf(r.a)}, jetzt ${nf(r.b)} von ${nf(r.ref)} ${r.unit} (${r.p} %)`).join('; ');
        const sg = chatBuy();
        busyTxt = 'Einen Moment …'; const f = await aiCall('chat', { text: `[Auswertung] Wochenschnitt der letzten 7 Tage (nur eingetragene Tage, ${weekSnap().n} Tage): ${tbl}. ${weekFacts()} Anlass: „${text}“${sg.length ? ` Die App schlägt zum Einkaufen vor: ${sg.map(x => `${x.name} (${x.grund})`).join(', ')}.` : ''}`, context: aiContext(), history: [] });
        // Einkaufs-Vorschläge rechnet die App selbst (Alltags-Lebensmittel, Wochenlücken), nicht die KI (Jakob, Dez. 2026: KI schlug Unpassendes vor)
        bm.text = f && f.text ? f.text : ''; bm.sugg = chatBuy();
      }
    }
    chatBusy = false; chatSave(msgs.map(m => Object.assign({}, m, { notes: (m.notes || []).filter(n => !n.busy).map(n => ({ text: n.text, kind: n.kind, ds: n.ds, items: n.items, title: n.title, sum: n.sum })) }))); draw(); render();
  };
  send.addEventListener('click', go);
  inp.addEventListener('input', grow);
  inp.addEventListener('keydown', e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); go(); } });
  pic.addEventListener('click', async () => { const f = await pickImage(); if (!f) return; photo = await toJpeg64(f, 1024); picLbl.textContent = 'Foto angehängt'; picLbl.classList.remove('hidden'); });
  // Sprechen (Jakob, Dez. 2026, wie in der Claude-App): Text erscheint beim Sprechen im Feld. Unten dann X (verwerfen),
  // Sprachbalken, Stopp (Diktat beenden, Text bleibt, Mikrofon startet es wieder) und Senden (beendet und schickt ab).
  let dict = null, dbase = '';
  const bars = Array.from({ length: 28 }, () => h('i'));
  const wave = h('div', { class: 'chwave' }, ...bars);
  const lvs = bars.map(() => 0);
  const onLevel = v => { if (!box.isConnected) { const c = dict; dict = null; if (c && c.cancel) c.cancel(); return; } lvs.shift(); lvs.push(v); bars.forEach((b, i) => { b.style.height = Math.max(4, Math.min(34, Math.round(Math.sqrt(lvs[i]) * 40))) + 'px'; }); box.style.setProperty('--lv', v.toFixed(3)); };
  const x = h('button', { class: 'chx', type: 'button', 'aria-label': 'Diktat verwerfen' }, svgEl('<svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6 6 18"/></svg>'));
  const stopB = h('button', { class: 'chstop', type: 'button', 'aria-label': 'Diktat beenden' }, h('i'));
  const box = h('div', { class: 'chbox' });
  const setMode = m => { box.classList.toggle('dict', m !== 'idle'); box.classList.toggle('wait', m === 'wait'); if (m === 'idle') { lvs.fill(0); onLevel(0); } };
  const showDict = (t, busy) => { inp.value = [dbase, t].filter(Boolean).join(' '); grow(); inp.placeholder = busy && !t ? 'Schreibe auf …' : 'Ich höre zu …'; scroll(); };
  const stopDict = async () => {
    const c = dict; if (!c) return; dict = null; setMode('wait');
    if (c.stop) { const t = await c.stop(); showDict(t, false); }
    inp.placeholder = 'Nachricht'; setMode('idle');
  };
  mic.addEventListener('click', async () => {
    if (box.classList.contains('wait')) return;
    if (dict) return stopDict();
    dbase = inp.value.trim(); dict = {}; setMode('dict'); inp.placeholder = 'Ich höre zu …';
    try { const c = await dictStart({ onText: showDict, onLevel, onHide: () => stopDict() }); if (!dict) { c.cancel(); return; } dict = c; }
    catch (e) { dict = null; setMode('idle'); inp.placeholder = 'Nachricht'; toast('Kein Zugriff aufs Mikrofon'); }
  });
  stopB.addEventListener('click', stopDict);
  x.addEventListener('click', () => { const c = dict; dict = null; if (c && c.cancel) c.cancel(); inp.value = dbase; grow(); inp.placeholder = 'Nachricht'; setMode('idle'); });
  box.append(picLbl, inp, h('div', { class: 'chtools' }, pic, x, wave, h('span', { class: 'chsp' }), mic, stopB, send));
  openSheet('Assistent', [h('div', { class: 'chwrap' }, list), h('div', { class: 'chbar' }, box)]);
  $('#sheet').classList.add('fixh', 'chsheet');
  clr = h('button', { class: 'chclear' + (msgs.length ? '' : ' hidden'), onclick: () => { LS.del(CHAT_KEY()); openAssistant(); } }, 'Neuer Chat');
  const sh = $('#sheet').querySelector('.shead'); sh.prepend(chAva()); sh.appendChild(clr);
  draw();
  if (prefill) { inp.value = prefill; grow(); go(); }
}

/* ---------- Schwebende Blase ---------- */
function mountBubble() {
  if ($('#aib')) return;
  const b = h('button', { id: 'aib', 'aria-label': 'Assistent', onclick: () => openAssistant() },
    svgEl('<svg viewBox="0 0 100 100"><circle cx="62" cy="33" r="8" fill="currentColor"/><line x1="27" y1="54" x2="73" y2="54" stroke="currentColor" stroke-width="9" stroke-linecap="round"/><line x1="38" y1="69" x2="62" y2="69" stroke="currentColor" stroke-width="9" stroke-linecap="round"/></svg>'));
  document.body.appendChild(b);
  // Blase immer mittig zwischen Wellbeing und der Leiste unten, egal wie viele To-dos gerade dastehen (Jakob, 6. Dez. 2026)
  let q = 0; const place = () => { cancelAnimationFrame(q); q = requestAnimationFrame(placeAib); };
  new MutationObserver(place).observe(document.body, { childList: true, subtree: true });
  addEventListener('resize', place); addEventListener('scroll', place, { passive: true, capture: true }); place();
}
function placeAib() {
  const b = $('#aib'), w = document.querySelector('.startc .stile.well'), t = $('#tabs'); if (!b) return;
  if (!w || !t || document.body.dataset.tab !== 'start') { b.style.top = ''; b.style.bottom = ''; return; }
  const lo = w.getBoundingClientRect().bottom, hi = t.getBoundingClientRect().top, bh = b.offsetHeight || 58;
  if (hi - lo < bh + 12) { b.style.top = ''; b.style.bottom = ''; return; }
  b.style.bottom = 'auto'; b.style.top = Math.round((lo + hi) / 2 - bh / 2) + 'px';
}
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', mountBubble); else mountBubble();

/* ---------- Zuletzt gelöscht: zurückholen (Jakob, Dez. 2026) ----------
   Die Datenbank hebt jede gelöschte oder überschriebene Fassung 60 Tage auf (docs_history).
   history_list liefert sie für den eigenen Haushalt, history_restore schreibt eine Fassung zurück.
   Bei „Gegessen“ (diary) werden nur die fehlenden Einträge wieder hinzugefügt, damit Neues erhalten bleibt. */
const COLL_NAME = { todos: 'To-do', items: 'Einkaufsliste', recipes: 'Rezept', plan: 'Wochenplan', pantry: 'Vorrat', goals: 'Ziel', diary: 'Gegessen', sleep: 'Schlaf', training: 'Training', weight: 'Gewicht', journal: 'Befinden', vorlagen: 'Standard-Mahlzeit', foods: 'Meine Lebensmittel' };
function histLabel(r) {
  const d = r.data || {};
  if (r.coll === 'diary') return null;
  const t = d.text || d.name || d.title || (r.coll === 'sleep' ? `${d.date} ${d.bed}-${d.wake}` : r.coll === 'training' ? `${d.date} ${d.min} min` : r.coll === 'journal' ? `Befinden ${d.date || ''}` : '');
  return t ? String(t) : null;
}
// Gelöschte Sachen und aus „Gegessen“ entfernte Lebensmittel der letzten Tage
async function trashList(days = 30) {
  const { data, error } = await sb.rpc('history_list', { p_household: household.id, p_days: days });
  if (error) throw error;
  const rows = data || [], out = [], seen = new Set();
  const cur = new Map(); for (const [id, e] of Object.entries(diary)) cur.set(id, e);
  for (const r of rows) {
    if (r.coll === 'diary') {
      const now = (cur.get(r.id) || {}).foods || [], key = f => `${f.name}|${f.gr}`;
      const have = new Set(now.map(key));
      for (const f of (r.data && r.data.foods) || []) { const k = r.id + key(f); if (have.has(key(f)) || seen.has(k)) continue; seen.add(k);
        out.push({ kind: 'food', r, f, label: `${f.name}${f.gr ? ', ' + Math.round(f.gr) + ' g' : ''}`, where: `Gegessen ${shortDate(r.id.slice(r.id.indexOf('_') + 1))}`, at: r.saved_at }); }
      continue;
    }
    if (r.op !== 'DELETE') continue;
    const k = r.coll + '/' + r.id; if (seen.has(k)) continue; seen.add(k);
    const lab = histLabel(r); if (!lab) continue;
    if (r.coll === 'todos' && (todos.some(x => x.id === r.id))) continue;
    out.push({ kind: 'doc', r, label: lab, where: COLL_NAME[r.coll] || r.coll, at: r.saved_at });
  }
  return out;
}
async function restoreItem(x) {
  if (x.kind === 'food') {
    const id = x.r.id, ref = db.collection('diary').doc(id), cur = (await ref.get()).data() || { person: id.slice(0, id.indexOf('_')), date: id.slice(id.indexOf('_') + 1), text: '', foods: [], plans: {} };
    cur.foods = [x.f, ...(cur.foods || [])]; await ref.set(cur); diary[id] = cur;
  } else {
    const { error } = await sb.rpc('history_restore', { p_hid: x.r.hid }); if (error) throw error;
  }
}
async function restoreByText(text, ds) {
  const k = norm(text).split(' ').filter(w => w.length >= 3);
  const list = await trashList(60).catch(() => null); if (!list) return 'Zurückholen geht gerade nicht (keine Verbindung).';
  const sc = x => k.filter(w => norm(x.label + ' ' + x.where).includes(w.replace(/(n|en|e|s)$/, ''))).length + (ds && x.kind === 'food' && x.r.id.endsWith(ds) ? 0.5 : 0);
  const best = list.map(x => [x, sc(x)]).filter(([, s]) => s >= Math.max(1, k.length * 0.5)).sort((a, b) => b[1] - a[1] || (a[0].at < b[0].at ? 1 : -1))[0];
  if (!best) return null;
  await restoreItem(best[0]); render();
  return `Zurückgeholt: ${best[0].label} (${best[0].where})`;
}
// Einstellungen > Zuletzt gelöscht
function trashPage() {
  const box = h('div', { class: 'ln' }, lrow({}, h('span', { class: 'tx dim', text: 'Lädt …' })));
  trashList(30).then(list => {
    if (!list.length) return box.replaceChildren(lrow({}, h('span', { class: 'tx dim', text: 'In den letzten 30 Tagen wurde nichts gelöscht.' })));
    box.replaceChildren(...list.slice(0, 80).map(x => { const row = lrow({ class: 'lr col tap', onclick: async () => {
      try { await restoreItem(x); row.remove(); toast('Zurückgeholt: ' + x.label); render(); } catch (e) { toast('Hat nicht geklappt'); } } },
      h('div', { class: 'top' }, h('span', { class: 'tx', text: x.label }), h('span', { class: 'n', text: 'Zurückholen' })),
      h('div', { class: 'sub', text: `${x.where} / gelöscht ${shortDate(String(x.at).slice(0, 10))}` })); return row; }));
  }).catch(() => box.replaceChildren(lrow({}, h('span', { class: 'tx dim', text: 'Gerade nicht erreichbar.' }))));
  return [box, h('div', { class: 'sheetnote', text: 'Alles, was du löschst oder änderst, hebt die Datenbank 60 Tage lang auf. Antippen holt es zurück. Du kannst auch dem Assistenten sagen: „Hol das Fahrrad-To-do wieder rein.“' })];
}
function openTrash() { setSub = 'Zuletzt gelöscht'; openTop('set'); }
