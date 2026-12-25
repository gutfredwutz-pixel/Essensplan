'use strict';
/* Neue Bereiche: Start, Statistik, To-dos (mit Zielen und Wiederholung), Schlaf, News.
   Daten in den Sammlungen todos, goals, sleep (je Person über das Feld who). */

const today = () => ymd(new Date());
const mine = arr => arr.filter(x => x.who === me());
const hm = m => `${Math.floor(m / 60)} h ${pad(Math.round(m % 60))} min`;
const toMin = t => { if (!t) return null; const [a, b] = t.split(':').map(Number); return isNaN(a) ? null : a * 60 + (b || 0); };
const de = (n, d = 0) => Number(n).toLocaleString('de-DE', { maximumFractionDigits: d, minimumFractionDigits: 0 });

function secHead(title, meta) { return h('div', { class: 'sh' }, h('span', { class: 'st', text: title }), meta ? h('span', { text: meta }) : null); }
function lines(...rows) { return h('div', { class: 'ln' }, ...rows); }
function lrow(props, ...kids) { return h('div', Object.assign({ class: 'lr' }, props), ...kids); }
function greeting() { const hr = new Date().getHours(); return hr < 11 ? 'Guten Morgen' : hr < 18 ? 'Hallo' : 'Guten Abend'; }
function startTitle() { return me() ? `Hallo, ${me()}` : 'Hallo'; }

/* ---------- Schlaf ---------- */
function sleepOf(date) { return sleeps.find(x => x.who === me() && x.date === date); }
function sleepMinutes(s) { const b = toMin(s && s.bed), w = toMin(s && s.wake); return b == null || w == null ? null : (w - b + 1440) % 1440; }
function sleepBlock() {
  const s = sleepOf(today()), m = sleepMinutes(s);
  const head = secHead('Schlaf', m != null ? hm(m) : null);
  if (m == null) return [head, lines(lrow({ class: 'lr tap', onclick: () => openSleep() }, h('span', { class: 'add', text: 'Letzte Nacht eintragen' })))];
  // Zeitstrahl von 21 bis 10 Uhr
  const pos = t => { let v = toMin(t) - 21 * 60; if (v < 0) v += 1440; return Math.max(0, Math.min(100, v / (13 * 60) * 100)); };
  const l = pos(s.bed), r = pos(s.wake);
  return [head, h('div', { class: 'ln pad tap sleep', onclick: () => openSleep() },
    h('div', { class: 'tl' }, h('i', { style: `left:${l}%;right:${100 - r}%` })),
    h('div', { class: 'ax' }, h('span', { style: `left:${l}%`, text: s.bed }), h('span', { style: `left:${r}%`, text: s.wake })))];
}
function dayPicker(d, onChange) {
  const di = h('input', { class: 'inp', type: 'date', value: d, max: today(), onchange: e => onChange(e.target.value || today()) });
  return di;
}
// Linien-Symbole der Bereiche; jede Kategorie hat überall dieselbe Farbe (CSS --c-schlaf, --c-train, --c-gew, --c-well, --pk = Essen)
const DI = {
  schlaf: '<path d="M20 14.2A8.2 8.2 0 1 1 9.8 4a6.6 6.6 0 0 0 10.2 10.2z"/>',
  sonne: '<circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6 7 7M17 17l1.4 1.4M5.6 18.4 7 17M17 7l1.4-1.4"/>',
  train: '<path d="M4 9.5v5M7 7v10M17 7v10M20 9.5v5M7 12h10"/>',
  gew: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.2 11a4.4 4.4 0 0 1 7.6 0M12 11l1.6-2"/>',
  well: '<path d="M12 19.5S4.5 15 4.5 9.6A4.1 4.1 0 0 1 12 7.3a4.1 4.1 0 0 1 7.5 2.3c0 5.4-7.5 9.9-7.5 9.9z"/>',
  essen: '<path d="M7 3v7a2 2 0 0 0 2 2v9M11 3v7a2 2 0 0 1-2 2M9 3v5M16.5 21v-7H14V8c0-3 1.2-5 2.5-5z"/>',
};
const dic = (k, cls) => svgEl(`<svg class="dic ${cls || ''}" viewBox="0 0 24 24">${DI[k]}</svg>`);
const pad2 = n => String(n).padStart(2, '0');
// Uhrzeit wählen (Jakob, 24. Dez. 2026: eigenes Drehrad blieb hängen): ein großer Knopf, darüber unsichtbar das Uhrzeit-Feld
// des Geräts. Antippen öffnet das gewohnte Rad vom iPhone. Nur noch dieser eine Weg, überall in der App.
function timeInput(val, onPick) {
  const i = h('input', { type: 'time', class: 'tmin', value: val || '', 'aria-label': 'Uhrzeit' });
  i.addEventListener('click', () => { try { i.showPicker(); } catch (e) { } });
  i.addEventListener('input', () => { if (i.value) onPick(i.value.slice(0, 5)); });
  return i;
}
function timeBtn(icon, label, val, onPick) {
  const b = h('b', { text: val });
  return h('label', { class: 'tmb' }, h('span', { class: 'tml' }, dic(icon), label), b, timeInput(val, v => { b.textContent = v; onPick(v); }));
}
// Tag wählen (Jakob, 25. Dez. 2026: bei Pfeilen merkte man den Wechsel nicht): die letzten Tage nebeneinander, der gewählte gefüllt,
// Punkt = an dem Tag ist etwas eingetragen. Beim Wechsel gleitet der Inhalt darunter kurz in die Richtung. Überall dasselbe Element.
let stripDir = 0;
function dayStrip(ds, pick, has, label) {
  const t = today(), end = ds > t ? ds : t; let first = ymd(addDays(parseYmd(t), -20)); if (ds < first) first = ymd(addDays(parseYmd(ds), -3));
  const L = []; for (let d = first; d <= end; d = ymd(addDays(parseYmd(d), 1))) L.push(d);
  const row = h('div', { class: 'dstrip' }, ...L.map(d => h('button', { type: 'button', class: (d === ds ? 'on' : '') + (d === t ? ' now' : ''), 'aria-label': longDate(d), onclick: () => { if (d === ds) return; haptic(); stripDir = d > ds ? 1 : -1; pick(d); } },
    h('span', { text: WD[(parseYmd(d).getDay() + 6) % 7] }), h('b', { text: String(parseYmd(d).getDate()) }), h('i', { class: has && has(d) ? 'y' : '' }))));
  const lab = h('div', { class: 'dslab', text: label || (ds === t ? 'Heute' : ds === ymd(addDays(parseYmd(t), -1)) ? 'Gestern' : longDate(ds)) });
  const box = h('div', { class: 'dsw dnswipe' }, row, lab), dir = stripDir; stripDir = 0;
  const place = () => { const o = row.querySelector('.on'); if (o) row.scrollLeft = o.offsetLeft - row.clientWidth / 2 + o.offsetWidth / 2; };
  queueMicrotask(place); requestAnimationFrame(() => { place(); if (!dir) return; let n = lab; while (n) { n.classList.add(dir > 0 ? 'dsr' : 'dsl'); n = n === lab ? box.nextElementSibling : n.nextElementSibling; } });
  return box;
}
// Schlaf eintragen: Nacht mit Pfeilen, Dauer groß, zwei Knöpfe für die Uhrzeiten, Speichern. Standard 22:00 bis 07:00.
function openSleep(d0) {
  let d = d0 || today();
  const nightTxt = n => n === today() ? 'Letzte Nacht' : `${WDL[(parseYmd(n).getDay() + 6) % 7]} auf ${WDL[parseYmd(n).getDay()]}`;
  const draw = () => {
    const s = sleepOf(d) || {}; let bed = s.bed || '22:00', wake = s.wake || '07:00', touched = false;
    const save = () => { const doc = { who: me(), date: d, bed, wake }, id = `${slug(me())}_${d}`; sleeps = [...sleeps.filter(x => !(x.who === me() && x.date === d)), { id, ...doc }]; return db.collection('sleep').doc(id).set(doc); };
    const dur = h('div', { class: 'sldur' });
    const show = () => { const m = sleepMinutes({ bed, wake }); dur.replaceChildren(h('b', { text: String(Math.floor(m / 60)) }), h('span', { text: 'Std.' }), h('b', { text: pad(m % 60) }), h('span', { text: 'Min.' })); };
    const set = f => v => { f(v); touched = true; show(); };
    show();
    openSheet('Schlaf', [h('div', { class: 'nw slp dom-schlaf' }, dayStrip(d, n => { if (touched) save(); d = n; draw(); }, n => !!sleepOf(n), nightTxt(d)), dur,
      h('div', { class: 'tmbs' }, timeBtn('schlaf', 'Eingeschlafen', bed, set(v => { bed = v; })), timeBtn('sonne', 'Aufgewacht', wake, set(v => { wake = v; }))),
      h('button', { class: 'btn p done', onclick: () => { save(); closeSheet(); render(); toast('Schlaf gespeichert'); } }, 'Speichern'))]);
    // Wegwischen verwirft nichts: Geändertes wird auch dann gespeichert
    const xb = $('#sheet .xclose'); if (xb) xb.addEventListener('click', () => { if (touched) { save(); render(); } });
  };
  draw();
}
// Bereiche für To-dos (Jakob, Dez. 2026): Privat grün, Uni orange, Arbeit lila
const TCATS = [['privat', 'Privat', '#30D158'], ['uni', 'Uni', '#FF9F0A'], ['arbeit', 'Arbeit', '#BF5AF2']];
const catColor = c => (TCATS.find(x => x[0] === c) || [])[2] || '';
// Erinnerung in Minuten vorher (1 Tag = 1440), Standard aus
const todoRem = x => x.remind === undefined || x.remind === '' || x.remind === null || x.remind === 'off' || isNaN(+x.remind) ? -1 : +x.remind;
const remLabel = n => n < 0 ? 'Aus' : n === 0 ? 'Zur Uhrzeit' : n % 1440 === 0 ? (n === 1440 ? '1 Tag vorher' : `${n / 1440} Tage vorher`) : n % 60 === 0 ? `${n / 60} Std. vorher` : `${n} Min. vorher`;
// Erinnern als sechs Knöpfe statt Drehrad
const REM_OPTS = [[-1, 'Aus'], [15, '15 Min.'], [30, '30 Min.'], [60, '1 Std.'], [180, '3 Std.'], [1440, '1 Tag']];

