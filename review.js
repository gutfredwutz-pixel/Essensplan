/* ---------- Wochenreview ----------
   Einmal pro Woche ca. 20 Minuten: was geschafft, was gut lief, was Energie gekostet hat, was als Nächstes kommt.
   Sammlung `reviews`, Doc `<person>_<Montag der Woche>`: who, week, geschafft, beweis, lernen, idee, eins, prios, energie (1–10), antrieb, done.
   Erinnerung je Person im Profil: review = { on, day (0 = Sonntag … 6 = Samstag), time 'HH:MM' }.
   Die Mitteilung schickt die Funktion `push` (plan → Wochenreview), wenn das Review der Woche noch leer ist. */
let reviews = [];
const RV_Q = [
  ['geschafft', 'Was habe ich diese Woche geschafft?', 'Drei Punkte reichen'],
  ['beweis', 'Was zeigt, dass ich etwas gut gemacht habe?', 'Feedback oder Taten von anderen, z. B. „hat mir Projekt X gegeben“'],
  ['lernen', 'Was hat Energie gefressen, und was lerne ich daraus?', 'Nüchtern, ohne „ich bin so dumm“'],
  ['idee', 'Ideen-Parkplatz: Welche Idee plane ich ein?', 'Eine Idee, der Rest darf warten'],
  ['eins', 'Nächste Woche: die eine wichtigste Sache', 'Das Wichtigste zuerst'],
  ['prios', 'Dazu höchstens drei weitere Prioritäten', 'Eine pro Zeile'],
];
const RV_DAYS = [[1, 'Mo'], [2, 'Di'], [3, 'Mi'], [4, 'Do'], [5, 'Fr'], [6, 'Sa'], [0, 'So']];
const RV_TEXT = ['geschafft', 'beweis', 'lernen', 'idee', 'eins', 'prios', 'antrieb'];

// Welche Woche gerade dran ist: Montag und Dienstag noch die vergangene, ab Mittwoch die laufende (gleiche Regel wie in der Funktion push)
function reviewWeek(d) { d = d || new Date(); const wd = d.getDay(); return ymd(monday(addDays(d, wd === 1 || wd === 2 ? -7 : 0))); }
const reviewOf = (week, who) => reviews.find(x => x.who === (who || me()) && x.week === week);
const reviewDone = r => !!r && RV_TEXT.some(k => (r[k] || '').trim());
function reviewCfg(who) { const r = (profiles[who || me()] || {}).review; return r && typeof r === 'object' ? r : null; }
// Fällig: Der letzte Review-Termin (Tag + Uhrzeit) ist höchstens 3 Tage her und die Woche dazu ist noch leer
function reviewDue() {
  const c = reviewCfg(); if (!c || !c.on) return null;
  const now = new Date(), m = /^(\d{1,2}):(\d{2})/.exec(c.time || '19:00') || [0, 19, 0];
  const last = dayOnly(now); last.setDate(last.getDate() - ((now.getDay() - c.day + 7) % 7)); last.setHours(+m[1], +m[2], 0, 0);
  if (last > now) last.setDate(last.getDate() - 7);
  if (now - last > 3 * 864e5) return null;
  const wk = reviewWeek(last);
  return reviewDone(reviewOf(wk)) ? null : wk;
}
function saveReviewCfg(c) { const name = me(); profiles[name] = Object.assign({}, profiles[name], { review: c }); db.collection('profiles').doc(name).update({ review: c }); }

function openReview(week0) {
  let week = week0 || reviewWeek();
  // Beim ersten Öffnen Erinnerung einschalten (Sonntag 19 Uhr), danach entscheidet die Person selbst
  if (!reviewCfg() && db && profiles[me()]) saveReviewCfg({ on: true, day: 0, time: '19:00' });
  const draw = () => {
    const id = `${slug(me())}_${week}`;
    const r = Object.assign({ who: me(), week }, reviewOf(week));
    let tmr = 0;
    const save = () => {
      r.done = reviewDone(r); r.updated = Date.now();
      const i = reviews.findIndex(x => x.who === r.who && x.week === week); if (i >= 0) reviews[i] = Object.assign({ id }, r); else reviews.push(Object.assign({ id }, r));
      db.collection('reviews').doc(id).set(r).then(() => render()).catch(() => toast('Nicht gespeichert, keine Verbindung'));
    };
    const field = ([k, l, ph]) => {
      const ta = h('textarea', { class: 'nwtime bfin rvin', rows: '1', placeholder: ph });
      ta.value = r[k] || '';
      const grow = () => { ta.style.height = 'auto'; ta.style.height = ta.scrollHeight + 'px'; };
      ta.addEventListener('input', () => { r[k] = ta.value; grow(); clearTimeout(tmr); tmr = setTimeout(save, 500); });
      ta.addEventListener('blur', () => { clearTimeout(tmr); if ((reviewOf(week) || {})[k] !== r[k]) save(); });
      requestAnimationFrame(grow);
      return h('label', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: l }), ta);
    };
    const up = part => { Object.assign(r, part); save(); const sc = $('#sheet').scrollTop; draw(); $('#sheet').scrollTop = sc; };
    const nextMon = ymd(addDays(parseYmd(week), 7)), thisMon = ymd(monday(new Date()));
    const todoDate = nextMon < today() ? today() : nextMon;
    const hasTodo = r.eins && todos.some(x => x.who === me() && !x.repeat && (x.text || '').trim() === cap(r.eins.trim()));
    const end = addDays(parseYmd(week), 6), w0 = parseYmd(week);
    const label = `${w0.getDate()}.${w0.getMonth() !== end.getMonth() ? ' ' + MON[w0.getMonth()].slice(0, 3) + '.' : ''} bis ${end.getDate()}. ${MON[end.getMonth()].slice(0, 3)}.`;
    const c = reviewCfg() || { on: false, day: 0, time: '19:00' };
    const ti = h('input', { type: 'time', class: 'nwtime', value: c.time || '19:00', onchange: e => { saveReviewCfg(Object.assign({}, c, { time: e.target.value || '19:00', on: true })); draw(); } });
    const energy = n => h('button', { class: r.energie === n ? 'on' : '', onclick: () => up({ energie: r.energie === n ? 0 : n }) }, String(n));
    const prev = reviews.filter(x => x.who === me() && x.week < week && reviewDone(x)).sort((a, b) => a.week < b.week ? 1 : -1)[0];
    openSheet('Wochenreview', [h('div', { class: 'nw bf rv' },
      h('div', { class: 'pnav' },
        h('button', { class: 'ib', 'aria-label': 'Woche davor', onclick: () => { week = ymd(addDays(parseYmd(week), -7)); draw(); } }, ic('chevron-left')),
        h('div', { text: label }),
        h('button', { class: 'ib' + (week >= thisMon ? ' off' : ''), 'aria-label': 'Woche danach', onclick: () => { if (week < thisMon) { week = ymd(addDays(parseYmd(week), 7)); draw(); } } }, ic('chevron-right'))),
      prev && prev.eins && week > prev.week ? h('div', { class: 'rvlast' }, h('div', { class: 'nwlbl', text: 'Letztes Mal vorgenommen' }), h('div', { class: 'rvlt', text: prev.eins })) : null,
      h('div', { class: 'nwbody' },
        ...RV_Q.slice(0, 5).map(field),
        r.eins && r.eins.trim() && !hasTodo ? h('button', { class: 'bflink rvtodo', onclick: () => { addTodo(cap(r.eins.trim()), todoDate); toast('Als To-do für ' + (todoDate === today() ? 'heute' : shortDate(todoDate)) + ' angelegt'); draw(); } }, 'Als To-do anlegen ›') : null,
        field(RV_Q[5]),
        h('div', { class: 'nwsec' }, h('div', { class: 'bfhd' }, h('span', { class: 'nwlbl', text: 'Energie diese Woche' }), h('span', { class: 'bfe', text: '1 leer / 10 voll' })),
          h('div', { class: 'bfsc rvsc' }, h('div', { class: 'nwopts' }, ...[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(energy)))),
        field(['antrieb', 'Wo habe ich mich nur über Bestätigung angetrieben?', 'Ehrlich, nur für dich']),
        h('div', { class: 'plsep' }),
        h('div', { class: 'nwsec' }, h('div', { class: 'nwlbl', text: 'Erinnerung' }),
          h('div', { class: 'nwopts rvdays' }, h('button', { class: c.on ? '' : 'on', onclick: () => { saveReviewCfg(Object.assign({}, c, { on: false })); draw(); } }, 'Aus'),
            ...RV_DAYS.map(([d, l]) => h('button', { class: c.on && c.day === d ? 'on' : '', onclick: () => { saveReviewCfg(Object.assign({}, c, { on: true, day: d })); draw(); } }, l)))),
        c.on ? h('label', { class: 'nwsec nwrow' }, h('div', { class: 'nwlbl', text: 'Uhrzeit' }), ti) : null,
        c.on && typeof pushDoc === 'function' && !pushDoc() ? h('button', { class: 'bflink', onclick: () => { setSub = 'Mitteilungen'; openTop('set'); sheetBack = () => openReview(week); } }, 'Mitteilungen auf diesem iPhone einschalten ›') : null))]);
  };
  draw();
}