/* ---------- To-dos ---------- */
const REPEAT = [['', 'Nie'], ['daily', 'Täglich'], ['workdays', 'Werktags'], ['weekly', 'Wöchentlich'], ['monthly', 'Monatlich']];
const repLabel = r => (REPEAT.find(x => x[0] === r) || ['', ''])[1];
function dueOn(x, ds) { // gilt dieses wiederkehrende To-do an diesem Tag?
  const start = x.date || ds; if (!x.repeat || ds < start) return false;
  const d = parseYmd(ds), s = parseYmd(start);
  if (x.repeat === 'daily') return true;
  if (x.repeat === 'workdays') return d.getDay() > 0 && d.getDay() < 6;
  if (x.repeat === 'weekly') return d.getDay() === s.getDay();
  if (x.repeat === 'monthly') return d.getDate() === s.getDate();
  return false;
}
const isDone = (x, ds) => x.repeat ? !!(x.doneDays || {})[ds] : !!x.done;
// Eigene Reihenfolge (Jakob, Dez. 2026): Sortiertes zuerst nach `ord`, Neues ohne `ord` danach wie bisher (Uhrzeit, Anlegen)
const ordCmp = (a, b) => (a.ord != null || b.ord != null) ? (a.ord != null ? a.ord : 1e9) - (b.ord != null ? b.ord : 1e9) : 0;
const tmCmp = (a, b) => ((a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0) || (a.created || 0) - (b.created || 0);
function todayTodos() {
  const t = today();
  return mine(todos).filter(x => x.repeat ? dueOn(x, t) : (x.date || t) <= t && (!x.done || x.doneOn === t))
    .sort((a, b) => (isDone(a, t) - isDone(b, t)) || ordCmp(a, b) || tmCmp(a, b));
}
function laterTodos() { const t = today(); return mine(todos).filter(x => !x.repeat && !x.done && x.date > t).sort((a, b) => a.date < b.date ? -1 : 1); }
function repeatTodos() { return mine(todos).filter(x => x.repeat).sort((a, b) => ordCmp(a, b) || tmCmp(a, b)); }
function toggleTodo(x) {
  const t = today();
  if (x.repeat) { const dd = Object.assign({}, x.doneDays); if (dd[t]) delete dd[t]; else dd[t] = true; db.collection('todos').doc(x.id).update({ doneDays: dd }); }
  else db.collection('todos').doc(x.id).update({ done: !x.done, doneOn: x.done ? '' : t });
}
function todoRow(x, mode) {
  const t = today(), done = mode === 'rep' ? false : isDone(x, t);
  let meta = '';
  if (mode === 'later' && x.date) { const d = parseYmd(x.date); meta = x.date === ymd(addDays(new Date(), 1)) ? 'Morgen' : `${WD[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MON[d.getMonth()].slice(0, 3)}`; }
  if (mode === 'rep') meta = repLabel(x.repeat);
  meta = [meta, x.time || ''].filter(Boolean).join(', ');
  const row = lrow({ class: 'lr tdcard' + (done ? ' done' : ''), 'data-tid': x.id },
    mode === 'rep' ? h('span', { class: 'rp' }, svgEl('<svg viewBox="0 0 24 24"><path d="M4 12a8 8 0 0 1 13.7-5.6L20 8.7M20 4v4.7h-4.7M20 12a8 8 0 0 1-13.7 5.6L4 15.3M4 20v-4.7h4.7"/></svg>'))
      : h('button', { class: 'ckb' + (done ? ' x' : ''), style: catColor(x.cat) ? `--cc:${catColor(x.cat)}` : null, 'aria-label': 'Erledigt', onclick: () => toggleTodo(x) }),
    h('span', { class: 'tx tap', text: x.text, onclick: () => openTodo(x) }),
    meta ? h('span', { class: 'n', text: meta }) : null);
  if (x.cat && catColor(x.cat)) row.style.setProperty('--cc', catColor(x.cat));
  return mode === 'later' ? onLong(row, () => todoMenu(x)) : dragRow(row, () => todoMenu(x));
}
/* Gedrückt halten und ziehen = Reihenfolge ändern, gedrückt halten und loslassen = Menü (Jakob, Dez. 2026).
   Nur innerhalb derselben Liste; die neue Reihenfolge landet als `ord` (1, 2, 3 …) an allen To-dos der Liste. */
function dragRow(row, onMenu, onOrder) {
  let t = 0, x0 = 0, y0 = 0, held = false, moved = false, rows = [], from = 0, to = 0, hgt = 0;
  const sibs = () => [...row.parentElement.children].filter(c => c.dataset.tid && c.classList.contains('done') === row.classList.contains('done'));
  const start = () => {
    held = true; moved = false; haptic();
    rows = sibs(); from = to = rows.indexOf(row); hgt = row.getBoundingClientRect().height + (parseFloat(getComputedStyle(row).marginBottom) || 0);
    row.classList.add('lift'); rows.forEach(r => { if (r !== row) r.classList.add('shift'); });
  };
  const move = y => {
    const dy = y - y0; row.style.transform = `translateY(${dy}px) scale(1.02)`;
    to = Math.max(0, Math.min(rows.length - 1, from + Math.round(dy / hgt)));
    rows.forEach((r, i) => { if (r === row) return; const s = from < to && i > from && i <= to ? -hgt : from > to && i < from && i >= to ? hgt : 0; r.style.transform = s ? `translateY(${s}px)` : ''; });
  };
  const finish = () => {
    rows.forEach(r => { r.style.transform = ''; r.classList.remove('shift', 'lift'); });
    if (!moved) { onMenu(); return; }
    if (to === from) return;
    const order = rows.slice(); order.splice(to, 0, order.splice(from, 1)[0]);
    const par = row.parentElement, after = rows[rows.length - 1].nextSibling;
    order.forEach(r => par.insertBefore(r, after));
    if (onOrder) return onOrder(order.map(r => r.dataset.tid));
    order.forEach((r, i) => { const x = todos.find(q => q.id === r.dataset.tid); if (x && x.ord !== i + 1) db.collection('todos').doc(x.id).update({ ord: i + 1 }); });
  };
  row.addEventListener('touchstart', e => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; held = false; clearTimeout(t); t = setTimeout(start, 400); }, { passive: true });
  row.addEventListener('touchmove', e => {
    const p = e.touches[0];
    if (held) { e.preventDefault(); if (moved || Math.abs(p.clientY - y0) > 6) { moved = true; move(p.clientY); } }
    else if (Math.abs(p.clientX - x0) > 8 || Math.abs(p.clientY - y0) > 8) clearTimeout(t);
  }, { passive: false });
  row.addEventListener('touchend', e => { clearTimeout(t); if (held) { e.preventDefault(); finish(); setTimeout(() => { held = false; }, 50); } }, { passive: false });
  row.addEventListener('touchcancel', () => { clearTimeout(t); if (held) { moved = false; rows.forEach(r => { r.style.transform = ''; r.classList.remove('shift', 'lift'); }); held = false; } });
  row.addEventListener('contextmenu', e => { e.preventDefault(); if (!held) onMenu(); });
  row.addEventListener('click', e => { if (held) { e.stopPropagation(); e.preventDefault(); } }, true);
  return row;
}
// Lang drücken auf ein To-do: verschieben, erledigen, löschen (Jakob, Dez. 2026)
const moveTodo = (x, ds) => db.collection('todos').doc(x.id).update({ date: ds, done: false, doneOn: '', ord: null });
function todoMenu(x) {
  const t = today(), tm = ymd(addDays(new Date(), 1)), ue = ymd(addDays(new Date(), 2));
  const done = isDone(x, t), del = () => db.collection('todos').doc(x.id).delete();
  if (x.repeat) return actionSheet(x.text, [[done ? 'Nicht erledigt' : 'Erledigt', () => toggleTodo(x)], ['Bearbeiten', () => openTodo(x)], ['Bereich', () => catMenu(x)], ['Löschen', del, 'red']]);
  actionSheet(x.text, [
    (x.date || t) <= t ? ['Auf morgen', () => { moveTodo(x, tm); toast('Auf morgen verschoben'); }] : ['Auf heute', () => moveTodo(x, t)],
    ['Auf übermorgen', () => { moveTodo(x, ue); toast('Auf ' + WDL[parseYmd(ue).getDay()] + ' verschoben'); }],
    ['Anderer Tag', () => openTodo(x)],
    ['Bereich', () => catMenu(x)],
    [done ? 'Nicht erledigt' : 'Erledigt', () => toggleTodo(x)],
    ['Löschen', del, 'red']]);
}
function catMenu(x) {
  actionSheet('Bereich', [...TCATS.map(([k, l]) => [(x.cat === k ? '✓ ' : '') + l, () => { db.collection('todos').doc(x.id).update({ cat: k }); LS.set('ep_tcat', k); }]), ['Kein Bereich', () => db.collection('todos').doc(x.id).update({ cat: '' })]]);
}
// „+ Neu“: ganze Zeile antippbar, öffnet das Fenster zum Anlegen
function addRow(ph, onAdd, kind) {
  return lrow({ class: 'lr tap addr', onclick: () => openNew(kind) }, plusDot(), h('span', { class: 'tx', text: ph }));
}
// Ein Fenster für neue und bestehende To-dos (Jakob, Dez. 2026: vorher zwei verschiedene, zu viele Knöpfe).
// Oben der Text, darunter Wann als drei Knöpfe; Uhrzeit, Erinnern und Wiederholen als Zeilen mit Wert rechts,
// die Auswahl klappt erst beim Antippen auf. Speichert sich beim Tippen.
function openNew(kind0, date0) { todoSheet(null, { kind: kind0, date: date0 }); }
function openTodo(x) { todoSheet(x); }
function todoSheet(x0, o = {}) {
  const isNew = !x0, docId = x0 ? x0.id : 'n' + Date.now().toString(36);
  let kind = o.kind === 'goal' ? 'goal' : 'todo', open = null, saved = !isNew;
  const x = x0 || { who: me(), text: '', date: o.date || today(), time: '', repeat: '', cat: (typeof todoCat !== 'undefined' && todoCat) || LS.get('ep_tcat') || '', remind: 'off', done: false, doneOn: '', doneDays: {}, created: Date.now() };
  // Mehrzeilig, damit lange To-dos ganz zu lesen sind; Enter übernimmt trotzdem
  const ti = h('textarea', { class: 'nwin nwta', rows: '1', placeholder: 'Was steht an?', enterkeyhint: 'done', autocomplete: 'off' }); ti.value = x.text || '';
  const fitT = () => { ti.style.height = 'auto'; ti.style.height = ti.scrollHeight + 'px'; }; ti.addEventListener('input', fitT); requestAnimationFrame(fitT);
  const saveNew = () => {
    const v = cap(ti.value.trim());
    if (!v) { if (saved) { db.collection('todos').doc(docId).delete(); db.collection('goals').doc(docId).delete(); saved = false; } return; }
    if (kind === 'goal') { if (saved) db.collection('todos').doc(docId).delete(); db.collection('goals').doc(docId).set({ who: me(), title: v, days: {}, created: x.created }); }
    else { if (saved) db.collection('goals').doc(docId).delete(); db.collection('todos').doc(docId).set(Object.assign({}, x, { text: v })); }
    saved = true;
  };
  const up = part => { Object.assign(x, part); if (isNew) saveNew(); else db.collection('todos').doc(docId).update(part); };
  let tmr = 0;
  ti.addEventListener('input', () => { clearTimeout(tmr); tmr = setTimeout(() => { if (isNew) saveNew(); else if (ti.value.trim()) up({ text: cap(ti.value.trim()) }); }, 400); });
  ti.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); clearTimeout(tmr); if (isNew) saveNew(); else if (ti.value.trim()) up({ text: cap(ti.value.trim()) }); ti.blur(); if (isNew) closeSheet(); } });
  const opts = (list, cur, fn) => h('div', { class: 'nwopts' }, ...list.map(([k, l]) => h('button', { class: k === cur ? 'on' : '', onclick: () => fn(k) }, l)));
  const body = h('div', { class: 'nwbody' });
  const tm = () => ymd(addDays(new Date(), 1));
  // Zeile mit Wert rechts; Antippen klappt die Auswahl darunter auf
  const fold = (key, label, val, el) => h('div', { class: 'nwsec nwfold' + (open === key ? ' on' : '') },
    h('button', { class: 'nwrow nwline', type: 'button', onclick: () => { open = open === key ? null : key; draw(); } }, h('span', { class: 'nwlbl', text: label }), h('span', { class: 'nwval', text: val })),
    open === key ? el : null);
  const draw = () => {
    const d = x.date || today(), when = d === today() ? 'heute' : d === tm() ? 'morgen' : 'datum';
    const di = h('input', { type: 'date', class: 'nwhide', value: d, onchange: e => { if (e.target.value) { up({ date: e.target.value, done: false, doneOn: '', ord: null }); draw(); } } });
    const rem = todoRem(x), remL = REM_OPTS.some(r => r[0] === rem) ? REM_OPTS : [...REM_OPTS, [rem, remLabel(rem).replace(' vorher', '')]];
    // Uhrzeit: ganze Zeile antippen öffnet das Rad vom iPhone; ✕ nimmt sie wieder weg
    const tv = h('span', { class: 'nwval plain', text: x.time || 'Keine' });
    const timeFold = h('div', { class: 'nwsec nwrow tmrow' }, h('label', { class: 'tmlab' }, h('span', { class: 'nwlbl', text: 'Uhrzeit' }), tv, timeInput(x.time, v => { const had = x.time; up({ time: v }); tv.textContent = v; if (!had) tmx.classList.remove('hidden'); })));
    const tmx = h('button', { class: 'tmx' + (x.time ? '' : ' hidden'), type: 'button', 'aria-label': 'Keine Uhrzeit', onclick: () => { up({ time: '' }); draw(); } }, ic('xmark')); timeFold.append(tmx);
    const remFold = fold('rem', 'Erinnern', remLabel(rem), h('div', {}, opts(remL.map(([v, l]) => [v, l]), rem, v => { up({ remind: v < 0 ? 'off' : v }); draw(); }), rem >= 0 && !x.time ? h('div', { class: 'nwnote', text: 'Ohne Uhrzeit gilt 9 Uhr.' }) : null));
    body.replaceChildren(...[
      isNew ? opts([['todo', 'To-do'], ['goal', 'Ziel']], kind, k => { kind = k; draw(); saveNew(); }) : null,
      kind === 'goal' ? h('div', { class: 'nwnote', text: 'Ziele hakst du jeden Tag ab, die Punkte zeigen deine Woche.' }) : null,
      kind === 'todo' ? h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: x.repeat ? 'Ab' : 'Wann' }),
        h('div', { class: 'nwopts' }, ...[['heute', 'Heute', today()], ['morgen', 'Morgen', tm()]].map(([k, l, ds]) => h('button', { class: when === k ? 'on' : '', onclick: () => { up({ date: ds, done: false, doneOn: '', ord: null }); draw(); } }, l)),
          h('label', { class: 'nwdate' + (when === 'datum' ? ' on' : '') }, when === 'datum' ? shortDate(d) : 'Datum', di))) : null,
      kind === 'todo' ? h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Bereich' }),
        h('div', { class: 'nwopts tcats' }, ...TCATS.map(([k, l, c]) => h('button', { class: x.cat === k ? 'on' : '', style: `--cc:${c}`, onclick: () => { up({ cat: x.cat === k ? '' : k }); LS.set('ep_tcat', x.cat || ''); draw(); } }, l)))) : null,
      kind === 'todo' ? timeFold : null,
      kind === 'todo' ? remFold : null,
      kind === 'todo' ? fold('rep', 'Wiederholen', repLabel(x.repeat || ''), opts(REPEAT, x.repeat || '', k => { open = null; up({ repeat: k }); draw(); })) : null,
      !isNew ? h('button', { class: 'nwdel', onclick: () => { db.collection('todos').doc(docId).delete(); closeSheet(); } }, 'Löschen') : null].filter(Boolean));
  };
  draw();
  openSheet(isNew ? 'Neu' : 'To-do', [h('div', { class: 'nw nwt' }, ti, body)]);
  if (isNew) setTimeout(() => ti.focus(), 250);
}
function addTodo(text, date) { db.collection('todos').doc().set({ who: me(), text, date: date || today(), time: '', repeat: '', done: false, doneOn: '', doneDays: {}, created: Date.now() }); }

/* ---------- Ziele ---------- */
function weekDays() { const m = monday(new Date()); return [...Array(7)].map((_, i) => ymd(addDays(m, i))); }
function toggleGoal(g) { const t = today(), days = Object.assign({}, g.days); if (days[t]) delete days[t]; else days[t] = true; db.collection('goals').doc(g.id).update({ days }); }
function goalRow(g) {
  const on = !!(g.days || {})[today()];
  return lrow({ class: 'lr goal tdcard' },
    h('button', { class: 'ckb' + (on ? ' x' : ''), 'aria-label': 'Heute geschafft', onclick: () => toggleGoal(g) }),
    h('span', { class: 'tx tap', text: g.title, onclick: () => openGoal(g) }),
    h('span', { class: 'wk' }, ...weekDays().map(d => h('i', { class: (g.days || {})[d] ? 'y' : '' }))));
}
function openGoal(g) {
  const ti = h('input', { class: 'nwin', value: g.title, onchange: e => e.target.value.trim() && db.collection('goals').doc(g.id).update({ title: cap(e.target.value.trim()) }) });
  openSheet('Ziel', [h('div', { class: 'nw' }, ti, h('div', { class: 'nwbody' }, h('div', { class: 'nwnote', text: 'Ziele hakst du jeden Tag ab, die Punkte zeigen deine Woche.' }),
    h('button', { class: 'nwdel', onclick: () => { db.collection('goals').doc(g.id).delete(); closeSheet(); } }, 'Löschen')))]);
}


/* ---------- Vorschlag: was heute noch passt ---------- */
function mealTip() {
  const name = me(), pf = profiles[name]; if (!pf) return [];
  const t = today(), d = dayIntake(name, t); if (!d.logged) return [];
  const refs = allRefs(needsOf(pf)), kcal = Math.round(refs[0][0] - d.tot[0]), prot = Math.round(refs[1][0] - d.tot[1]);
  if (kcal < 150) return [secHead('Vorschlag'), h('div', { class: 'ln pad tip' }, h('div', { class: 'tipt', text: 'Kalorien sind für heute gedeckt.' }))];
  // welcher Nährstoff fehlt heute am meisten (ohne Makros und ohne „nicht zu viel“)
  let worst = null; for (const [, keys] of NUT_GROUPS) for (const i of keys) { if (MACRO.has(i) || LIMIT_KEYS.has(i) || NO_FOOD_TIP.has(i) || i === 1 || !refs[i]) continue; const p = d.tot[i] / refs[i][0]; if (!worst || p < worst.p) worst = { i, p, nm: refs[i][1] }; }
  const foods = [...new Set([...(prot > 15 ? suggestFoods(1).slice(0, 2) : []), ...(worst ? suggestFoods(worst.i).slice(0, 3) : [])])].slice(0, 4);
  return [secHead('Vorschlag'), h('div', { class: 'ln pad tip' },
    h('div', { class: 'tipt' }, `Heute noch offen: ${de(kcal)} kcal` + (prot > 5 ? ` und ${de(prot)} g Eiweiß` : '')),
    worst ? h('div', { class: 'tips', text: `Am wenigsten bisher: ${worst.nm}` }) : null,
    foods.length ? h('div', { class: 'foods', text: 'Passt gut: ' + foods.join(', ') }) : null)];
}


/* ---------- Eintragen: Schlaf, Training, Gegessen ---------- */
// Jakob, Dez. 2026: Muskelgruppen statt nur „Kraft“; alte Einträge (kraft/ausdauer) behalten ihren Namen
const TRAIN = [['brust', 'Brust'], ['ruecken', 'Rücken'], ['arme', 'Arme'], ['beine', 'Beine'], ['cardio', 'Cardio'], ['sonst', 'Sonstiges']];
const TRAIN_ALL = [...TRAIN, ['kraft', 'Kraft'], ['ausdauer', 'Ausdauer']];
const trainLbl = k => (TRAIN_ALL.find(x => x[0] === k) || ['', ''])[1];
const isStrength = k => !['cardio', 'ausdauer', 'sonst'].includes(k);
function trainOf(date) { return trainings.filter(x => x.who === me() && x.date === date); }
function trainMin(date) { return trainOf(date).reduce((a, x) => a + (x.min || 0), 0); }
// Vier Knöpfe, zwei mal zwei (Jakob, Dez. 2026: Rechtecke mit leicht runden Ecken, keine Pillen)
function inputBlock() {
  const t = today(), tr = trainOf(t), e = diary[me() + '_' + t], n = e ? (e.foods || []).length : 0;
  const trTxt = tr.length ? `${tr.reduce((a, x) => a + (x.min || 0), 0)} min` : '';
  const btn = (label, val, fn) => h('button', { class: 'qb', onclick: fn }, h('span', { class: 'qbl', text: label }), h('span', { class: 'qbv', text: val || 'Eintragen' }));
  return [h('div', { class: 'qbs' },
    btn('Gegessen', n ? (n === 1 ? '1 Eintrag' : `${n} Einträge`) : '', () => openDiary(me(), t, render)),
    btn('Training', trTxt, () => openTraining()),
    btn('Befinden', befindenTxt(journalOf(t)), () => openBefinden(t)),
    btn('Gewicht', weightTxt(), () => openWeight()))];
}
// Start: Kalorien und Makros von heute auf einen Blick, Antippen öffnet alle Nährwerte des Tages
function kcalBlock() {
  const name = me(), pf = profiles[name]; if (!pf) return [];
  const t = today(), d = dayIntake(name, t), refs = allRefs(needsOf(pf));
  const k = d.tot[0], kr = refs[0][0], pct = k / kr * 100;
  const row = (i, st) => { const r = refs[i]; if (!r) return null; const v = d.tot[i], p = v / r[0] * 100; return lrow({ class: 'lr nr' }, h('span', { class: 'tx', text: r[1] }), h('span', { class: 'n', text: `${nf(v)} / ${nf(r[0])} ${r[2]}` }), h('span', { class: 'mb ' + (st || lvl(p)) }, h('i', { style: `width:${Math.min(100, p)}%` }))); };
  const left = Math.round(kr - k);
  return [secHead('Kalorien', left > 0 ? `noch ${de(left)} kcal` : 'gedeckt'),
    h('div', { class: 'ln tap kcalstart', onclick: () => openDayNut(0) },
      h('div', { class: 'pad kcal' }, h('div', { class: 'big' }, h('b', { text: `${de(k)} kcal` }), h('span', { text: `von ${de(kr)}` })), h('span', { class: 'mb wide ' + (pct > 110 ? 'y' : 'w') }, h('i', { style: `width:${Math.min(100, pct)}%` }))),
      row(1, (d.tot[1] / refs[1][0] * 100) >= 90 ? 'g' : (d.tot[1] / refs[1][0] * 100) >= 70 ? 'y' : 'r'), row(2, 'n'), row(3, 'n'),
      lrow({ class: 'lr' }, h('span', { class: 'tx', text: 'Alle Nährwerte von heute' }), h('span', { class: 'chev', text: '›' })))];
}
// Symbole der Trainingsarten (eigene Linien-Zeichnungen, 24er Raster)
const TR_TORSO = '<path d="M9 3.5c0 1.6-1.6 2.3-4.3 3-.9.3-1.4 1.1-1.2 2l1.1 4 2-.5.8 8.5h9.2l.8-8.5 2 .5 1.1-4c.2-.9-.3-1.7-1.2-2-2.7-.7-4.3-1.4-4.3-3"/>';
const TR_ICON = {
  brust: TR_TORSO + '<path d="M7.6 9c1.4 2.6 3.2 2.9 4.4 1.6 1.2 1.3 3 1 4.4-1.6"/>',
  ruecken: TR_TORSO + '<path d="M12 6v14"/><path d="M8.2 8.5c.4 1.8 1.4 2.9 2.4 3.3M15.8 8.5c-.4 1.8-1.4 2.9-2.4 3.3"/>',
  arme: '<path d="M4 20v-5.5C4 11.5 5.6 9.4 8 8.8l2.2-4.3c.4-.8 1.2-1.1 2-.9l1.6.5c.8.3 1.1 1.1.7 1.9l-1.8 3.4c3.3-.8 6.6.8 7.6 3.8.9 2.7-.9 5.6-3.8 5.6H9.5L8 20z"/><path d="M10.5 12.5c1.6.6 2.8 2 3.2 3.6"/>',
  beine: '<path d="M7 3.5h10l-.6 8.5.9 8.5h-3.6L12 12.6l-1.7 7.9H6.7l.9-8.5z"/>',
  cardio: '<path d="M12 20s-7.5-4.6-8.6-9.6C2.7 7.1 4.8 4.5 7.6 4.5c1.9 0 3.4 1 4.4 2.6 1-1.6 2.5-2.6 4.4-2.6 2.8 0 4.9 2.6 4.2 5.9C19.5 15.4 12 20 12 20z"/><path d="M3.5 12h4l1.5-3 2.5 6 1.8-3.5h7.2"/>',
  sonst: '<path d="M2.5 12h19"/><rect x="5" y="7" width="3" height="10" rx="1"/><rect x="16" y="7" width="3" height="10" rx="1"/><path d="M3 9.5v5M21 9.5v5"/>'
};
TR_ICON.kraft = TR_ICON.sonst; TR_ICON.ausdauer = TR_ICON.cardio;
function trIcon(k) { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'tric'); s.innerHTML = TR_ICON[k] || TR_ICON.sonst; return s; }
const durTxt = m => `${m} min`;
// Training eintragen (Jakob, Dez. 2026): Art als Kacheln mit Symbol, Dauer per Drehrad (60 min vorausgewählt), ein Knopf „Eintragen“
function openTraining(d0) {
  let d = d0 || today(), kind = LS.get('ep_trkind'), min = 60; if (!TRAIN.some(x => x[0] === kind)) kind = 'brust';
  const body = h('div', { class: 'nwbody' });
  const add = () => { const m = min; db.collection('training').doc(`${slug(me())}_${d}_${Date.now()}`).set({ who: me(), date: d, kind, min: m }); trainings.push({ id: 'tmp' + Date.now(), who: me(), date: d, kind, min: m }); render(); setTimeout(draw, 50); };
  // Dauer: Minus und Plus in 5er-Schritten, darunter die üblichen Zeiten (kein Drehrad mehr)
  const stepBox = () => { const b = h('b', { text: String(min) }), chips = h('div', { class: 'nwopts stchips' });
    const set = v => { min = Math.max(5, Math.min(300, v)); b.textContent = String(min); [...chips.children].forEach(c => c.classList.toggle('on', +c.dataset.m === min)); };
    chips.append(...[30, 45, 60, 90].map(m => h('button', { 'data-m': m, class: m === min ? 'on' : '', onclick: () => set(m) }, String(m))));
    return h('div', { class: 'stepw' }, h('div', { class: 'stepr' }, h('button', { class: 'stepb', 'aria-label': '5 Minuten weniger', onclick: () => set(min - 5) }, '−'), h('div', { class: 'stepv' }, b, h('span', { text: 'Min.' })), h('button', { class: 'stepb', 'aria-label': '5 Minuten mehr', onclick: () => set(min + 5) }, '+')), chips); };
  const draw = () => {
    const list = trainOf(d), y = ymd(addDays(new Date(), -1));
    const sc = $('#sheet') ? $('#sheet').scrollTop : 0;
    body.replaceChildren(
      h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Wann' }),
        h('div', { class: 'nwopts' }, ...[[today(), 'Heute'], [y, 'Gestern']].map(([k, l]) => h('button', { class: k === d ? 'on' : '', onclick: () => { d = k; draw(); } }, l)))),
      h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Art' }),
        h('div', { class: 'trkinds' }, ...TRAIN.map(([k, l]) => h('button', { class: 'sqb' + (k === kind ? ' on' : ''), onclick: () => { kind = k; LS.set('ep_trkind', k); draw(); } }, trIcon(k), h('span', { text: l }))))),
      h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Dauer' }),
        stepBox()),
      h('button', { class: 'btn p done', onclick: add }, 'Eintragen'),
      list.length ? h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: d === today() ? 'Heute eingetragen' : 'Eingetragen' }),
        h('div', { class: 'sqb trl' }, ...list.map(x => h('div', { class: 'trr' }, trIcon(x.kind), h('span', { class: 'trt', text: `${trainLbl(x.kind)}, ${durTxt(x.min)}` }),
          h('button', { class: 'trx', 'aria-label': 'Löschen', onclick: () => { if (!String(x.id).startsWith('tmp')) db.collection('training').doc(x.id).delete(); const i = trainings.indexOf(x); if (i >= 0) trainings.splice(i, 1); render(); draw(); } }, ic('xmark')))))) : null);
    if ($('#sheet')) $('#sheet').scrollTop = sc;
  };
  draw();
  openSheet('Training', [h('div', { class: 'nw trw dom-train' }, body)]);
}

/* ---------- Gewicht (Dez. 2026): Sammlung weight, Doc <person>_<datum>, { who, date, kg } ---------- */
const kgTxt = v => `${Number(v).toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 })} kg`;
function weightsOf(who) { return weights.filter(x => x.who === (who || me()) && x.kg > 0).sort((a, b) => a.date < b.date ? -1 : 1); }
function weightOn(date) { return weights.find(x => x.who === me() && x.date === date); }
function weightTxt() { const w = weightsOf(), l = w[w.length - 1]; return l ? (l.date === today() ? kgTxt(l.kg) : `${kgTxt(l.kg)}, ${shortDate(l.date)}`) : ''; }
// Das neueste Gewicht gilt auch fürs Profil (Kalorien- und Eiweißbedarf rechnen damit)
function weightToProfile() {
  const name = me(), pf = profiles[name], w = weightsOf(name), l = w[w.length - 1];
  if (!pf || !l || +pf.weight === l.kg) return;
  pf.weight = l.kg; db.collection('profiles').doc(name).update({ weight: l.kg }).catch(() => { });
}
function openWeight(d0) {
  let ds = d0 || today();
  const draw = () => {
    const cur = weightOn(ds), id = `${slug(me())}_${ds}`;
    const ki = h('input', { class: 'nwin wgin', type: 'text', inputmode: 'decimal', enterkeyhint: 'done', autocomplete: 'off', placeholder: '0,0', value: cur ? cur.kg.toLocaleString('de-DE', { minimumFractionDigits: 1, maximumFractionDigits: 1 }) : '' });
    // Feld so breit wie die Zahl, damit „kg“ direkt dahinter steht
    const fit = () => { const c = fit.c || (fit.c = document.createElement('canvas').getContext('2d')); const cs = getComputedStyle(ki); c.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`; ki.style.width = `${Math.ceil(c.measureText(ki.value || ki.placeholder).width) + 4}px`; };
    requestAnimationFrame(fit);
    let tmr = 0;
    const save = () => {
      clearTimeout(tmr); const v = parseFloat(ki.value.replace(',', '.'));
      if (!ki.value.trim()) { if (weightOn(ds)) { weights = weights.filter(x => x.id !== id); db.collection('weight').doc(id).delete(); } }
      else if (v >= 25 && v <= 350) { const doc = { who: me(), date: ds, kg: Math.round(v * 10) / 10 }; weights = [...weights.filter(x => x.id !== id), { id, ...doc }]; db.collection('weight').doc(id).set(doc); }
      else return;
      weightToProfile(); hist.replaceChildren(...histRows());
    };
    ki.addEventListener('input', () => { fit(); clearTimeout(tmr); tmr = setTimeout(save, 500); });
    ki.addEventListener('keydown', e => { if (e.key === 'Enter') { save(); closeSheet(); render(); } });
    ki.addEventListener('blur', save);
    const histRows = () => weightsOf().slice(-8).reverse().map(x => lrow({ class: 'lr tap', onclick: () => { save(); ds = x.date; draw(); } },
      h('span', { class: 'tx', text: x.date === today() ? 'Heute' : x.date === ymd(addDays(new Date(), -1)) ? 'Gestern' : shortDate(x.date) }), h('span', { class: 'n', text: kgTxt(x.kg) })));
    const hist = h('div', { class: 'ln' }, ...histRows());
    openSheet('Gewicht', [h('div', { class: 'nw wg dom-gew' },
      dayStrip(ds, n => { save(); ds = n; draw(); }, n => !!weightOn(n)),
      h('label', { class: 'wgrow' }, ki, h('span', { class: 'wgu', text: 'kg' })),
      weightsOf().length ? h('div', { class: 'nwlbl wgh', text: 'Zuletzt' }) : null, hist)]);
    const xb = $('#sheet .xclose'); if (xb) xb.addEventListener('click', () => { save(); setTimeout(render, 0); });
    if (!cur) setTimeout(() => ki.focus(), 250);
  };
  draw();
}
// Statistik: Gewicht als Linie über den Zeitraum. Gedrückt halten zeigt oben rechts Tag und Wert.
function weightChart(days) {
  const all = weightsOf(), from = days[0], to = days[days.length - 1];
  const pts = all.filter(x => x.date >= from && x.date <= to);
  const head = secHead('Gewicht');
  if (!pts.length) return [head, h('div', { class: 'ln' }, lrow({ class: 'lr tap', onclick: () => openWeight() }, h('span', { class: 'add', text: all.length ? `Zuletzt ${kgTxt(all[all.length - 1].kg)} am ${shortDate(all[all.length - 1].date)}` : 'Noch kein Gewicht eingetragen' }), h('span', { class: 'chev', text: '›' })))];
  const last = pts[pts.length - 1], diff = last.kg - pts[0].kg;
  head.append(h('span', { text: pts.length > 1 ? `${kgTxt(last.kg)} / ${diff > 0.05 ? '+' : diff < -0.05 ? '−' : '±'}${kgTxt(Math.abs(diff)).replace(' kg', '')} kg` : kgTxt(last.kg) }));
  const W = 340, H = 128, t0 = parseYmd(from).getTime(), span = Math.max(1, parseYmd(to).getTime() - t0);
  const vs = pts.map(x => x.kg), lo0 = Math.min(...vs), hi0 = Math.max(...vs), pad = Math.max(0.5, (hi0 - lo0) * 0.15), lo = lo0 - pad, hi = hi0 + pad;
  const X = d => (parseYmd(d).getTime() - t0) / span * (W - 12) + 6, Y = v => H - 8 - (v - lo) / (hi - lo) * (H - 16);
  const xy = pts.map(p => [X(p.date), Y(p.kg)]);
  const svg = svgEl(`<svg class="wgsvg" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none">
    <line x1="0" x2="${W}" y1="${Y(hi0).toFixed(1)}" y2="${Y(hi0).toFixed(1)}" class="wgl"/><line x1="0" x2="${W}" y1="${Y(lo0).toFixed(1)}" y2="${Y(lo0).toFixed(1)}" class="wgl"/>
    ${xy.length > 1 ? `<polyline points="${xy.map(([a, b]) => a.toFixed(1) + ',' + b.toFixed(1)).join(' ')}" fill="none" stroke="#7CC4F2" stroke-width="2.4" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/>` : ''}</svg>`);
  const dots = h('div', { class: 'wgdots' }, ...xy.map(([a, b]) => h('i', { style: `left:${a / W * 100}%;top:${b / H * 100}%` })));
  const scale = h('div', { class: 'wgsc' }, h('span', { style: `top:${Y(hi0) / H * 100}%`, text: kgTxt(hi0).replace(' kg', '') }), h('span', { style: `top:${Y(lo0) / H * 100}%`, text: kgTxt(lo0).replace(' kg', '') }));
  const plot = h('div', { class: 'wgplot' }, svg, dots, hi0 > lo0 ? scale : null);
  const box = h('div', { class: 'ln tap wgbox', onclick: () => openWeight() }, plot);
  // gedrückt halten und fahren: nächster Messpunkt
  const meta = head.children[1], def = meta.textContent; let t = 0, on = false, used = false, x0 = 0, y0 = 0;
  const pick = x => { const r = plot.getBoundingClientRect(), fx = (x - r.left) / r.width * W; let k = 0; xy.forEach(([a], i) => { if (Math.abs(a - fx) < Math.abs(xy[k][0] - fx)) k = i; });
    [...dots.children].forEach((d, i) => d.classList.toggle('sel', i === k)); const d = parseYmd(pts[k].date); meta.textContent = `${WD[(d.getDay() + 6) % 7]} ${d.getDate()}.${d.getMonth() + 1}.: ${kgTxt(pts[k].kg)}`; meta.classList.add('cur'); };
  const end = () => { clearTimeout(t); if (on) { on = false; [...dots.children].forEach(d => d.classList.remove('sel')); meta.textContent = def; meta.classList.remove('cur'); } };
  plot.addEventListener('touchstart', e => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; used = false; clearTimeout(t); t = setTimeout(() => { on = used = true; pick(x0); }, 220); }, { passive: true });
  plot.addEventListener('touchmove', e => { const p = e.touches[0]; if (on) { e.preventDefault(); pick(p.clientX); } else if (Math.abs(p.clientX - x0) > 8 || Math.abs(p.clientY - y0) > 8) clearTimeout(t); }, { passive: false });
  plot.addEventListener('touchend', end); plot.addEventListener('touchcancel', end); plot.addEventListener('contextmenu', e => e.preventDefault());
  box.addEventListener('click', e => { if (used) { used = false; e.stopPropagation(); e.preventDefault(); } }, true);
  return [head, box];
}

function trainBars(days) {
  let groups;
  if (statRange === 'year') { const by = {}; days.forEach(d => { const k = d.slice(0, 7); (by[k] = by[k] || []).push(d); }); groups = Object.keys(by).sort().slice(-12).map(k => ({ lbl: MON[+k.slice(5) - 1][0], days: by[k] })); }
  else groups = days.map((d, i) => ({ lbl: statRange === 'week' ? WD[(parseYmd(d).getDay() + 6) % 7] : (i % 5 === 4 ? String(parseYmd(d).getDate()) : ''), days: [d] }));
  const vals = groups.map(g => g.days.reduce((a, d) => a + trainMin(d), 0)), total = vals.reduce((a, b) => a + b, 0);
  const n = days.reduce((a, d) => a + trainOf(d).length, 0), max = Math.max(60, ...vals);
  const perDay = total / days.length, avgTxt = perDay < 60 ? `${Math.round(perDay)} min` : hm(Math.round(perDay));
  const head = secHead('Training', total ? `im Schnitt ${avgTxt} am Tag` : null);
  tapHead(head, () => openTrainInfo(days));
  const box = h('div', { class: 'ln tap train', onclick: () => openTrainInfo(days) }, total ? h('div', { class: 'bars' + (statRange === 'month' ? ' thin' : '') }, ...groups.map((g, k) => h('div', {}, h('b', { style: `height:${vals[k] ? Math.max(4, vals[k] / max * 54) : 0}px` }), h('span', { text: g.lbl }))))
      : h('div', { class: 'add', text: 'Noch kein Training eingetragen' }));
  barScrub(head, box, groups.map((g, k) => `${barLabel(g)}: ${!vals[k] ? 'kein Training' : vals[k] < 60 ? vals[k] + ' min' : hm(vals[k])}`));
  return [head, box];
}

/* ---------- Start, To-dos, News ---------- */
// Start (Jakob, 3. Dez. 2026): oben eine kleine Übersicht zum Antippen und Eintragen (Kalorien + Makros, Schlaf, Training),
// darunter nur To-dos und 1 bis 2 Gericht-Vorschläge für das, was fehlt. Alles passt über die Leiste unten, nichts zum Scrollen.
function kcalRing() {
  const name = me(), pf = profiles[name]; if (!pf) return [];
  const t = today(), d = dayIntake(name, t), refs = allRefs(needsOf(pf));
  const k = d.tot[0], kr = refs[0][0], p = Math.min(1, k / kr), R = 44, C = 2 * Math.PI * R;
  const ns = 'http://www.w3.org/2000/svg', svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('viewBox', '0 0 100 100'); svg.setAttribute('class', 'kring');
  svg.innerHTML = `<defs><linearGradient id="krg" x1="1" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#12A493"/><stop offset="1" stop-color="#5CEBC4"/></linearGradient></defs><circle cx="50" cy="50" r="${R}" fill="none" stroke="#21322F" stroke-width="8"/>` + (p > 0 ? `<circle cx="50" cy="50" r="${R}" fill="none" stroke="${k / kr > 1.1 ? '#FFB454' : 'url(#krg)'}" stroke-width="8" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 50 50)"/>` : '');
  const pp = d.tot[1] / refs[1][0] * 100;
  const mac = (i, lbl, st) => { const r = refs[i], v = d.tot[i], q = v / r[0] * 100;
    return h('div', { class: 'smac m' + i }, h('div', { class: 'smr' }, h('span', { text: lbl }), h('span', { class: 'n', text: `${nf(v)} / ${nf(r[0])} g` })), h('span', { class: 'mb wide ' + st }, h('i', { style: `width:${Math.min(100, q)}%` }))); };
  // Jakob (3. Dez. 2026, spät): im Kreis nur noch die Kalorien, eintragen geht über das Plus oben. Kreis = Essen eintragen, Makros = Nährwerte des Tages
  // Jakob (20. Dez. 2026): Eintragen muss man sehen = weißer Plus-Kreis am Ring; Nährwerte rechts mit › öffnen die Tagesübersicht
  return [h('div', { class: 'skcal sqb otl nopress' },
    h('div', { class: 'kringw', role: 'button', 'aria-label': 'Essen eintragen', onclick: () => openDiary(me(), t, render) }, svg, h('div', { class: 'kringc' }, h('div', { class: 'krl krm' }, h('b', { text: de(k) }), h('span', { text: 'kcal' }))),
      h('span', { class: 'pluc kplus' }, svgEl(PLUS_SVG))),
    h('div', { class: 'smacs', role: 'button', 'aria-label': 'Nährwerte von heute', onclick: () => openDayNut(0) }, mac(1, 'Eiweiß', 'lg'), mac(2, 'Fett', 'lg'), mac(3, 'Carbs', 'lg')),
    h('span', { class: 'chev kchev', text: '›' }))];
}
// Überschrift mit weißem Kreis und schwarzem Plus rechts = eintragen (Jakob, Dez. 2026)
const PLUS_SVG = '<svg viewBox="0 0 24 24"><path d="M12 6v12M6 12h12"/></svg>';
function plusHead(lbl, fn) {
  return h('div', { class: 'sohd' }, h('span', { text: lbl }), h('button', { class: 'pluc', 'aria-label': lbl + ' eintragen', onclick: e => { e.stopPropagation(); fn(); } }, svgEl(PLUS_SVG)));
}
const plusDot = () => h('span', { class: 'pluc' }, svgEl(PLUS_SVG));
// Start oben (Jakob, 3. Dez. 2026): Kacheln Schlaf / Training / Gewicht (täglich eintragen), darunter Wellbeing über die ganze Breite
function dayLines() {
  const t = today(), s = sleepOf(t), m = sleepMinutes(s), tm = trainMin(t);
  const short = mm => mm < 60 ? `${mm} min` : `${Math.floor(mm / 60)} h ${pad(mm % 60)}`;
  // Kacheln als Knöpfe mit feiner weißer Umrandung statt Plus-Zeichen (Jakob, 6. Dez. 2026); leer = 0 h
  const tile = (k, lbl, v, foot, fn) => h('div', { class: 'stile sqb otl dom-' + k, onclick: fn },
    h('span', { class: 'stl1' }, dic(k), lbl), h('span', { class: v ? 'sv' : 'sv n', text: v || '–' }), foot);
  const bar = pct => h('div', { class: 'stl' }, pct ? h('i', { style: `left:0;width:${Math.min(100, pct)}%` }) : null);
  // Gewicht: Wert von heute, sonst der letzte (grau); darunter die Veränderung zur Woche davor
  const ws = weightsOf(), lw = ws[ws.length - 1], wk = ws.filter(x => x.date <= ymd(addDays(new Date(), -7))).slice(-1)[0];
  const dif = lw && wk ? Math.round((lw.kg - wk.kg) * 10) / 10 : null;
  const wFoot = h('span', { class: 'stf', text: dif == null ? (lw && lw.date !== t ? shortDate(lw.date) : '') : (dif === 0 ? '± 0' : (dif > 0 ? '+' : '−') + nf(Math.abs(dif))) + ' kg zur Woche' });
  const wTile = tile('gew', 'Gewicht', lw ? kgTxt(lw.kg) : '', wFoot, () => openWeight());
  if (lw && lw.date !== t) wTile.querySelector('.sv').classList.add('old');
  const j = typeof journalOf === 'function' ? journalOf(t) : null, bt = typeof befindenTxt === 'function' ? befindenTxt(j) : '';
  return [h('div', { class: 'sday' },
    tile('schlaf', 'Schlaf', m != null ? short(m) : '0 h', bar(m != null ? m / 480 * 100 : 0), () => openSleep()),
    tile('train', 'Training', tm ? short(tm) : '0 h', bar(tm / 60 * 100), () => openTraining()),
    wTile),
    h('div', { class: 'stile sqb otl wide well dom-well', onclick: () => openBefinden(t) }, dic('well'),
      h('div', { class: 'wtx' }, h('span', { class: 'sv', text: 'Wellbeing' })), bt ? h('span', { class: 'n', text: bt.split(', ').slice(0, 2).join(', ') }) : null, h('span', { class: 'chev', text: '›' }))];
}
// Persönliches: Menü mit Gewicht, Befinden; Unterseiten führen per Wischen zurück hierher
function openPersonal() {
  const t = today(), w = typeof weightsOf === 'function' ? weightsOf().slice(-1)[0] : null;
  const bef = typeof befindenTxt === 'function' ? (befindenTxt(journalOf(t)).split(', ')[0] || '') : '';
  const go = fn => () => { fn(); sheetBack = () => openPersonal(); };
  const row = (title, val, fn) => lrow({ class: 'lr tap', onclick: go(fn) }, h('span', { class: 'tx', text: title }), val ? h('span', { class: 'n', text: val }) : null, h('span', { class: 'chev', text: '›' }));
  openSheet('Persönliches', [h('div', { class: 'ln sqb persbox' },
    row('Gewicht', w ? (w.date === t ? kgTxt(w.kg) : `${kgTxt(w.kg)}, ${shortDate(w.date)}`) : '', () => openWeight()),
    typeof openBefinden === 'function' ? row('Befinden', bef, () => openBefinden(t)) : null)]);
}
// Gericht-Vorschläge: Lebensmittel, das eine Lücke der letzten 7 Tage füllt (erst aus dem Vorrat, dann zum Kaufen),
// dazu ein eigenes Rezept damit. Wagen setzt die fehlenden Zutaten auf die Einkaufsliste.
function dishTips(n = 2) {
  if (!me() || typeof gapState !== 'function') return [];
  const st = gapState(); if (!st || st.none || !st.lack.length) return [];
  const foods = [...greedy(pantry.map(p => p.name), st, 3), ...buyCandidates(st)].filter(f => f && f.parts.length);
  const used = new Set(), out = [];
  const has = (r, f) => (r.ingredients || []).some(g => g.name && (canon(g.name) === canon(f) || norm(g.name).split(' ').includes(norm(f))));
  for (const f of foods) {
    if (out.length >= n) break;
    if (out.some(o => canon(o.f.name) === canon(f.name))) continue;
    const rs = recipes.filter(r => !used.has(r.id) && has(r, f.name)).map(r => {
      const miss = (r.ingredients || []).filter(g => g.name && !isNever(g.name) && !isSpice(g.name) && !inPantry(g.name) && !onShopList(g.name));
      return { r, miss, fav: (r.fav ? 1 : 0) + recFreq(r) };
    }).sort((a, b) => a.miss.length - b.miss.length || b.fav - a.fav);
    const pick = rs[0] || null; if (pick) used.add(pick.r.id);
    out.push({ f, r: pick && pick.r, miss: pick ? pick.miss.map(g => g.name) : (inPantry(f.name) || onShopList(f.name) ? [] : [f.name]) });
  }
  if (!out.length) return [];
  const row = x => {
    const why = `${x.f.name}: ${x.f.parts.slice(0, 2).map(p => p.nm).join(', ')}`;
    // Alles da: kein (verwirrender) Haken, sondern › wie bei jeder Zeile, die etwas öffnet
    const b = x.miss.length ? h('button', { class: 'sladdb', 'aria-label': 'Auf die Einkaufsliste' }, svgEl(CART_SVG)) : h('span', { class: 'chev', text: '›' });
    if (x.miss.length) b.onclick = e => { e.stopPropagation(); if (b.classList.contains('on')) return; b.classList.add('on'); b.replaceChildren(ic('check')); x.miss.forEach(m => addItem(m)); toast(x.miss.length === 1 ? x.miss[0] + ' steht auf der Liste' : `${x.miss.length} Zutaten stehen auf der Liste`); };
    return lrow({ class: 'lr tap dtip', onclick: () => x.r ? openRecipeView(x.r) : openMealIdeas() },
      h('div', { class: 'bname' }, h('span', { class: 'tx', text: x.r ? x.r.title : `Etwas mit ${x.f.name}` }), h('span', { class: 'bwhy', text: why })), b);
  };
  return [secHead('Vorschlag'), h('div', { class: 'ln tipl' }, ...out.map(row))];
}
// Heute auf Start: höchstens 3 offene, Rest klappt direkt hier auf und zu (Jakob, 3. Dez. 2026: nicht zur Planung springen)
let startTodosOpen = false;
PAGES.start = function () {
  const t = today(), td = todayTodos(), gl = mine(goals);
  const openT = td.filter(x => !isDone(x, t)), openG = gl.filter(g => !(g.days || {})[t]);
  const all = td.length + gl.length, open = openT.length + openG.length;
  const rows = [...openT.map(x => todoRow(x)), ...openG.map(goalRow)], MAX = typeof hintNow === 'function' && hintCard() ? 2 : 3, more = rows.length > MAX;
  const hint = typeof hintCard === 'function' ? hintCard() : null;
  if (!more) startTodosOpen = false;
  const tgl = () => { startTodosOpen = !startTodosOpen; render(); };
  return h('div', { class: 'pg startc' },
    // Alles als graue Kästen (Jakob, 3. Dez. 2026): Kalorien, Heute (3 To-dos, Rest klappt auf), Kacheln, Wellbeing; kein Vorschlag mehr
    typeof hintCard === 'function' ? hint : null,
    h('div', { class: 'sov' }, ...kcalRing()),
    h('div', { class: 'sbox' }, secHead('Heute', all ? `${all - open} von ${all}` : null),
      h('div', { class: 'ln todo' }, ...(startTodosOpen ? rows : rows.slice(0, MAX)),
        more ? lrow({ class: 'lr tap more', onclick: tgl }, h('span', { class: 'tx', text: startTodosOpen ? 'Weniger' : `${rows.length - MAX} weitere` }), h('span', { class: 'chev fold' + (startTodosOpen ? ' up' : ''), text: '›' })) : rows.length ? null : addRow('Neues To-do', null))),
    h('div', { class: 'sov' }, ...dayLines()));
};
// Plus oben rechts im Kopf (Jakob, 3. Dez. 2026): immer weißer Kreis mit schwarzem Plus, macht je Seite das Naheliegende
function quickAdd() {
  const t = today();
  // Jakob (3. Dez. 2026, spät): die einzelnen Punkte sichtbar voneinander getrennt (feine Linie, Kreis mit Plus rechts)
  actionSheet('Eintragen', [['Gegessen', () => openDiary(me(), t, render)], ['Schlaf', () => openSleep()], ['Training', () => openTraining()], ['Gewicht', () => openWeight()],
    typeof openBefinden === 'function' ? ['Wellbeing', () => openBefinden(t)] : null, ['To-do', () => openNew('todo')]], 'sep');
}
function headPlus() {
  if (tab === 'todo') return openNew('todo', planSub === 'cal' && calSel ? calSel : undefined);
  // Start: Plus nur noch für ein neues To-do (Jakob, 6. Dez. 2026); Essen, Schlaf, Training, Gewicht über die Kacheln
  if (tab === 'start') return openNew('todo');
  quickAdd();
}
// Seiten in graue Kästen gliedern wie Start (Jakob, 3. Dez. 2026): ab jeder Überschrift bis zur nächsten ein Kasten.
// Überschrift mit .join bleibt im Kasten davor, .plsep fällt weg, .nobox/.nfoot beenden den Kasten.
function boxify(root, lone) {
  if (!root) return root;
  let box = null;
  for (const c of [...root.children]) {
    if (c.classList.contains('gbox')) { box = null; continue; }
    if (c.classList.contains('plsep')) { c.remove(); continue; }
    if (c.classList.contains('nobox') || c.classList.contains('nfoot')) { box = null; continue; }
    if (c.classList.contains('sh') && !(c.classList.contains('join') && box)) { box = h('div', { class: 'gbox' }); root.insertBefore(box, c); }
    // In Fenstern: Liste ohne Überschrift bekommt einen eigenen Kasten
    else if (!box && lone && c.matches('.ln, .slopen') && !c.matches('.dylink') && c.children.length) { const b = h('div', { class: 'gbox' }); root.insertBefore(b, c); b.append(c); continue; }
    if (box) box.append(c);
  }
  return root;
}
// Fenster wie die Seiten (Jakob, 3. Dez. 2026): Abschnitte und Listen in graue Kästen; Auswahl-Knöpfe bleiben Knöpfe.
// Formular-Zeilen (.nwfold, .nwrow, Textfelder) und Abschnitte (.fsec, .rsec, .dygrp) macht das CSS zu Kästen.
function sheetBoxify(s) {
  if (!s || s.classList.contains('chsheet')) return;
  boxify(s, true);
  s.querySelectorAll('.wg, .dnbody, .setpage, .slbody, .setsub').forEach(c => boxify(c, true));
  // Kleine Einstellungs-Seiten (Mitteilungen, KI, Nie auf die Liste …): Inhalt in einen Kasten, Knöpfe darunter
  s.querySelectorAll('.setsub').forEach(c => {
    if (c.querySelector(':scope > .gbox')) return;
    const keep = x => x.matches('button.btn, .sheetnote');
    const parts = [...c.children].filter(x => !keep(x)); if (!parts.length) return;
    const b = h('div', { class: 'gbox setbox' }); c.insertBefore(b, parts[0]);
    parts.forEach(x => x.classList.contains('setcard') ? b.append(...x.children) && x.remove() : b.append(x));
  });
}
function openAdd(kind) {
  const ti = h('input', { class: 'inp', placeholder: kind === 'goal' ? 'z. B. 10 Seiten lesen' : 'Was steht an?' });
  const di = h('input', { class: 'inp', type: 'date', value: ymd(addDays(new Date(), 1)) });
  const ok = () => { const v = cap(ti.value.trim()); if (!v) return closeSheet();
    if (kind === 'goal') db.collection('goals').doc().set({ who: me(), title: v, days: {}, created: Date.now() }); else addTodo(v, di.value || ymd(addDays(new Date(), 1)));
    closeSheet(); };
  ti.addEventListener('keydown', e => { if (e.key === 'Enter') ok(); });
  openSheet(kind === 'goal' ? 'Neues Ziel' : 'Für später', [h('div', { class: 'form' }, ti, kind === 'goal' ? null : h('label', { class: 'fl' }, h('span', { text: 'Tag' }), di), h('button', { class: 'btn p done', onclick: ok }, 'Fertig'))]);
  setTimeout(() => ti.focus(), 300);
}
// Planung (Jakob, Dez. 2026): Umschalter To-dos / Kalender. To-dos: Heute, Morgen, Rest der Woche mit Datum, Später.
let planSub = 'todo', calSel = null, calMonth = null;
const dayHead = (title, meta) => h('div', { class: 'sh dayh' }, h('span', { class: 'st', text: title }), meta ? h('span', { text: meta }) : null);
const todosOn = ds => mine(todos).filter(x => x.repeat ? dueOn(x, ds) : x.date === ds && (!x.done || x.doneOn === ds || ds !== today())).sort((a, b) => ordCmp(a, b) || tmCmp(a, b));
PAGES.todo = function () { return planSub === 'cal' ? planCal() : planTodos(); };
// Filter nach Bereich oben in der To-do-Liste (Jakob, Dez. 2026)
let todoCat = LS.get('ep_tfil') || '';
const cf = x => !todoCat || x.cat === todoCat;
function catFilter() {
  return h('div', { class: 'tcfil' }, ...[['', 'Alle', ''], ...TCATS].map(([k, l, c]) => h('button', { class: todoCat === k ? 'on' : '', style: c ? `--cc:${c}` : '', onclick: () => { todoCat = k; LS.set('ep_tfil', k); render(); } }, l)));
}
function planTodos() {
  const td = todayTodos().filter(cf), gl = todoCat ? [] : mine(goals), rep = repeatTodos().filter(cf), t = today(), out = [catFilter()];
  const tm = ymd(addDays(new Date(), 1));
  // Termine mit Uhrzeit, aber Mitteilungen auf diesem Gerät aus: einmal oben darauf hinweisen
  if (mine(todos).some(x => todoRem(x) >= 0 && !x.done) && typeof pushDoc === 'function' && !pushDoc()) out.push(h('div', { class: 'ln' }, lrow({ class: 'lr tap', onclick: () => { setSub = 'Mitteilungen'; openTop('set'); } }, h('span', { class: 'tx', text: 'Erinnerungen einschalten' }), h('span', { class: 'chev', text: '›' }))));
  // Wochenreview fällig: ganz oben eine Zeile
  const rvDue = typeof reviewDue === 'function' ? reviewDue() : null;
  if (rvDue) out.push(h('div', { class: 'ln' }, lrow({ class: 'lr tap', onclick: () => openReview(rvDue) }, h('span', { class: 'tx', text: 'Wochenreview' }), h('span', { class: 'n', text: '20 Min.' }), h('span', { class: 'chev', text: '›' }))));
  out.push(dayHead('Heute', td.length ? `${td.filter(x => isDone(x, t)).length} von ${td.length}` : null),
    h('div', { class: 'ln todo' }, ...td.map(x => todoRow(x))));
  const tmL = mine(todos).filter(cf).filter(x => !x.repeat && !x.done && x.date === tm).sort((a, b) => ordCmp(a, b) || tmCmp(a, b));
  if (tmL.length) out.push(dayHead('Morgen', shortDate(tm)), h('div', { class: 'ln todo' }, ...tmL.map(x => todoRow(x))));
  // Rest der Woche: die nächsten 5 Tage nach morgen, nur Tage mit Einträgen
  for (let k = 2; k <= 6; k++) {
    const ds = ymd(addDays(new Date(), k)), l = mine(todos).filter(cf).filter(x => !x.repeat && !x.done && x.date === ds).sort((a, b) => ordCmp(a, b) || tmCmp(a, b));
    if (l.length) out.push(dayHead(WDL[parseYmd(ds).getDay()], shortDate(ds).replace(/^\S+ /, '')), h('div', { class: 'ln todo' }, ...l.map(x => todoRow(x))));
  }
  const later = mine(todos).filter(cf).filter(x => !x.repeat && !x.done && x.date > ymd(addDays(new Date(), 6))).sort((a, b) => a.date < b.date ? -1 : 1);
  if (later.length) out.push(dayHead('Später'), h('div', { class: 'ln todo' }, ...later.map(x => todoRow(x, 'later'))));
  if (gl.length) out.push(h('div', { class: 'plsep' }), dayHead('Ziele jeden Tag', 'diese Woche'), h('div', { class: 'ln goals' }, ...gl.map(goalRow)));
  if (rep.length) out.push(dayHead('Wiederkehrend'), h('div', { class: 'ln todo' }, ...rep.map(x => todoRow(x, 'rep'))));
  if (typeof openReview === 'function') {
    const wk = reviewWeek(), done = reviewDone(reviewOf(wk)), c = reviewCfg();
    const meta = done ? 'erledigt' : c && c.on ? `${(RV_DAYS.find(x => x[0] === c.day) || [0, 'So'])[1]}, ${c.time || '19:00'}` : '';
    out.push(h('div', { class: 'plsep' }), dayHead('Woche'), h('div', { class: 'ln' }, lrow({ class: 'lr tap', onclick: () => openReview() }, h('span', { class: 'tx', text: 'Wochenreview' }), meta ? h('span', { class: 'n', text: meta }) : null, h('span', { class: 'chev', text: '›' }))));
  }
  return h('div', { class: 'pg plan' }, ...out);
}
// Kalender (Jakob, Dez. 2026): Standard ist die Woche als Raster, je zwei Tage nebeneinander, Sonntag allein darunter. Wischen = andere Woche,
// „Monate“ zeigt alle Monate untereinander zum Scrollen, Antippen eines Tages führt in dessen Woche.
let calMode = 'week', calWeek = null;
function calSwipe(el, fn) {
  let x0 = 0, y0 = 0, on = false;
  el.addEventListener('touchstart', e => { if (e.touches.length !== 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; on = true; }, { passive: true });
  el.addEventListener('touchend', e => { if (!on) return; on = false; const p = e.changedTouches[0], dx = p.clientX - x0, dy = p.clientY - y0; if (Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy) * 1.5) fn(dx < 0 ? 1 : -1); }, { passive: true });
}
function calLine(x, ds) {
  const done = isDone(x, ds), c = catColor(x.cat);
  return h('div', { class: 'cline' + (done ? ' done' : ''), style: c ? `--cc:${c}` : '', onclick: e => { e.stopPropagation(); openTodo(x); } },
    h('span', { class: 'ct' }, x.time ? h('span', { class: 'cm', text: x.time + ' ' }) : null, x.text));
}
function planCal() {
  const t = today();
  if (!calWeek) calWeek = monday(parseYmd(calSel || t));
  if (calMode === 'months') return calMonths();
  const days = [...Array(7)].map((_, i) => ymd(addDays(calWeek, i))), e6 = parseYmd(days[6]);
  const thisWeek = days.includes(t);
  const shift = dir => { calWeek = addDays(calWeek, 7 * dir); render(); };
  const title = calWeek.getMonth() === e6.getMonth() ? `${MON[e6.getMonth()]} ${e6.getFullYear()}` : `${MON[calWeek.getMonth()].slice(0, 3)}. / ${MON[e6.getMonth()].slice(0, 3)}. ${e6.getFullYear()}`;
  const list = h('div', { class: 'cweek' }, ...days.map(ds => {
    const d = parseYmd(ds), l = todosOn(ds);
    return h('div', { class: 'cday' + (ds === t ? ' now' : '') + (ds < t ? ' past' : ''), onclick: () => openNew('todo', ds) },
      h('div', { class: 'cdl' }, h('span', { text: WDL[d.getDay()] }), h('b', { text: d.getDate() })),
      h('div', { class: 'cdr' }, ...l.map(x => calLine(x, ds))));
  }));
  calSwipe(list, shift);
  return h('div', { class: 'pg plan' },
    h('div', { class: 'calhd' }, h('span', { class: 'ttl', text: title }),
      thisWeek ? null : h('button', { class: 'calbt', onclick: () => { calWeek = monday(new Date()); render(); } }, 'Heute'),
      h('button', { class: 'calbt', onclick: () => { calMode = 'months'; render(); } }, 'Monate')),
    list,
    h('div', { class: 'links callinks' }, h('button', { onclick: () => shift(-1) }, 'Vorige Woche'), h('button', { onclick: () => shift(1) }, 'Nächste Woche')));
}
function calMonths() {
  const t = today(), now = new Date(), out = [];
  for (let k = -2; k <= 12; k++) {
    const m0 = new Date(now.getFullYear(), now.getMonth() + k, 1), first = (m0.getDay() + 6) % 7, n = new Date(m0.getFullYear(), m0.getMonth() + 1, 0).getDate();
    const cells = [...Array(first)].map(() => h('span', { class: 'cc e' }));
    for (let d = 1; d <= n; d++) {
      const ds = ymd(new Date(m0.getFullYear(), m0.getMonth(), d)), l = todosOn(ds).filter(x => !x.repeat && !isDone(x, ds));
      cells.push(h('button', { class: 'cc' + (ds === t ? ' on' : '') + (ds < t ? ' past' : ''), onclick: () => { calWeek = monday(parseYmd(ds)); calSel = ds; calMode = 'week'; render(); } },
        h('span', { text: String(d) }), h('i', { class: l.length ? 'dot' : '', style: l.length && catColor(l[0].cat) ? `background:${catColor(l[0].cat)}` : '' })));
    }
    out.push(h('div', { class: 'cmon' + (k === 0 ? ' cur' : '') }, h('div', { class: 'cmt', text: m0.getFullYear() === now.getFullYear() ? MON[m0.getMonth()] : `${MON[m0.getMonth()]} ${m0.getFullYear()}` }),
      h('div', { class: 'cgrid' }, ...WD.map(w => h('span', { class: 'cw', text: w })), ...cells)));
  }
  const pg = h('div', { class: 'pg plan' },
    h('div', { class: 'calhd' }, h('span', { class: 'ttl', text: String(now.getFullYear()) }), h('button', { class: 'calbt', onclick: () => { calMode = 'week'; render(); } }, 'Woche')), ...out);
  setTimeout(() => { const c = pg.querySelector('.cmon.cur'); if (c && c.previousElementSibling) c.scrollIntoView({ block: 'start' }); }, 0);
  return pg;
}

/* ---------- Statistik ---------- */
const openGroups = new Set();
function statDays() { if (statRange === 'day') return [ymd(addDays(new Date(), -statDay))]; const n = statRange === 'day' ? 1 : statRange === 'week' ? 7 : statRange === 'month' ? 30 : 365; return [...Array(n)].map((_, i) => ymd(addDays(new Date(), i - n + 1))); }
function sleepBars(days) {
  let groups;
  if (statRange === 'year') {
    const by = {}; days.forEach(d => { const k = d.slice(0, 7); (by[k] = by[k] || []).push(d); });
    groups = Object.keys(by).sort().slice(-12).map(k => ({ lbl: MON[+k.slice(5) - 1][0], days: by[k] }));
  } else groups = days.map((d, i) => ({ lbl: statRange === 'week' ? WD[(parseYmd(d).getDay() + 6) % 7] : (i % 5 === 4 ? String(parseYmd(d).getDate()) : ''), days: [d] }));
  const avgOf = ds => { const v = ds.map(d => sleepMinutes(sleepOf(d))).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const vals = groups.map(g => avgOf(g.days)), all = vals.filter(x => x != null);
  const avg = all.length ? Math.round(avgOf(days)) : null, max = Math.max(600, ...all), y = m => Math.max(4, m / max * 54);
  const head = secHead('Schlaf', avg != null ? (days.length === 1 ? hm(avg) : `im Schnitt ${hm(avg)}`) : null);
  const txt = groups.map((g, k) => { if (vals[k] == null) return `${barLabel(g)}: nicht eingetragen`; if (g.days.length > 1) return `${barLabel(g)}: im Schnitt ${hm(Math.round(vals[k]))}`; const e = sleepOf(g.days[0]); return `${barLabel(g)}: ${hm(Math.round(vals[k]))}` + (e && e.bed && e.wake ? `, ${e.bed} bis ${e.wake}` : ''); });
  tapHead(head, () => openSleepInfo(days));
  const box = h('div', { class: 'ln pad tap sleep', onclick: () => openSleepInfo(days) },
      all.length ? h('div', { class: 'bars' + (statRange === 'month' ? ' thin' : '') },
        h('div', { class: 'eight', style: `bottom:${22 + y(480)}px` }, h('span', { text: '8 h' })),
        ...groups.map((g, k) => h('div', {}, h('b', { class: vals[k] != null && vals[k] >= 480 ? 'ok' : '', style: `height:${vals[k] != null ? y(vals[k]) : 0}px` }), h('span', { text: g.lbl }))))
        : h('div', { class: 'add', text: 'Noch kein Schlaf eingetragen' }));
  barScrub(head, box, txt);
  return [head, box];
}
/* Balken gedrückt halten: oben rechts steht der Wert dieses Balkens statt des Schnitts, Finger kann über die Balken fahren (Jakob, Dez. 2026) */
// Überschrift mit › rechts: zeigt, dass es dahinter Infos gibt; Antippen wie der Block darunter (Jakob, Dez. 2026)
function tapHead(head, fn) {
  if (!head.children[1]) head.append(h('span'));
  head.classList.add('tap', 'shtap'); head.append(h('span', { class: 'chev', text: '›' })); head.onclick = fn; return head;
}
function barScrub(head, box, texts) {
  const bars = box.querySelector('.bars'); if (!bars) return;
  let meta = head.children[1]; if (!meta) { meta = h('span'); head.append(meta); }
  const def = meta.textContent, cols = () => [...bars.children].filter(c => !c.classList.contains('eight'));
  let t = 0, on = false, used = false, x0 = 0, y0 = 0;
  const pick = x => { const cs = cols(); let k = cs.findIndex(c => { const r = c.getBoundingClientRect(); return x >= r.left - 3 && x <= r.right + 3; }); if (k < 0) return; bars.classList.add('scrub'); cs.forEach((c, i) => c.classList.toggle('sel', i === k)); meta.textContent = texts[k] || ''; meta.classList.add('cur'); };
  const end = () => { clearTimeout(t); if (on) { on = false; bars.classList.remove('scrub'); cols().forEach(c => c.classList.remove('sel')); meta.textContent = def; meta.classList.remove('cur'); } };
  bars.addEventListener('touchstart', e => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; used = false; clearTimeout(t); t = setTimeout(() => { on = used = true; pick(x0); }, 220); }, { passive: true });
  bars.addEventListener('touchmove', e => { const p = e.touches[0]; if (on) { e.preventDefault(); pick(p.clientX); } else if (Math.abs(p.clientX - x0) > 8 || Math.abs(p.clientY - y0) > 8) clearTimeout(t); }, { passive: false });
  bars.addEventListener('touchend', end); bars.addEventListener('touchcancel', end);
  bars.addEventListener('contextmenu', e => e.preventDefault());
  box.addEventListener('click', e => { if (used) { used = false; e.stopPropagation(); e.preventDefault(); } }, true);
}
// Woche: nur der Wochentag (die Woche ist klar), Monat: Wochentag und Tag, Jahr: Monat
function barLabel(g) { const d = parseYmd(g.days[0]), wd = WD[(d.getDay() + 6) % 7]; return g.days.length > 1 ? MON[d.getMonth()] : statRange === 'week' ? wd : `${wd} ${d.getDate()}.`; }
function goalStats(days) {
  const gl = mine(goals); if (!gl.length) return [];
  let hit = 0, tot = 0;
  const rows = gl.map(g => {
    const from = g.created ? ymd(new Date(g.created)) : days[0]; const ds = days.filter(d => d >= from);
    const n = ds.filter(d => (g.days || {})[d]).length; hit += n; tot += ds.length;
    const strip = statRange === 'year' ? null : h('div', { class: 'gstrip' + (statRange === 'month' ? ' m' : '') }, ...days.map(d => h('i', { class: d < from ? 'pre' : (g.days || {})[d] ? 'y' : '' })));
    return h('div', { class: 'lr gr' }, h('div', { class: 'gtop' }, h('span', { class: 'tx', text: g.title }), h('span', { class: 'n', text: `${n} von ${ds.length}` })), strip);
  });
  return [secHead('Ziele', tot ? `${Math.round(hit / tot * 100)} % geschafft` : null), h('div', { class: 'ln goals' }, ...rows)];
}
// Ampel: ab 80 % grün, ab 60 % gelb, ab 40 % orange, darunter rot; bei „nicht zu viel“ umgekehrt
// Drei Farben: grün gut, gelb knapp, rot zu wenig (bei Höchstwerten: zu viel)
function lvl(pct, limit) { if (limit) return pct <= 100 ? 'g' : pct <= 125 ? 'y' : 'r'; return pct >= 80 ? 'g' : pct >= 50 ? 'y' : 'r'; }
function groupPct(rs) { const lim = rs.every(r => LIMIT_KEYS.has(r.i)); if (lim) return Math.max(...rs.map(r => r.pct)); return Math.round(rs.reduce((a, r) => a + Math.min(100, r.pct), 0) / rs.length); }
const DETAIL = new Set([1, 2, 3, 23]);
// Zahl in der Einheit des Bedarfs, ohne Einheit: 0,05 / 2,3 / 45 / 1.234
const nf = v => (v < 1 ? Math.round(v * 100) / 100 : v < 10 ? Math.round(v * 10) / 10 : Math.round(v)).toLocaleString('de-DE');
const amtTxt = r => `${nf(r.v)} / ${nf(r.ref)} ${r.unit}`;
function nutRowsList(rs, ctx) { return rs.map(r => { const tap = !!ctx; return lrow(tap ? { class: 'lr tap nr', onclick: () => openNutDetail(r.i, ctx) } : { class: 'lr nr' }, h('span', { class: 'tx', text: r.nm }), h('span', { class: 'n', text: r.amt || amtTxt(r) }), h('span', { class: 'mb ' + r.st }, h('i', { style: `width:${Math.min(100, r.bar != null ? r.bar : r.pct)}%` })), tap ? h('span', { class: 'chev', text: '›' }) : null); }); }
function openNutList(title, rs, note, ctx) { if (ctx) ctx.back = () => openNutList(title, rs, note, ctx); const lim = rs.every(r => LIMIT_KEYS.has(r.i)); openSheet(title, [note ? h('div', { class: 'sheetnote', text: note }) : null, h('div', { class: 'ln' }, ...nutRowsList(rs, ctx))]); if (ctx && ctx.home) sheetBack = ctx.home; }

/* ---- Details zu Fett, Omega-3, Kohlenhydraten und Eiweiß (Werte im Schnitt pro eingetragenem Tag) ---- */
const AA = [[40, 'Histidin', 15], [41, 'Isoleucin', 30], [42, 'Leucin', 59], [43, 'Lysin', 45], [44, 'Methionin und Cystein', 22], [45, 'Phenylalanin und Tyrosin', 38], [46, 'Threonin', 23], [47, 'Tryptophan', 6], [48, 'Valin', 39]]; // mg je g Eiweiß, WHO/FAO/UNU 2007 (Erwachsene)
const g1 = x => (x >= 10 ? fmtInt(x) : String(Math.round(x * 10) / 10).replace('.', ','));
function topSrc(d, i, n = 3) { const m = d.src[i] || {}; const tot = Object.values(m).reduce((a, b) => a + b, 0); return Object.entries(m).filter(([, x]) => x >= tot * 0.05).sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => k.replace(/ \(Supplement\)$/, '')).join(', '); }
function nutLine(name, val, pct, st, sub) {
  const el = nutLine0(name, val, pct, st, sub); el._x = { name, val, pct, st, sub }; return el;
}
function nutLine0(name, val, pct, st, sub) {
  return lrow({ class: sub ? 'lr col' : 'lr' }, sub ? h('div', { class: 'top' }, h('span', { class: 'tx', text: name }), h('span', { class: 'n', text: val }), pct != null ? h('span', { class: 'mb ' + st }, h('i', { style: `width:${Math.min(100, pct)}%` })) : null) : null,
    sub ? h('div', { class: 'sub', text: sub }) : h('span', { class: 'tx', text: name }), sub ? null : h('span', { class: 'n', text: val }), !sub && pct != null ? h('span', { class: 'mb ' + st }, h('i', { style: `width:${Math.min(100, pct)}%` })) : null);
}
function openNutDetail(i, ctx) {
  const d = ctx.d, n = Math.max(1, d.n), avg = k => (d.total[k] || 0) / n, kcal = Math.max(1, avg(0)), pe = k => avg(k) * (k === 1 || k === 3 || k === 5 || k === 31 || k === 4 ? 4 : 9) / kcal * 100;
  const days = n === 1 ? 'an diesem Tag' : `im Schnitt pro Tag (${n} eingetragene Tage)`;
  const out = [];
  if (i === 2) {
    const sfa = avg(6), mufa = avg(24), pufa = avg(25), n6 = avg(26), n3 = avg(23), ratio = n3 > 0 ? n6 / n3 : null;
    out.push(h('p', { class: 'slinfo', text: `Fett ${days}: ${g1(avg(2))} g, das sind ${fmtInt(pe(2))} % deiner Kalorien. Empfohlen sind etwa 30 %. Wichtiger als die Menge ist, welche Fette es sind.` }));
    const fq = fatQuality(d, ctx.refs);
    out.push(secHead('Einschätzung'), h('div', { class: 'ln' },
      nutLine('Gute Fette', `${g1(fq.healthy)} von ${g1(fq.target)} g`, fq.hp, fq.hSt, 'Einfach und mehrfach ungesättigte Fette, etwa zwei Drittel deines Fettbedarfs.'),
      nutLine('Gesättigte Fette', `${g1(fq.sfaPct)} % der Kalorien`, Math.min(100, fq.sfaPct / 10 * 100), fq.sfaSt, 'Höchstens 10 %. Grün ist Fett nur, wenn beides passt: genug gute und nicht zu viele gesättigte.')));
    out.push(secHead('Fettarten'), h('div', { class: 'ln' },
      nutLine('Gesättigt', `${g1(sfa)} g / ${fmtInt(pe(6))} %`, pe(6) / 10 * 100, lvl(pe(6) / 10 * 100, true), `Höchstens 10 % der Kalorien (DGE). Vor allem in Butter, Käse, Wurst, Kokosfett. Bei dir vor allem aus: ${topSrc(d, 6) || '-'}`),
      nutLine('Einfach ungesättigt', `${g1(mufa)} g / ${fmtInt(pe(24))} %`, pe(24) / 10 * 100, lvl(pe(24) / 10 * 100), `Gut, gern der größte Teil des Fetts, etwa 10 % der Kalorien oder mehr. Olivenöl, Rapsöl, Nüsse, Avocado. Bei dir vor allem aus: ${topSrc(d, 24) || '-'}`),
      nutLine('Mehrfach ungesättigt', `${g1(pufa)} g / ${fmtInt(pe(25))} %`, pe(25) / 7 * 100, pe(25) > 10 ? 'y' : lvl(pe(25) / 7 * 100), `7 bis 10 % der Kalorien (DGE). Darunter Omega-6 und Omega-3. Bei dir vor allem aus: ${topSrc(d, 25) || '-'}`)));
    out.push(secHead('Omega-6 und Omega-3'), h('div', { class: 'ln' },
      nutLine('Omega-6', `${g1(n6)} g / ${g1(n6 * 9 / kcal * 100)} %`, n6 * 9 / kcal * 100 / 2.5 * 100, lvl(n6 * 9 / kcal * 100 / 2.5 * 100), 'Richtwert 2,5 % der Kalorien (DGE). Steckt in Sonnenblumenöl, Distelöl, Nüssen, Fleisch.'),
      lrow({ class: 'lr tap', onclick: () => { const b = ctx.back; ctx.back = () => openNutDetail(2, Object.assign(ctx, { back: b })); openNutDetail(23, ctx); } }, h('span', { class: 'tx', text: 'Omega-3' }), h('span', { class: 'n', text: `${g1(n3)} g` }), h('span', { class: 'chev', text: '›' })),
      nutLine('Verhältnis', ratio == null ? '-' : `${g1(ratio)} zu 1`, ratio == null ? null : Math.min(100, 5 / ratio * 100), ratio == null ? 'r' : ratio <= 5 ? 'g' : ratio <= 8 ? 'y' : ratio <= 12 ? 'o' : 'r', 'Gut sind höchstens 5 zu 1 (DGE). Typisch in Deutschland sind etwa 7 bis 10 zu 1. Besser wird es mit Rapsöl statt Sonnenblumenöl, Walnüssen, Leinöl und Fisch.')));
  } else if (i === 23) {
    const n3 = avg(23), ala = avg(27), epa = avg(28) * 1000, dha = avg(29) * 1000, dpa = avg(30) * 1000, ed = epa + dha, alaRef = kcal * 0.005 / 9;
    out.push(h('p', { class: 'slinfo', text: `Omega-3 ist nicht gleich Omega-3. ALA kommt aus Pflanzen (Leinöl, Rapsöl, Walnüsse, Chia). EPA und DHA kommen fast nur aus fettem Seefisch und Algenöl und sind die Formen, die Herz und Gehirn direkt nutzen. Der Körper macht aus ALA nur wenig EPA und noch weniger DHA, meist unter 10 %. Deshalb zählen EPA und DHA extra.` }));
    out.push(secHead('Deine Werte', days), h('div', { class: 'ln' },
      nutLine('ALA (pflanzlich)', `${g1(ala)} g`, ala / alaRef * 100, lvl(ala / alaRef * 100), `Richtwert 0,5 % der Kalorien, für dich etwa ${g1(alaRef)} g (DGE). Bei dir vor allem aus: ${topSrc(d, 27) || '-'}`),
      nutLine('EPA und DHA', `${fmtInt(ed)} mg`, ed / 250 * 100, lvl(ed / 250 * 100), `Empfohlen etwa 250 mg am Tag (EFSA), das schafft man mit 1 bis 2 Portionen fettem Fisch pro Woche (Lachs, Hering, Makrele). Davon EPA ${fmtInt(epa)} mg, DHA ${fmtInt(dha)} mg${dpa > 5 ? `, dazu DPA ${fmtInt(dpa)} mg` : ''}. Bei dir aus: ${topSrc(d, 28) || topSrc(d, 29) || 'nichts'}`),
      nutLine('Omega-3 gesamt', `${g1(n3)} g`, null, null, n3 > 0 ? `Davon ${fmtInt(ala / n3 * 100)} % ALA und ${fmtInt((ed + dpa) / 1000 / n3 * 100)} % aus Fisch oder Algen.` : '')));
    out.push(h('div', { class: 'sheetnote', text: 'Ein Tag ohne Fisch ist kein Problem: Der Körper speichert EPA und DHA. Aussagekräftig ist der Schnitt über eine Woche oder länger.' }));
  } else if (i === 3) {
    const carb = avg(3), sug = avg(5), lac = avg(39), st = avg(31), fib = avg(4);
    // Qualität je Lebensmittel: mindestens 1 g Ballaststoff je 10 g Kohlenhydrate gilt als hochwertig
    const q = { good: [0, []], mid: [0, []], low: [0, []], milk: [0, []] };
    for (const [lab, c0] of Object.entries(d.src[3] || {})) {
      const c = c0 / n, f = ((d.src[4] || {})[lab] || 0) / n, l = ((d.src[39] || {})[lab] || 0) / n; if (c < 0.5) continue;
      const k = l / c > 0.5 ? 'milk' : f * 10 >= c ? 'good' : f * 20 >= c ? 'mid' : 'low';
      q[k][0] += c; q[k][1].push([lab, c]);
    }
    const names = k => q[k][1].sort((a, b) => b[1] - a[1]).slice(0, 3).map(x => x[0]).join(', ');
    const tot = Math.max(1, q.good[0] + q.mid[0] + q.low[0] + q.milk[0]);
    out.push(h('p', { class: 'slinfo', text: `Kohlenhydrate ${days}: ${g1(carb)} g. Hochwertig sind Kohlenhydrate mit vielen Ballaststoffen: Vollkorn, Haferflocken, Hülsenfrüchte, Kartoffeln mit Schale, Obst und Gemüse. Faustregel: mindestens 1 g Ballaststoffe auf 10 g Kohlenhydrate. Weißmehl, Süßes und Säfte liegen deutlich darunter.` }));
    out.push(secHead('Wie hochwertig'), h('div', { class: 'ln' },
      nutLine('Hochwertig', `${fmtInt(q.good[0])} g / ${fmtInt(q.good[0] / tot * 100)} %`, q.good[0] / tot * 100, 'g', names('good') ? `Aus: ${names('good')}` : 'Noch nichts davon'),
      nutLine('Mittel', `${fmtInt(q.mid[0])} g / ${fmtInt(q.mid[0] / tot * 100)} %`, q.mid[0] / tot * 100, 'y', names('mid') ? `Aus: ${names('mid')}` : '-'),
      nutLine('Eher nicht so gut', `${fmtInt(q.low[0])} g / ${fmtInt(q.low[0] / tot * 100)} %`, q.low[0] / tot * 100, 'r', names('low') ? `Aus: ${names('low')}` : '-'),
      q.milk[0] > 0 ? nutLine('Aus Milchprodukten', `${fmtInt(q.milk[0])} g`, null, null, `Milchzucker, neutral. Aus: ${names('milk')}`) : null));
    out.push(secHead('Woraus sie bestehen'), h('div', { class: 'ln' },
      nutLine('Stärke', `${g1(st)} g`, null, null, 'Langsame Energie aus Brot, Nudeln, Reis, Kartoffeln.'),
      nutLine('Zucker', `${g1(sug)} g / ${fmtInt(pe(5))} %`, pe(5) / 10 * 100, lvl(pe(5) / 10 * 100, true), `Davon ${g1(lac)} g Milchzucker. Zugesetzter Zucker sollte unter 10 % der Kalorien bleiben (DGE, WHO). Hier ist aller Zucker gezählt, auch der aus Obst und Milch, der weniger problematisch ist.`),
      nutLine('Ballaststoffe', `${g1(fib)} g`, fib / 30 * 100, lvl(fib / 30 * 100), 'Mindestens 30 g am Tag (DGE).')));
  } else if (i === 1) {
    const prot = avg(1), ref = (ctx.refs[1] || [0])[0];
    let pp = 0; const aa = AA.map(() => 0);
    for (const [lab, p0] of Object.entries(d.src[1] || {})) { const sum = AA.reduce((a, [k]) => a + ((d.src[k] || {})[lab] || 0), 0); if (sum <= 0) continue; pp += p0; AA.forEach(([k], j) => aa[j] += (d.src[k] || {})[lab] || 0); }
    const sc = AA.map(([, nm, r], j) => ({ nm, pct: pp > 0 ? aa[j] * 1000 / pp / r * 100 : 0 })), min = sc.reduce((a, b) => b.pct < a.pct ? b : a, sc[0]);
    const cov = d.total[1] > 0 ? pp / d.total[1] * 100 : 0, score = Math.min(100, Math.round(min.pct));
    out.push(h('p', { class: 'slinfo', text: `Eiweiß ${days}: ${g1(prot)} g von ${fmtInt(ref)} g. Für die Qualität zählt, ob alle 9 Eiweißbausteine, die der Körper nicht selbst bilden kann, im richtigen Verhältnis dabei sind. Das misst der Aminosäure-Score der WHO. Die biologische Wertigkeit ist ein älteres Maß nach demselben Prinzip.` }));
    if (pp > 0) {
      out.push(secHead('Eiweißqualität', `${score} %`), h('div', { class: 'ln' },
        nutLine(score >= 100 ? 'Alle Bausteine ausreichend' : `Am knappsten: ${min.nm}`, `${score} %`, score, lvl(score), score >= 100 ? 'Dein Eiweiß enthält alle unentbehrlichen Bausteine in genug Menge. Gute Kombinationen wie Getreide mit Hülsenfrüchten oder Milchprodukte gleichen sich gegenseitig aus.' : (min.nm === 'Lysin' ? 'Lysin ist in Getreide knapp. Hülsenfrüchte, Milchprodukte, Eier, Fisch oder Fleisch gleichen das aus.' : min.nm === 'Methionin und Cystein' ? 'In Hülsenfrüchten knapp. Getreide, Nüsse, Eier oder Milchprodukte gleichen das aus.' : 'Mehr Abwechslung bei den Eiweißquellen gleicht das aus.'))),
        secHead('Die Bausteine'), h('div', { class: 'ln' }, ...sc.map(x => nutLine(x.nm, `${fmtInt(x.pct)} %`, x.pct, lvl(x.pct)))),
        h('div', { class: 'sheetnote', text: `100 % heißt: so viel, wie die WHO je Gramm Eiweiß empfiehlt. Messwerte zu den Bausteinen gibt es für ${fmtInt(cov)} % deines Eiweißes.` }));
    } else out.push(h('div', { class: 'sheetnote', text: 'Für deine Lebensmittel gibt es noch keine Messwerte zu den Eiweißbausteinen.' }));
    out.push(secHead('Woher'), h('div', { class: 'ln' }, nutLine('Die größten Quellen', '', null, null, topSrc(d, 1, 5) || '-')));
  }
  if (!{ 1: 1, 2: 1, 3: 1, 23: 1 }[i]) {
    const ref = ctx.refs[i] || REF[i] || [1, '', 'g'], unit = ref[2], val = avg(i), lim = LIMIT_KEYS.has(i), pct = val / ref[0] * 100;
    if (INFO[i]) out.push(h('p', { class: 'slinfo', text: INFO[i] }));
    out.push(secHead('Deine Werte', days), h('div', { class: 'ln' }, nutLine(lim ? 'Gegessen, höchstens' : 'Gegessen', `${nf(val)} / ${nf(ref[0])} ${unit}`, pct, lvl(pct, lim))));
    if (i === 9) out.push(h('div', { class: 'sheetnote dnote', text: 'Vitamin D bildet der Körper vor allem über Sonnenlicht, über das Essen kommt nur ein kleiner Teil.' }));
    if (i === 22) out.push(h('div', { class: 'sheetnote dnote', text: 'Jodsalz beim Kochen ist mitgezählt, wenn du es in deinen Angaben eingestellt hast.' }));
    const m = d.src[i] || {}, tot = Object.values(m).reduce((a, b) => a + b, 0);
    const srcs = Object.entries(m).filter(([, x]) => x >= tot * 0.03).sort((a, b) => b[1] - a[1]).slice(0, 6);
    if (srcs.length) out.push(secHead('Woher es bei dir kommt'), h('div', { class: 'ln' }, ...srcs.map(([k, x]) => lrow({}, h('span', { class: 'tx', text: k }), h('span', { class: 'n', text: fmtN(x / n, unit) })))));
    const good = !lim ? (GOOD_SRC[i] || []) : [];
    if (good.length) out.push(secHead('Viel davon in'), h('div', { class: 'ln' }, ...good.map(([g0]) => [g0, nutOf({ name: g0 })]).sort((a, b) => ((b[1] || [])[i] || 0) - ((a[1] || [])[i] || 0)).map(([g0, v]) => { return lrow({ class: 'lr slfood' }, h('span', { class: 'tx', text: g0 }), v ? h('span', { class: 'n', text: fmtN(v[i] || 0, unit) + ' in 100 g' }) : null, slAddBtn(g0)); })), h('div', { class: 'sheetnote', text: 'Der Wagen setzt es auf die Einkaufsliste.' }));
  }
  out.push(h('div', { class: 'sheetnote', text: 'Nährwerte: Bundeslebensmittelschlüssel 4.0, Max Rubner-Institut (CC BY 4.0), für einige Grundlebensmittel Kalorien und Makros aus USDA FoodData Central. Referenzwerte: DGE, EFSA, WHO.' }));
  openSheet({ 2: 'Fett', 23: 'Omega-3', 3: 'Kohlenhydrate', 1: 'Eiweiß' }[i] || (ctx.refs[i] || REF[i] || [0, 'Nährstoff'])[1], detailLayout(out, DETAIL.has(i) ? nutAnalysis(i, ctx) : []));
  if (ctx.back) sheetBack = ctx.back;
}
/* Detailseiten (Jakob, Dez. 2026): oben ein Kasten mit allen Werten auf einen Blick, darunter die Erklärungen,
   ganz unten „Genauer hingeschaut“ mit einer Auswertung. Text und Zahlen nicht mehr durcheinander. */
function detailLayout(out, analysis) {
  const box = h('div', { class: 'nbox' }), pre = [], expl = [], post = [];
  let label = null, inBox = false;
  const isSrc = e => e.classList.contains('sheetnote') && /Bundeslebensmittelschlüssel/.test(e.textContent);
  for (const el of out) {
    if (!el) continue;
    if (el.classList.contains('sh')) { label = el; continue; }
    const rows = el.classList.contains('ln') ? [...el.children] : null;
    if (rows && rows.some(r => r._x || r.classList.contains('tap'))) {
      const ex = [];
      if (label) box.append(h('div', { class: 'nbl' }, ...[...label.childNodes].map(c => c.cloneNode(true))));
      for (const r of rows) {
        if (!r._x) { box.append(r); continue; }
        const x = r._x; box.append(x.val || x.pct != null ? nutLine0(x.name, x.val, x.pct, x.st) : lrow({}, h('span', { class: 'tx', text: x.name })));
        if (x.sub) ex.push(h('div', { class: 'nex' }, h('b', { text: x.name }), h('p', { text: x.sub })));
      }
      if (ex.length) expl.push(...(label ? [h('div', { class: 'nexh', text: label.firstChild.textContent })] : []), ...ex);
      label = null; inBox = true; continue;
    }
    const part = label ? [label, el] : [el]; label = null;
    if (!inBox) pre.push(...part);
    else if (!post.length && el.classList.contains('sheetnote') && !isSrc(el)) expl.push(...part);
    else post.push(...part);
  }
  return [...pre.filter(e => e.classList.contains('slinfo') ? false : true), box.children.length ? box : null, ...pre.filter(e => e.classList.contains('slinfo')),
    expl.length ? h('div', { class: 'nexs' }, ...expl) : null,
    ...(analysis.length ? [secHead('Genauer hingeschaut'), h('div', { class: 'nan' }, ...analysis.map(t => h('p', { text: t })))] : []),
    ...post.filter(e => !isSrc(e)), ...post.filter(isSrc)];
}
// Tiefere Auswertung je Makro, feste Regeln mit Rechenbeispielen (keine KI)
function nutAnalysis(i, ctx) {
  const d = ctx.d, n = Math.max(1, d.n), avg = k => (d.total[k] || 0) / n, kcal = Math.max(1, avg(0)), pc = g => g * 9 / kcal * 100, out = [];
  const pf = profiles[me()] || {}, kg = +pf.weight || 0;
  if (i === 2 || i === 23) {
    const sfa = avg(6), mufa = avg(24), pufa = avg(25), n6 = avg(26), n3 = avg(23), ala = avg(27), ed = (avg(28) + avg(29)) * 1000;
    if (i === 2) {
      const top = [['einfach ungesättigte', mufa], ['gesättigte', sfa], ['mehrfach ungesättigte', pufa]].sort((a, b) => b[1] - a[1])[0];
      if (top[0] === 'einfach ungesättigte') out.push(`Bei dir überwiegen einfach ungesättigte Fette (${g1(mufa)} g). Das ist das Muster der Mittelmeerküche. Ersetzen sie gesättigte Fette, sinkt das LDL-Cholesterin, das als Hauptrisiko für Herz und Gefäße gilt.`);
      else if (top[0] === 'gesättigte') out.push(`Bei dir überwiegen gesättigte Fette (${g1(sfa)} g, ${g1(pc(sfa))} % der Kalorien). Sie heben das LDL-Cholesterin. Tauschst du 10 g Butter gegen 10 g Rapsöl, sinkt der Anteil um etwa ${g1(pc(4.5))} Prozentpunkte und du bekommst knapp 1 g Omega-3 dazu.`);
      else out.push(`Bei dir überwiegen mehrfach ungesättigte Fette (${g1(pufa)} g). Die sind gut fürs Cholesterin, solange Omega-6 nicht zu weit vorne liegt.`);
      if (pc(sfa) > 10) out.push(`Gesättigte Fette liegen bei ${g1(pc(sfa))} % statt höchstens 10 %. Größte Quellen bei dir: ${topSrc(d, 6) || '-'}. Hier lohnt sich ein Tausch am meisten.`);
    }
    const ratio = n3 > 0 ? n6 / n3 : null;
    if (ratio != null && ratio > 5) { const r2 = (n6 + 0.7) / (n3 + 2.7); out.push(`Omega-6 zu Omega-3 steht bei ${g1(ratio)} zu 1. Ein Teelöffel Leinöl (5 g) am Tag, etwa im Quark oder Salat, brächte das auf ${g1(r2)} zu 1. Ein besseres Verhältnis wirkt eher entzündungshemmend.`); }
    else if (ratio != null) out.push(`Omega-6 zu Omega-3 liegt bei ${g1(ratio)} zu 1, das ist im grünen Bereich.`);
    if (ed < 250) out.push(`EPA und DHA: ${fmtInt(ed)} mg am Tag statt etwa 250 mg. Eine Portion Lachs (150 g) pro Woche bringt im Schnitt rund 400 mg am Tag dazu. EPA und DHA senken die Blutfette (Triglyceride) und sind Baustein von Gehirn und Augen.${ala > 1 ? ' Dein pflanzliches ALA hilft nur wenig, weil der Körper davon unter 10 % umwandelt.' : ''}`);
    else out.push(`EPA und DHA: ${fmtInt(ed)} mg am Tag, das reicht. Gut für Herz, Blutfette, Gehirn und Augen.`);
  } else if (i === 3) {
    const carb = avg(3), fib = avg(4), sug = avg(5), need = 30 - fib;
    out.push(`Auf 10 g Kohlenhydrate kommen bei dir ${g1(carb > 0 ? fib / carb * 10 : 0)} g Ballaststoffe. Ab 1 g gilt die Mischung als hochwertig: Sie sättigt länger, der Blutzucker steigt langsamer und die Darmbakterien bekommen Futter.`);
    if (need > 3) out.push(`Bis 30 g Ballaststoffe fehlen dir etwa ${fmtInt(need)} g. Zum Beispiel: 150 g Linsen gekocht bringen rund 8 g, 2 Scheiben Vollkornbrot rund 6 g, 50 g Haferflocken rund 5 g.`);
    if (pc(sug) / 9 * 4 > 10) out.push(`Zucker macht ${fmtInt(sug * 4 / kcal * 100)} % deiner Kalorien aus. Größte Quellen: ${topSrc(d, 5) || '-'}. Obst und Milch zählen hier mit, sind aber weniger problematisch als Süßes und Säfte.`);
  } else if (i === 1) {
    const prot = avg(1), ref = (ctx.refs[1] || [0])[0];
    if (kg) out.push(`Das sind ${g1(prot / kg)} g Eiweiß je kg Körpergewicht. Für Muskelaufbau mit Krafttraining gelten 1,6 bis 2,2 g je kg als sinnvoll, ohne Sport reichen etwa 0,8 g.`);
    if (prot < ref) out.push(`Bis zu deinem Ziel fehlen etwa ${fmtInt(ref - prot)} g am Tag. Zum Beispiel: 250 g Magerquark bringen rund 30 g, 150 g Hähnchenbrust rund 35 g, ein Shake mit 30 g Whey rund 24 g.`);
    out.push('Besser verteilt als gebündelt: Etwa 30 bis 40 g pro Mahlzeit nutzt der Körper für den Muskelaufbau am besten, dazu am besten eine Portion nach dem Training.');
  }
  return out;
}
// Gruppenfarbe aus den Einzelfarben: gelb zählt 1, rot 2, geteilt durch die Anzahl.
// Beispiele bei 3 Werten: grün grün gelb oder grün grün rot = gelb, grün gelb rot = orange, zwei rot = rot.
function groupSt(rs) { const sc = rs.reduce((a, r) => a + (r.st === 'r' ? 2 : r.st === 'y' ? 1 : 0), 0) / Math.max(1, rs.length); return sc < 0.2 ? 'g' : sc < 0.75 ? 'y' : sc < 1.25 ? 'o' : 'r'; }
const worst = sts => sts.includes('r') ? 'r' : sts.includes('y') ? 'y' : 'g';
// Fett gut = genug ungesättigte Fette (etwa zwei Drittel des Fettbedarfs) und gesättigte höchstens 10 % der Kalorien
function fatQuality(d, refs) {
  const n = Math.max(1, d.n), kcal = Math.max(1, d.total[0] / n), fatRef = (refs[2] || [70])[0];
  const healthy = ((d.total[24] || 0) + (d.total[25] || 0)) / n, target = fatRef * 2 / 3, hp = Math.round(healthy / target * 100);
  const sfaPct = (d.total[6] || 0) / n * 9 / kcal * 100;
  const hSt = hp >= 80 ? 'g' : hp >= 50 ? 'y' : 'r', sfaSt = sfaPct <= 10 ? 'g' : sfaPct <= 12.5 ? 'y' : 'r';
  return { hp, healthy, target, sfaPct, hSt, sfaSt, st: worst([hSt, sfaSt]) };
}
// Gruppen-Kreis (Jakob, 3. Dez. 2026): von unten gefüllt wie ein Glas, Füllung = Anteil am Bedarf, in Logo-Rosa, keine Prozentzahl
let fcN = 0;
// Jede Nährstoff-Gruppe hat ihre eigene Farbe (Verlauf dunkel → hell), damit man sie auf einen Blick unterscheidet
const GCOL = { makro: ['#12A493', '#5CEBC4'], vit: ['#E08A2E', '#FFC876'], min: ['#3E7BE0', '#8CC4FF'], bal: ['#6FA83A', '#BCE27A'] };
function fillCircle(pct, gid) {
  const [c1, c2] = GCOL[gid] || GCOL.makro;
  const f = Math.max(0, Math.min(1, pct / 100)), y = (60 * (1 - f)).toFixed(1), id = 'fc' + (++fcN);
  return svgEl(`<svg class="fcirc" viewBox="0 0 60 60"><defs><clipPath id="${id}"><circle cx="30" cy="30" r="30"/></clipPath></defs><circle cx="30" cy="30" r="30" fill="#1C2C2A"/>${f > 0 ? `<linearGradient id="${id}g" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient><rect x="0" y="${y}" width="60" height="60" fill="url(#${id}g)" clip-path="url(#${id})"/>` : ''}</svg>`);
}
// Grauer Kasten wie auf Start, Überschrift innen
const sbx = (cls, ...kids) => h('div', { class: 'sbx sqb' + (cls ? ' ' + cls : '') }, ...kids);
const sbh = (title, ...right) => h('div', { class: 'sbh' }, h('span', { class: 'sbt', text: title }), ...right);
let nutOpen = null; // aufgeklappte Nährstoff-Gruppe (Antippen eines Kreises)
// Was die App schätzt, weil Angaben fehlen (Jakob, 3. Dez. 2026: nichts einfach raten, lieber fragen)
function guessList(pf) {
  const miss = [];
  if (!pf.sex) miss.push('Geschlecht'); if (!+pf.age) miss.push('Alter'); if (!+pf.height) miss.push('Größe'); if (!+pf.weight) miss.push('Gewicht');
  if (!+pf.bodyFat) miss.push('Körperfett'); if (!+pf.steps) miss.push('Schritte am Tag'); if (pf.sportH == null || pf.sportH === '') miss.push('Sport pro Woche');
  return miss;
}
function guessBanner(pf, name) {
  const miss = guessList(pf); let hide = 0; try { hide = +localStorage.getItem('ep_guess_' + name) || 0; } catch (e) { }
  if (!miss.length || hide > Date.now()) return null;
  const list = miss.length === 1 ? miss[0] : miss.slice(0, -1).join(', ') + ' und ' + miss[miss.length - 1];
  const el = sbx('gban',
    h('div', { class: 'gbt', text: 'Damit nichts geraten ist' }),
    h('p', { text: `Für deinen Bedarf fehlen noch ${list}. Bis dahin rechnet die App mit Durchschnittswerten.` }),
    h('div', { class: 'gbb' }, h('button', { class: 'wbtn', onclick: () => openProfileEdit(name, render) }, 'Jetzt eintragen'),
      h('button', { class: 'gbtn', onclick: () => { try { localStorage.setItem('ep_guess_' + name, String(Date.now() + 14 * 864e5)); } catch (e) { } el.remove(); } }, 'Später')));
  return el;
}
function nutStats(days, home, opts) {
  opts = opts || {};
  const name = me(), pf = profiles[name], after = opts.afterNut || [];
  const tog = () => opts.toggle ? h('button', { class: 'stog', onclick: e => { e.stopPropagation(); statNutDay = !statNutDay; statNutOff = 0; render(); } }, statNutDay ? statDayLbl() : opts.toggle) : null;
  const swipeWrap = els => { if (!opts.swipe) return els; const w = h('div', { class: 'stswipe' }, ...els); daySwipe(w, w, opts.swipe, opts.swipeFwd); return [w]; };
  if (!pf) return [sbx('', sbh('Essen'), lrow({ class: 'lr tap', onclick: () => openProfileEdit(name, render) }, h('span', { class: 'tx', text: 'Angaben machen, damit dein Bedarf berechnet wird' }), h('span', { class: 'chev', text: '›' }))), ...after];
  const d = rangeData(name, days), refs = allRefs(needsOf(pf)), one = days.length === 1, isToday = one && days[0] === today();
  const guess = opts.guess ? guessBanner(pf, name) : null;
  if (!d.n) return [...swipeWrap([sbx('', sbh('Kalorien', tog()), lrow({ class: 'lr tap', onclick: () => openDiary(name, days[days.length - 1], home ? () => { render(); home(); } : render) }, h('span', { class: 'tx dim', text: 'Noch nichts gegessen eingetragen' }), h('span', { class: 'chev', text: '›' })))]), guess, ...after];
  const rows = {};
  for (const [, keys] of NUT_GROUPS) for (const i of keys) if (refs[i]) {
    const [ref, nm, unit] = refs[i], v = d.total[i] / d.n, pct = Math.round(v / ref * 100);
    rows[i] = { i, nm, unit, v, ref, pct, st: lvl(pct, LIMIT_KEYS.has(i)) };
  }
  const k = rows[0];
  const avgWord = statRange === 'month' ? 'Monatsschnitt' : statRange === 'year' ? 'Jahresschnitt' : 'Wochenschnitt';
  const fq = fatQuality(d, refs);
  if (rows[1]) rows[1].st = rows[1].pct >= 90 ? 'g' : rows[1].pct >= 70 ? 'y' : 'r';
  if (rows[2]) rows[2] = { ...rows[2], st: fq.st, pct: fq.hp, bar: rows[2].v / rows[2].ref * 100 };
  if (rows[3]) rows[3].st = 'n';
  const grp = keys => keys.map(i => rows[i]).filter(Boolean);
  const vit = NUT_GROUPS.find(g => g[0] === 'Vitamine')[1], min = NUT_GROUPS.find(g => g[0] === 'Mineralstoffe')[1];
  const ctx = { d, refs, home };
  // Kalorien: Antippen = bei einem Tag Gegessenes ändern, sonst Infos zum Bedarf
  const kcal = h('div', { class: 'skc tap', onclick: one ? () => openDiary(name, days[0], home ? () => { render(); home(); } : render) : () => openKcalInfo(days) },
    h('div', { class: 'skcv' }, h('b', { text: de(k.v) }), h('span', { text: ` / ${de(k.ref)} kcal` }), h('span', { class: 'chev', text: '›' })),
    h('div', { class: 'pbar' }, h('i', { style: `width:${Math.min(100, k.pct)}%` })));
  // Kreise: Antippen klappt die Liste darunter auf (kein eigenes Fenster mehr), nochmal tippen klappt zu
  const G = [['makro', 'Makros', grp([1, 2, 3])], ['vit', 'Vitamine', grp(vit)], ['min', 'Mineralien', grp(min)], ['bal', 'Ballast, Omega‑3', grp([4, 23])]].filter(g => g[2].length);
  const acc = h('div', { class: 'nacc' });
  const circ = h('div', { class: 'fcs' });
  const show = () => {
    [...circ.children].forEach(c => c.classList.toggle('on', c.dataset.id === nutOpen));
    const g = G.find(x => x[0] === nutOpen);
    acc.className = 'nacc g-' + (nutOpen || ''); acc.replaceChildren(...(g ? [h('div', { class: 'ln' }, ...nutRowsList(g[2], ctx))] : []));
  };
  for (const [id, title, rs] of G) {
    const scored = rs.filter(r => r.st !== 'n'), use = scored.length ? scored : rs;
    const pct = Math.round(use.reduce((a, r) => a + Math.min(100, r.pct), 0) / use.length);
    circ.append(h('button', { class: 'fci', 'data-id': id, 'aria-label': `${title}, ${pct} Prozent`, onclick: () => { nutOpen = nutOpen === id ? null : id; show(); } }, fillCircle(pct, id), h('span', { text: title })));
  }
  show();
  const head = sbh('Kalorien', opts.toggle ? tog() : one ? null : h('span', { class: 'sbm', text: avgWord }));
  const main = sbx('snut', head, kcal, h('div', { class: 'sbt2', text: 'Nährstoffe' }), circ, acc);
  // Nicht zu viel: als Zeilen mit echter Menge, kein Kreis (Jakob: ein Kreis ergibt dafür keinen Sinn)
  const lim = grp([7, 5, 6]);
  const limBox = lim.length ? sbx('slim', sbh('Nicht zu viel'), h('div', { class: 'ln' }, ...nutRowsList(lim, ctx).map((r, j) => { if (lim[j].pct > 100) r.classList.add('over'); return r; }))) : null;
  const out = [...swipeWrap([main, limBox].filter(Boolean)), guess];
  out.push(...after);
  if (!opts.noMore) {
    const c = suppCheck(name), n = suppCount(c);
    out.push(sbx('smore', lrow({ class: 'lr tap', onclick: () => { openSuppCheck(); if (home) sheetBack = home; } }, h('span', { class: 'tx', text: 'Supplemente' }), h('span', { class: 'n', text: n ? (n === 1 ? '1 Hinweis' : `${n} Hinweise`) : 'passt' }), h('span', { class: 'chev', text: '›' }))));
  }
  return out.filter(Boolean);
}
// Statistik oben (Jakob, 3. Dez. 2026): Schlaf und Training klein nebeneinander als graue Kästen, Balken in Logo-Rosa
function barGroups(days) {
  if (statRange === 'year') { const by = {}; days.forEach(d => { const k = d.slice(0, 7); (by[k] = by[k] || []).push(d); }); return Object.keys(by).sort().slice(-12).map(k => ({ lbl: MON[+k.slice(5) - 1][0], days: by[k] })); }
  return days.map((d, i) => ({ lbl: statRange === 'week' ? WD[(parseYmd(d).getDay() + 6) % 7].slice(0, 1) : '', days: [d] }));
}
function statTile(dom, label, val, sub, vals, max, texts, fn, line) {
  const y = m => Math.max(3, m / max * 46);
  const sv = h('span', { class: 'sv', text: val || '–' }), ss = h('span', { class: 'ssub', text: sub || '' });
  const groups = vals.groups;
  const bars = h('div', { class: 'mbars' + (groups.length > 12 ? ' thin' : '') },
    line != null ? h('i', { class: 'mline', style: `bottom:${(y(line) + 14).toFixed(0)}px` }) : null,
    ...groups.map((g, k) => h('div', {}, h('b', { style: `height:${vals.v[k] ? y(vals.v[k]) : 0}px` }), h('span', { text: g.lbl }))));
  const tile = h('div', { class: 'sttile sqb dom-' + dom, onclick: fn }, h('div', { class: 'stth' }, h('span', { class: 'stl1' }, dic(dom), label), h('span', { class: 'chev', text: '›' })), sv, ss, bars);
  // gedrückt halten und fahren: Wert des Balkens oben im Kasten
  const cols = () => [...bars.children].filter(c => c.tagName === 'DIV');
  let t = 0, on = false, used = false, x0 = 0, y0 = 0; const def = [sv.textContent, ss.textContent];
  const pick = x => { const cs = cols(); const k = cs.findIndex(c => { const r = c.getBoundingClientRect(); return x >= r.left - 2 && x <= r.right + 2; }); if (k < 0) return; bars.classList.add('scrub'); cs.forEach((c, i) => c.classList.toggle('sel', i === k)); sv.textContent = texts[k][0]; ss.textContent = texts[k][1]; };
  const end = () => { clearTimeout(t); if (on) { on = false; bars.classList.remove('scrub'); cols().forEach(c => c.classList.remove('sel')); sv.textContent = def[0]; ss.textContent = def[1]; } };
  bars.addEventListener('touchstart', e => { const p = e.touches[0]; x0 = p.clientX; y0 = p.clientY; used = false; clearTimeout(t); t = setTimeout(() => { on = used = true; pick(x0); }, 220); }, { passive: true });
  bars.addEventListener('touchmove', e => { const p = e.touches[0]; if (on) { e.preventDefault(); pick(p.clientX); } else if (Math.abs(p.clientX - x0) > 8 || Math.abs(p.clientY - y0) > 8) clearTimeout(t); }, { passive: false });
  bars.addEventListener('touchend', end); bars.addEventListener('touchcancel', end); bars.addEventListener('contextmenu', e => e.preventDefault());
  tile.addEventListener('click', e => { if (used) { used = false; e.stopPropagation(); e.preventDefault(); } }, true);
  return tile;
}
const shortHm = m => m < 60 ? `${Math.round(m)} min` : `${Math.floor(m / 60)} h ${pad(Math.round(m % 60))}`;
function barWhen(g) { const d = parseYmd(g.days[0]); return g.days.length > 1 ? MON[d.getMonth()] : `${WD[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MON[d.getMonth()].slice(0, 3)}.`; }
function sleepTile(days) {
  const groups = barGroups(days);
  const avgOf = ds => { const v = ds.map(d => sleepMinutes(sleepOf(d))).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; };
  const v = groups.map(g => avgOf(g.days)), all = v.filter(x => x != null), avg = all.length ? avgOf(days) : null;
  const texts = groups.map((g, k) => { if (v[k] == null) return ['–', barWhen(g)]; const e = g.days.length === 1 ? sleepOf(g.days[0]) : null; return [shortHm(v[k]), e && e.bed && e.wake ? `${barWhen(g).split(',')[0]}, ${e.bed} bis ${e.wake}` : barWhen(g)]; });
  return statTile('schlaf', 'Schlaf', avg != null ? shortHm(avg) : '', avg != null ? (days.length === 1 ? '' : 'im Schnitt') : 'nichts eingetragen', { groups, v }, Math.max(600, ...all), texts, () => openSleepInfo(days), 480);
}
function trainTile(days) {
  const groups = barGroups(days), v = groups.map(g => g.days.reduce((a, d) => a + trainMin(d), 0)), total = v.reduce((a, b) => a + b, 0);
  const texts = groups.map((g, k) => [v[k] ? shortHm(v[k]) : '–', barWhen(g)]);
  return statTile('train', 'Training', total ? shortHm(total / days.length) : '', total ? 'am Tag im Schnitt' : 'nichts eingetragen', { groups, v }, Math.max(60, ...v), texts, () => openTrainInfo(days));
}
// Nährwerte eines Tages als eigenes Fenster: Pfeile blättern durch die Tage, Unterseiten führen per Wischen hierher zurück
function openDayNut(off = 0, back, enter) {
  const ds = ymd(addDays(new Date(), -off)), home = () => openDayNut(off, back);
  if (!BLSNAME) loadBls().then(() => { if ($('#ov').classList.contains('on') && $('#sheet').querySelector('.dnav')) home(); }).catch(() => { });
  const body = h('div', { class: 'dnbody' }, ...nutStats([ds], home));
  // dir 1 = ein Tag zurück (kommt von links), -1 = ein Tag vor (kommt von rechts)
  const go = dir => { const n = off + dir; if (n < 0) return; body.style.transition = 'transform .16s ease-in, opacity .16s'; body.style.transform = `translate3d(${dir * 60}px,0,0)`; body.style.opacity = '0'; setTimeout(() => openDayNut(n, back, dir), 150); };
  const nav = dayStrip(ds, d => { const n = Math.round((parseYmd(today()) - parseYmd(d)) / 864e5); openDayNut(n, back); }, d => dayIntake(me(), d).logged); nav.classList.add('dnav');
  const wrap = h('div', { class: 'dnswipe' }, nav, body);
  // Mit dem Finger zwischen den Tagen wischen: nach rechts = Tag davor, nach links = Tag danach
  let x0 = 0, y0 = 0, dx = 0, mode = null;
  wrap.addEventListener('touchstart', e => { if (e.touches.length > 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = 'maybe'; }, { passive: true });
  wrap.addEventListener('touchmove', e => {
    if (!mode) return; dx = e.touches[0].clientX - x0; const dy = e.touches[0].clientY - y0;
    if (mode === 'maybe') { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) mode = 'h'; else if (Math.abs(dy) > 8) { mode = null; return; } else return; }
    e.preventDefault(); e.stopPropagation();
    const d = dx < 0 && off === 0 ? dx / 4 : dx;
    body.style.transition = 'none'; body.style.transform = `translate3d(${d}px,0,0)`; body.style.opacity = String(Math.max(0.35, 1 - Math.abs(d) / 450));
  }, { passive: false });
  wrap.addEventListener('touchend', () => {
    const m = mode; mode = null; if (m !== 'h') return;
    if (dx > 60) go(1); else if (dx < -60 && off > 0) go(-1);
    else { body.style.transition = 'transform .25s, opacity .25s'; body.style.transform = ''; body.style.opacity = ''; }
  }, { passive: true });
  openSheet('Nährwerte', [wrap]); $('#sheet').classList.add('fixh');
  if (back) sheetBack = back;
  if (enter) { body.style.transform = `translate3d(${-enter * 60}px,0,0)`; body.style.opacity = '0'; requestAnimationFrame(() => requestAnimationFrame(() => { body.style.transition = 'transform .2s ease-out, opacity .2s'; body.style.transform = ''; body.style.opacity = ''; })); }
}

/* ---- Infos zu Schlaf, Training und Kalorien (Antippen in der Statistik) ---- */
const shortDate = ds => { const d = parseYmd(ds); return `${WD[(d.getDay() + 6) % 7]}, ${d.getDate()}. ${MON[d.getMonth()].slice(0, 3)}`; };
const clock = m => { m = ((Math.round(m) % 1440) + 1440) % 1440; return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`; };
const tapRow = (el, fn) => { el.classList.add('tap'); el.onclick = fn; el.append(h('span', { class: 'chev', text: '›' })); return el; };
function rangeWord(days) { return days.length <= 7 ? 'in den letzten 7 Tagen' : days.length <= 31 ? 'in den letzten 30 Tagen' : 'in den letzten 12 Monaten'; }
function openSleepInfo(days) {
  const me0 = () => openSleepInfo(days);
  const nights = days.map(d => ({ d, s: sleepOf(d), m: sleepMinutes(sleepOf(d)) })).filter(x => x.m != null);
  const out = [];
  if (!nights.length) {
    out.push(h('p', { class: 'slinfo', text: `Noch keine Nacht ${rangeWord(days)} eingetragen.` }));
  } else {
    const n = nights.length, avg = nights.reduce((a, x) => a + x.m, 0) / n;
    const bedM = nights.map(x => { const b = toMin(x.s.bed); return b < 720 ? b + 1440 : b; }), wakeM = nights.map(x => toMin(x.s.wake));
    const mean = a => a.reduce((p, q) => p + q, 0) / a.length, sd = a => { const m = mean(a); return Math.sqrt(mean(a.map(x => (x - m) * (x - m)))); };
    const bedSd = sd(bedM), enough = nights.filter(x => x.m >= 420).length;
    const avgSt = avg >= 420 ? 'g' : avg >= 360 ? 'y' : 'r', regSt = bedSd <= 30 ? 'g' : bedSd <= 60 ? 'y' : 'r';
    out.push(h('p', { class: 'slinfo', text: 'Erwachsene brauchen meist 7 bis 9 Stunden Schlaf. Fast genauso wichtig ist, ungefähr zur gleichen Zeit ins Bett zu gehen: Schwankt die Zeit von Tag zu Tag um mehr als eine Stunde, wirkt das auf den Körper wie ein kleiner Jetlag.' }));
    out.push(secHead('Überblick', n === 1 ? '1 Nacht eingetragen' : `${n} Nächte eingetragen`), h('div', { class: 'ln' },
      nutLine('Im Schnitt', hm(avg), Math.min(100, avg / 480 * 100), avgSt, avg >= 420 ? 'Im empfohlenen Bereich.' : `Etwa ${hm(Math.max(0, 420 - avg))} unter den empfohlenen 7 Stunden.`),
      nutLine('Nächte mit 7 h oder mehr', `${enough} von ${n}`, enough / n * 100, enough / n >= 0.8 ? 'g' : enough / n >= 0.5 ? 'y' : 'r', null),
      nutLine('Eingeschlafen', `um ${clock(mean(bedM))}`, null, null, 'Uhrzeit im Schnitt.'),
      nutLine('Aufgewacht', `um ${clock(mean(wakeM))}`, null, null, 'Uhrzeit im Schnitt.'),
      n >= 3 ? nutLine('Gleichmäßigkeit', `± ${Math.round(bedSd)} min`, Math.min(100, Math.max(5, 100 - (bedSd - 30) * 1.2)), regSt, 'So stark schwankt die Zeit, zu der du einschläfst. Bis 30 Minuten ist gut, über eine Stunde bringt den Rhythmus durcheinander.') : null));
    out.push(secHead('Nächte'), h('div', { class: 'ln' }, ...nights.slice().reverse().slice(0, 31).map(x =>
      lrow({ class: 'lr col tap', onclick: () => { openSleep(x.d); sheetBack = me0; } }, h('div', { class: 'top' }, h('span', { class: 'tx', text: shortDate(x.d) }), h('span', { class: 'n', text: hm(x.m) }), h('span', { class: 'mb ' + (x.m >= 420 ? 'g' : x.m >= 360 ? 'y' : 'r') }, h('i', { style: `width:${Math.min(100, x.m / 480 * 100)}%` })), h('span', { class: 'chev', text: '›' })), h('div', { class: 'sub', text: `${x.s.bed} bis ${x.s.wake}` })))));
  }
  out.push(h('div', { class: 'links' }, h('button', { onclick: () => { openSleep(); sheetBack = me0; } }, 'Nacht eintragen')));
  openSheet('Schlaf', out);
}
function openTrainInfo(days) {
  const me0 = () => openTrainInfo(days);
  const list = days.flatMap(d => trainOf(d).map(x => ({ ...x, d }))), weeks = Math.max(1, days.length / 7);
  const out = [h('p', { class: 'slinfo', text: 'Die WHO empfiehlt pro Woche mindestens 150 Minuten Ausdauer bei mittlerer Anstrengung (z. B. zügiges Radfahren) oder 75 Minuten bei hoher Anstrengung (z. B. Laufen), dazu an mindestens 2 Tagen Krafttraining.' })];
  if (list.length) {
    const ausd = list.filter(x => !isStrength(x.kind)).reduce((a, x) => a + (x.min || 0), 0) / weeks;
    const kraftDays = new Set(list.filter(x => isStrength(x.kind)).map(x => x.d)).size / weeks;
    const st = p => p >= 100 ? 'g' : p >= 50 ? 'y' : 'r', pa = ausd / 150 * 100, pk = kraftDays / 2 * 100;
    out.push(secHead('Pro Woche', weeks > 1 ? 'im Schnitt' : null), h('div', { class: 'ln' },
      nutLine('Ausdauer und Sonstiges', `${de(ausd)} von 150 min`, Math.min(100, pa), st(pa), null),
      nutLine('Tage mit Krafttraining', `${de(kraftDays, 1)} von 2`, Math.min(100, pk), st(pk), null)));
    out.push(secHead('Einheiten'), h('div', { class: 'ln' }, ...list.slice().reverse().slice(0, 40).map(x =>
      tapRow(lrow({}, h('span', { class: 'tx', text: shortDate(x.d) }), h('span', { class: 'n', text: `${x.min} min ${trainLbl(x.kind)}` })), () => { openTraining(x.d); sheetBack = me0; }))));
  } else out.push(h('p', { class: 'slinfo', text: `Noch kein Training ${rangeWord(days)} eingetragen.` }));
  out.push(h('div', { class: 'links' }, h('button', { onclick: () => { openTraining(); sheetBack = me0; } }, 'Training eintragen')));
  openSheet('Training', out);
}
function openKcalInfo(days) {
  const name = me(), pf = profiles[name]; if (!pf) return;
  const me0 = () => openKcalInfo(days), nd = needsOf(pf), out = [];
  out.push(h('p', { class: 'slinfo', text: 'Dein Kalorienbedarf ist eine Schätzung. Er entsteht in drei Schritten: was dein Körper in Ruhe verbraucht, mal wie aktiv du bist, dann angepasst an dein Ziel.' }));
  out.push(secHead('So entsteht dein Bedarf'), h('div', { class: 'ln' },
    nutLine('Grundumsatz', `${de(nd.bmr)} kcal`, null, null, nd.bfUsed ? 'Was dein Körper in völliger Ruhe am Tag verbraucht, berechnet aus Gewicht und Körperfett (Katch-McArdle-Formel).' : 'Was dein Körper in völliger Ruhe am Tag verbraucht, berechnet aus Größe, Gewicht, Alter und Geschlecht (Mifflin-St-Jeor-Formel).'),
    nutLine('Aktivität', `mal ${de(nd.pal, 2)}`, null, null, 'Alltag, Schritte und Sport aus deinen Angaben. 1,4 heißt fast nur Sitzen, 1,6 bis 1,7 normal aktiv, ab 1,8 sehr aktiv.'),
    nutLine('Gesamtumsatz', `${de(nd.tdee)} kcal`, null, null, 'So viel verbrauchst du an einem normalen Tag.'),
    nd.goalAdj ? nutLine(nd.goalAdj < 0 ? 'Zum Abnehmen' : 'Zum Zunehmen', `${nd.goalAdj < 0 ? '−' : '+'} ${de(Math.abs(nd.goalAdj))} kcal`, null, null, '1 kg Körperfett entspricht etwa 7.700 kcal. Daraus ergibt sich, wie viel pro Tag weniger oder mehr nötig ist.') : null,
    nd.extra ? nutLine('Schwangerschaft/Stillzeit', `+ ${de(nd.extra)} kcal`, null, null, null) : null,
    lrow({}, h('span', { class: 'tx strong', text: 'Dein Bedarf' }), h('span', { class: 'n', text: `${de(nd.kcal)} kcal` }))));
  const ref = nd.kcal, rows = days.slice().reverse().map(ds => ({ ds, d: dayIntake(name, ds) })).filter((x, i) => days.length <= 31 || x.d.logged).slice(0, 60);
  out.push(secHead('Einzelne Tage'), h('div', { class: 'ln' }, ...rows.map(({ ds, d }) => {
    const off = Math.round((parseYmd(today()) - parseYmd(ds)) / 864e5), k = d.logged ? d.tot[0] : null, p = k == null ? 0 : k / ref * 100;
    return tapRow(lrow({}, h('span', { class: 'tx', text: off === 0 ? 'Heute' : off === 1 ? 'Gestern' : shortDate(ds) }), h('span', { class: 'n', text: k == null ? 'nichts eingetragen' : `${de(k)} kcal` }), k == null ? null : h('span', { class: 'mb ' + (p >= 90 && p <= 110 ? 'g' : p >= 75 && p <= 125 ? 'y' : 'r') }, h('i', { style: `width:${Math.min(100, p)}%` }))), () => openDayNut(off, me0));
  })));
  out.push(h('div', { class: 'links' }, h('button', { onclick: () => openProfileEdit(name, me0) }, 'Angaben ändern')));
  openSheet('Kalorien', out);
}
let statNutDay = false, statNutOff = 0;
const statDayLbl = () => statNutOff === 0 ? 'Heute' : statNutOff === 1 ? 'Gestern' : shortDate(ymd(addDays(new Date(), -statNutOff)));
// Seitlich wischen: nach rechts = Tag davor (dir 1), nach links = Tag danach (dir -1)
function daySwipe(wrap, body, go, canFwd) {
  let x0 = 0, y0 = 0, dx = 0, mode = null;
  wrap.addEventListener('touchstart', e => { if (e.touches.length > 1) return; x0 = e.touches[0].clientX; y0 = e.touches[0].clientY; dx = 0; mode = 'maybe'; }, { passive: true });
  wrap.addEventListener('touchmove', e => {
    if (!mode) return; dx = e.touches[0].clientX - x0; const dy = e.touches[0].clientY - y0;
    if (mode === 'maybe') { if (Math.abs(dx) > 10 && Math.abs(dx) > Math.abs(dy) * 1.3) mode = 'h'; else if (Math.abs(dy) > 8) { mode = null; return; } else return; }
    e.preventDefault(); e.stopPropagation();
    const d = dx < 0 && !canFwd() ? dx / 4 : dx;
    body.style.transition = 'none'; body.style.transform = `translate3d(${d}px,0,0)`; body.style.opacity = String(Math.max(0.35, 1 - Math.abs(d) / 450));
  }, { passive: false });
  wrap.addEventListener('touchend', () => {
    const m = mode; mode = null; if (m !== 'h') return;
    const back = () => { body.style.transition = 'transform .25s, opacity .25s'; body.style.transform = ''; body.style.opacity = ''; };
    const dir = dx > 60 ? 1 : dx < -60 && canFwd() ? -1 : 0; if (!dir) return back();
    body.style.transition = 'transform .16s ease-in, opacity .16s'; body.style.transform = `translate3d(${dir * 60}px,0,0)`; body.style.opacity = '0';
    setTimeout(() => go(dir), 150);
  }, { passive: true });
}
function statSwipe(dir) {
  statNutOff = Math.max(0, statNutOff + dir); render();
  const w = document.querySelector('#main .stswipe'); if (!w) return;
  w.style.transform = `translate3d(${-dir * 60}px,0,0)`; w.style.opacity = '0';
  requestAnimationFrame(() => requestAnimationFrame(() => { w.style.transition = 'transform .2s ease-out, opacity .2s'; w.style.transform = ''; w.style.opacity = ''; }));
}
PAGES.stat = function () {
  if (statRange === 'day') statRange = 'week'; if (!BLSNAME) loadBls().then(() => { if (tab === 'stat') render(); }).catch(() => { });
  const days = statDays(), wg = weightChart(days), gl = goalStats(days);
  return h('div', { class: 'pg statc' }, h('div', { class: 'sttiles' }, sleepTile(days), trainTile(days)),
    ...nutStats(statNutDay ? [ymd(addDays(new Date(), -statNutOff))] : days, null, { guess: true, afterNut: [sbx('swg dom-gew', ...wg)], swipe: statNutDay ? statSwipe : null, swipeFwd: () => statNutOff > 0, toggle: statRange === 'month' ? 'Monatsschnitt' : statRange === 'year' ? 'Jahresschnitt' : 'Wochenschnitt' }),
    gl.length ? sbx('sgoal', ...gl) : null);
};
