/* ============ Persönlich: Profile, Tagebuch, Verlauf ============ */
function personNames() { return (people.length ? people : PRESET).map(p => p.name); }

/* ---- Bedarf aus den Angaben schätzen (DGE-Referenzwerte, gerundet) ---- */
const PAL_OPTS = [
  [1.4, 'Viel Sitzen', 'Bürojob oder Studium, im Alltag wenig zu Fuß'],
  [1.55, 'Etwas Bewegung', 'Meist sitzend, dazu Wege zu Fuß oder mit dem Rad'],
  [1.7, 'Viel auf den Beinen', 'Zum Beispiel im Verkauf, in der Pflege oder Gastro'],
  [1.9, 'Körperlich hart', 'Zum Beispiel auf dem Bau oder in der Landwirtschaft']];
const SPORT_I = { 1: ['Locker', 0.03], 2: ['Mittel', 0.05], 3: ['Intensiv', 0.07] };
const STEPS_EXP = { 1.4: 4000, 1.55: 6000, 1.7: 9000, 1.9: 12000 };
function needsOf(pf) {
  const f = pf.sex === 'w', a = +pf.age || 30, w = +pf.weight || (f ? 62 : 75), hg = +pf.height || (f ? 167 : 180), bf = +pf.bodyFat || 0;
  const bmr = bf > 3 && bf < 60 ? 370 + 21.6 * w * (1 - bf / 100) : 10 * w + 6.25 * hg - 5 * a + (f ? -161 : 5);
  const basePal = +pf.pal || 1.55;
  const stepAdj = +pf.steps ? Math.max(-0.2, Math.min(0.3, (+pf.steps - (STEPS_EXP[basePal] || 6000)) * 0.0000225)) : 0;
  const sportAdj = (+pf.sportH || 0) * SPORT_I[pf.sportI || 2][1];
  const pal = basePal + stepAdj + sportAdj;
  const tdee = bmr * pal;
  const rate = +pf.rate || (pf.goal === 'zu' ? 0.25 : 0.5);
  const goalAdj = pf.goal === 'ab' ? -rate * 7700 / 7 : pf.goal === 'zu' ? rate * 7700 / 7 : 0;
  const extra = f && pf.special === 'schwanger' ? 250 : f && pf.special === 'stillend' ? 500 : 0;
  const kcal = Math.max(1200, tdee + goalAdj + extra);
  const R = JSON.parse(JSON.stringify(REF));
  const set = (i, m, w2) => { R[i][0] = f ? w2 : m; };
  set(8, 850, 700); set(10, 14, 12); set(11, 1.2, 1.0); set(12, 1.4, 1.1); set(13, 1.6, 1.4); set(16, 110, 95); set(19, 350, 300); set(20, 11, a >= 51 ? 14 : 16); set(21, 14, 8);
  R[22][0] = a >= 51 ? 180 : 200;
  // Neue Werte (DGE-Referenzwerte bzw. Schätzwerte; Phosphor, Mangan nach EFSA): Vitamin K, Niacin, Kupfer nach Geschlecht/Alter
  R[32][0] = f ? (a >= 51 ? 65 : 60) : (a >= 51 ? 80 : 70); R[33][0] = f ? (a < 25 ? 13 : 12) : (a < 25 ? 16 : 15); R[37][0] = f ? 1.25 : 1.5;
  if (pf.smoker === 'ja') R[16][0] = f ? 135 : 155;
  if (f && pf.special === 'schwanger') { R[14][0] = 550; R[22][0] = 230; R[20][0] = 27; R[15][0] = 4.5; R[21][0] = 10; }
  if (f && pf.special === 'stillend') { R[14][0] = 450; R[22][0] = 260; R[20][0] = 20; R[15][0] = 5.5; R[21][0] = 11; }
  const sp = +pf.sportH || 0;
  let pk = a >= 65 ? 1.0 : 0.8;
  if (sp >= 2) pk = { kraft: 1.6, ausdauer: 1.2, mix: 1.4 }[pf.train || 'mix'];
  if (pf.goal === 'ab' && sp >= 2) pk = Math.min(2.0, pk + 0.2);
  if (f && pf.special) pk = Math.max(pk, 1.0);
  const pAuto = Math.round(w * pk);
  const own = k => { const v = +String(pf[k] ?? '').replace(',', '.'); return v > 0 ? Math.round(v) : 0; };
  if (own('fibG')) R[4][0] = own('fibG');
  const P = own('protG') || pAuto; R[1][0] = P; pk = Math.round(P / w * 10) / 10;
  R[23][0] = Math.round(kcal * 0.005 / 9 * 10) / 10;
  const oC = own('carbG'), oF = own('fatG');
  const fat = oF || (oC ? Math.max(40, Math.round((kcal - P * 4 - oC * 4) / 9)) : Math.round(kcal * 0.3 / 9));
  const carb = oC || Math.max(80, Math.round((kcal - P * 4 - fat * 9) / 4));
  const M = { 0: [Math.round(kcal), 'Kalorien', 'kcal'], 2: [fat, 'Fett', 'g'], 3: [carb, 'Kohlenhydrate', 'g'] };
  const L = { 7: [Math.round((6 + sp * 1.5 / 7) * 2) / 2, 'Salz', 'g'], 5: [Math.round(kcal * 0.1 / 4), 'Zucker', 'g'], 6: [Math.round(kcal * 0.1 / 9), 'Gesättigte Fette', 'g'] };
  return { kcal, R, L, M, bmr, pal, tdee, goalAdj, extra, bmi: w / Math.pow(hg / 100, 2), bfUsed: bf > 3 && bf < 60, pk, pAuto, ownMacros: !!(own('protG') || oC || oF) };
}
function avgNeeds() {
  return { kcal: 2150, R: JSON.parse(JSON.stringify(REF)), L: JSON.parse(JSON.stringify(LIMITS)), M: { 0: [2150, 'Kalorien', 'kcal'], 2: [72, 'Fett', 'g'], 3: [270, 'Kohlenhydrate', 'g'] } };
}

/* ---- Supplemente ---- */
const MULTI = { 8: 400, 9: 5, 10: 12, 11: 1.1, 12: 1.4, 13: 1.4, 14: 200, 15: 2.5, 16: 80, 19: 60, 20: 5, 21: 5, 22: 100 };
const SUPP_PRESETS = [['Vitamin D', 9, 20], ['Vitamin B12', 15, 500], ['Omega-3-Kapsel', 23, 0.5], ['Magnesium', 19, 300], ['Eisen', 20, 14], ['Zink', 21, 10], ['Jod', 22, 100], ['Calcium', 18, 500], ['Folsäure', 14, 400], ['Vitamin C', 16, 200], ['Multivitamin', 'multi', 1]];
const FREQ = [[1, 'Täglich'], [0.5, 'Jeden 2. Tag'], [1 / 7, '1× pro Woche']];
function suppVec(s) {
  const v = new Array(NV).fill(0), k = (+s.freq || 1) * (+s.amt || 0);
  if (s.i === 'multi') { for (const i in MULTI) v[i] = MULTI[i] * k; } else v[s.i] = k;
  return v;
}

/* ---- Was an einem Tag gegessen wurde ---- */
function dayIntake(name, ds) {
  const tot = new Array(NV).fill(0), src = {};
  const add = (label, v, fac) => { for (let i = 0; i < NV; i++) { const x = (v[i] || 0) * fac; if (x > 0) { tot[i] += x; (src[i] = src[i] || {}); src[i][label] = (src[i][label] || 0) + x; } } };
  const e = diary[name + '_' + ds];
  let planned = false;
  for (const p of planOn(ds)) {
    const r = recipeOf(p); if (!r) continue; const n = recipeNutrition(r); if (!n.ok) continue;
    const fac = e && e.plans && e.plans[p.id] != null ? e.plans[p.id] : (p.portion || 1); planned = true; if (!fac) continue;
    for (const part of n.parts) add(part.name, part.v, part.gr / 100 / n.serv * fac);
  }
  if (e) for (const f of e.foods || []) if (f.v && f.gr) add(f.name, fullV(f.v, f.src), f.gr / 100);
  const counted = !!e || planned;
  const pf = profiles[name];
  // An Tagen, an denen Supplemente vergessen wurden (Sammlung suppskip), zählen sie nicht
  const skip = (suppSkips.find(x => x.who === name && x.date === ds) || {}).skip || [];
  if (counted && pf) for (const s of pf.supps || []) if (!skip.includes(s.label)) add(s.label + ' (Supplement)', suppVec(s), 1);
  const sv = counted && window.saltVec ? saltVec(pf) : null; if (sv) add('Jodsalz beim Kochen', sv, 1);
  const logged = !!e && ((e.foods || []).some(f => f.gr > 0 && f.v) || Object.values(e.plans || {}).some(x => +x > 0));
  return { tot, src, logged, counted };
}
function rangeData(name, days) {
  const total = new Array(NV).fill(0), src = {}; let n = 0, logged = 0; const per = {};
  for (const ds of days) {
    const d = dayIntake(name, ds); per[ds] = d; if (!d.logged) continue; n++; logged++;
    for (let i = 0; i < NV; i++) total[i] += d.tot[i];
    for (const i in d.src) for (const k in d.src[i]) { (src[i] = src[i] || {}); src[i][k] = (src[i][k] || 0) + d.src[i][k]; }
  }
  return { total, src, n, logged, per, unknown: new Set() };
}
function coverage(tot, R) { const ks = Object.keys(R); return ks.reduce((a, i) => a + Math.min(100, tot[i] / R[i][0] * 100), 0) / ks.length; }
const covState = p => p >= 85 ? 'good' : p >= 60 ? 'ok' : 'low';

/* ---- Auswahl oben: Wochenplan oder Person ---- */
function whoSeg(cur, start) { return null; 
}

/* ---- Persönliche Auswertung ---- */
let pRange = 'day', pSel = null;
function resetNutriState() { pRange = 'day'; pSel = null; }
function openPersonReport(name, start) {
  nutriWho = name;
  const pf = profiles[name];
  const content = [whoSeg(name, start)];
  if (!pf) {
    const go = () => openProfileEdit(name, () => openPersonReport(name, start));
    content.push(h('div', { class: 'pcta' }, h('button', { class: 'pctaart', 'aria-label': 'Angaben machen', onclick: go }, h('span', { text: '?' })), h('h3', { text: `Noch keine Angaben von ${name}` }),
      h('p', { text: `Körper, Alltag und Sport einmal eintragen. Danach rechnet die App mit ${name}s eigenem Bedarf statt mit Durchschnittswerten.` }),
      h('button', { class: 'btn grad', onclick: go }, 'Angaben machen')));
    return nutriOut('Nährstoffe', content, () => openPersonReport(name, start));
  }
  const today = ymd(new Date());
  if (!pSel) pSel = today;
  const re = () => openPersonReport(name, start);
  const selD = new Date(pSel); const ws = weekStartOf(selD); const we = addDays(ws, 6);
  const days = [...Array(7)].map((_, i) => ymd(addDays(ws, i)));
  const nd = needsOf(pf);
  const wk = rangeData(name, days);
  const dayLbl = ds => { const x = new Date(ds); return (ds === today ? 'Heute' : ds === ymd(addDays(new Date(), -1)) ? 'Gestern' : WDL[x.getDay()]) + `, ${x.getDate()}. ${MON[x.getMonth()]}`; };
  // Eintragen für den gewählten Tag
  const selName = pSel === today ? 'Heute' : pSel === ymd(addDays(new Date(), -1)) ? 'Gestern' : WDL[selD.getDay()];
  content.push(h('button', { class: 'btn grad big quick', onclick: () => openDiary(name, pSel, re) }, ic('microphone'), `${selName} eintragen`));
  content.push(h('div', { class: 'seg wide', style: 'margin-top:14px' }, ...[['day', 'Tag'], ['week', 'Woche']].map(([k, tt]) => h('button', { class: pRange === k ? 'on' : '', onclick: () => { pRange = k; re(); } }, tt))));
  const move = dir => { pSel = ymd(addDays(selD, 7 * dir)); re(); };
  const wnav = (h('div', { class: 'pnav' }, h('button', { class: 'ib', 'aria-label': 'Woche davor', onclick: () => move(-1) }, ic('chevron-left')),
    h('div', { text: `${ws.getDate()}. ${MON[ws.getMonth()].slice(0, 3)}. bis ${we.getDate()}. ${MON[we.getMonth()].slice(0, 3)}.` }),
    h('button', { class: 'ib', 'aria-label': 'Woche danach', onclick: () => move(1) }, ic('chevron-right'))));
  // Tage der Woche
  const strip = h('div', { class: 'dstrip week' });
  days.forEach(ds => {
    const x = wk.per[ds]; const c = x.counted ? coverage(x.tot, nd.R) : 0; const dt = new Date(ds);
    const sel = pRange === 'day' && ds === pSel;
    strip.append(h('button', { class: 'dj wd' + ((dt.getDay() + 6) % 7) + ' ' + (x.counted ? covState(c) : 'none') + (x.logged ? ' logged' : '') + (ds === today ? ' today' : '') + (sel ? ' sel' : ''), onclick: () => { pSel = ds; pRange = 'day'; re(); } },
      x.counted ? fill(Math.max(6, Math.min(100, c))) : null,
      h('span', { class: 'djl', text: WD[(dt.getDay() + 6) % 7] })));
  });
  content.push(h('div', { class: 'weekcard' }, wnav, strip));
  // Werte: ein Tag oder Durchschnitt der Woche
  let vals, src, n, scale, sub, meta, opt;
  if (pRange === 'day') {
    const x = wk.per[pSel] || dayIntake(name, pSel);
    vals = x.tot; src = x.src; n = x.counted ? 1 : 0; scale = 1;
    const sd = new Date(pSel); sub = pSel === today ? 'heute gedeckt' : `gedeckt am ${sd.getDate()}. ${MON[sd.getMonth()]}`;
    meta = n ? `${fmtInt(vals[0])} von ${fmtInt(nd.kcal)} kcal` : 'Noch nichts eingetragen';
    opt = { div: 1, perLabel: 'an diesem Tag', needTxt: 'Dein Bedarf pro Tag', back: re };
  } else {
    vals = wk.total; src = wk.src; n = wk.n; scale = 7;
    sub = 'vom Wochenbedarf gedeckt';
    meta = n ? `${fmtInt(vals[0])} von ${fmtInt(nd.kcal * 7)} kcal` : 'Noch nichts eingetragen';
    opt = { div: 1, perLabel: 'diese Woche', needTxt: 'Dein Bedarf für 7 Tage', back: re };
  }
  const cov = n ? coverage(vals.map(v => v / scale), nd.R) : 0;
  const sc7 = pRange === 'day' ? 1 : 7;
  const mac = [['Kalorien', 0, nd.kcal, 'kcal', 'k'], ['Eiweiß', 1, nd.R[1][0], 'g', 'p'], ['Kohlenhydrate', 3, nd.M[3][0], 'g', 'c'], ['Fett', 2, nd.M[2][0], 'g', 'f']];
  content.push(h('div', { class: 'rephero phero2 ' + covState(cov) },
    h('div', { class: 'ph2top' },
      h('div', { class: 'ph2ring' }, ring(cov, covState(cov), 104), h('span', { class: 'ph2pct', text: fmtInt(cov) + ' %' })),
      h('div', { class: 'ph2txt' }, h('b', { text: pRange === 'day' ? (pSel === today ? 'Heute' : `Am ${new Date(pSel).getDate()}. ${MON[new Date(pSel).getMonth()].slice(0, 3)}.`) : 'Diese Woche' }), h('span', { text: n ? 'gedeckt, über alle Nährstoffe' : 'Noch nichts eingetragen' }))),
    h('div', { class: 'macs' + (n ? '' : ' zero') }, ...mac.map(([l, i, need, u, k]) => {
      const v = vals[i] || 0, nn = need * sc7, p = Math.min(100, v / nn * 100);
      return h('div', { class: 'mac ' + k }, h('div', { class: 'macl' }, h('span', { text: l }), h('span', { class: 'macv' }, h('b', { text: fmtInt(v) }), ` / ${fmtInt(nn)} ${u}`)), h('div', { class: 'macbar' }, h('i', { style: `width:${Math.max(2, p)}%` })));
    }))));
  if (n) {
    const top1 = i => { const tt = Object.entries(src[i] || {}).sort((a, b) => b[1] - a[1])[0]; return tt ? tt[0].replace(' (Supplement)', '') : ''; };
    const dd = { src, n, unknown: new Set() };
    content.push(...nutSections(nutRows(nd, vals, scale), top1, r => openNutrient(r, dd, start, opt)));
  }
  nutriOut('Nährstoffe', content, re);
}
function weekStartOf(dt) { const x = dayOnly(dt); return addDays(x, -((x.getDay() + 6) % 7)); }

/* ---- Angaben einmalig ---- */
function openProfileEdit(name, back) {
  const dKey = 'ep_pfdraft_' + name; let draft = null; try { draft = JSON.parse(LS.get(dKey) || 'null'); } catch (e) { }
  const pf = JSON.parse(JSON.stringify(draft || profiles[name] || { sex: name === 'Frieda' ? 'w' : 'm', pal: 1.55, sportH: 2, sportI: 2, train: 'mix', goal: 'halten', diet: 'alles', smoker: 'nein', special: '', supps: [] }));
  pf.supps = pf.supps || []; pf.train = pf.train || 'mix'; pf.diet = pf.diet || 'alles'; pf.smoker = pf.smoker || 'nein'; if (pf.special == null) pf.special = '';
  let saveT = null;
  const persist = () => {
    LS.set(dKey, JSON.stringify(pf));
    clearTimeout(saveT);
    if (pf.age && pf.height && pf.weight && db) saveT = setTimeout(() => { db.collection('profiles').doc(name).set(pf).then(() => { profiles[name] = JSON.parse(JSON.stringify(pf)); LS.del(dKey); }).catch(() => { }); }, 700);
  };
  const draw = () => {
    persist();
    const nd = needsOf(pf);
    const segOf = (key, opts) => h('div', { class: 'seg wide' + (opts.some(o => o[1].length > 12) ? ' sm' : '') }, ...opts.map(([v, t]) => h('button', { class: (pf[key] === v || (key === 'rate' && pf.rate == null && v === (pf.goal === 'zu' ? 0.25 : 0.5))) ? 'on' : '', onclick: () => { pf[key] = v; draw(); } }, t)));
    const num = (key, lbl, unit, ph, opt) => {
      const i = h('input', { class: 'fin', type: 'text', inputmode: 'decimal', value: pf[key] != null && pf[key] !== '' ? String(pf[key]).replace('.', ',') : '', placeholder: ph, autocomplete: 'off' });
      const row = h('label', { class: 'frow' + (pf[key] ? '' : opt ? ' opt' : ' empty') }, h('span', { class: 'fl', text: lbl }), h('span', { class: 'fv' }, i, h('span', { class: 'fu', text: unit || '' })));
      i.addEventListener('input', () => { i.value = i.value.replace(/[^0-9,.]/g, '').replace('.', ','); pf[key] = i.value.replace(',', '.'); persist(); row.classList.toggle('empty', !i.value && !opt); row.classList.toggle('opt', !i.value && !!opt); res.replaceChildren(...resKids()); });
      return row;
    };
    const resKids = () => {
      const n = needsOf(pf); const ln = (a, b) => h('div', { class: 'resl' }, h('span', { text: a }), h('b', { text: b }));
      return [h('div', { class: 'reskcal', text: fmtInt(n.kcal) + ' kcal' }), h('div', { class: 'muted', style: 'margin-bottom:10px', text: 'am Tag' }),
        ln(n.bfUsed ? 'Grundumsatz aus Muskelmasse' : 'Grundumsatz', fmtInt(n.bmr) + ' kcal'),
        ln('Alltag, Schritte und Sport', '× ' + n.pal.toFixed(2).replace('.', ',')),
        n.goalAdj ? ln(n.goalAdj < 0 ? 'Abnehmen' : 'Zunehmen', (n.goalAdj > 0 ? '+ ' : '− ') + fmtInt(Math.abs(n.goalAdj)) + ' kcal') : null,
        n.extra ? ln(pf.special === 'schwanger' ? 'Schwangerschaft' : 'Stillzeit', '+ ' + fmtInt(n.extra) + ' kcal') : null,
        ln('Eiweiß', `${fmtInt(n.R[1][0])} g (${String(n.pk).replace('.', ',')} g pro kg)`),
        ln('Fett / Kohlenhydrate', `${fmtInt(n.M[2][0])} g / ${fmtInt(n.M[3][0])} g`),
        pf.height && pf.weight ? ln('BMI', n.bmi.toFixed(1).replace('.', ',')) : null];
    };
    const res = h('div', { class: 'rescard' }, ...resKids());
    const pals = h('div', { class: 'palopts' }, ...PAL_OPTS.map(([v, t, s]) => h('button', { class: 'palopt' + (+pf.pal === v ? ' on' : ''), onclick: () => { pf.pal = v; draw(); } }, h('b', { text: t }), h('span', { text: s }))));
    const sport = h('div', { class: 'stepper' }, h('button', { class: 'ib', onclick: () => { pf.sportH = Math.max(0, (+pf.sportH || 0) - 1); draw(); } }, '−'), h('div', { class: 'stv' }, h('b', { text: String(+pf.sportH || 0) }), h('span', { text: 'Std. Sport pro Woche' })), h('button', { class: 'ib', onclick: () => { pf.sportH = Math.min(25, (+pf.sportH || 0) + 1); draw(); } }, ic('plus')));
    const supps = h('div', { class: 'supps' }, ...pf.supps.map((s, k) => {
      const unit = s.i === 'multi' ? 'Tablette' : REF[s.i][2];
      const a = h('input', { class: 'podin sm', type: 'text', inputmode: 'decimal', value: String(s.amt ?? '').replace('.', ','), autocomplete: 'off' }); a.addEventListener('input', () => { a.value = a.value.replace(/[^0-9,.]/g, '').replace('.', ','); s.amt = a.value.replace(',', '.'); persist(); });
      return h('div', { class: 'supp' }, h('div', { class: 'supph' }, h('b', { text: s.label }), h('button', { class: 'ib sm', 'aria-label': 'Entfernen', onclick: () => { pf.supps.splice(k, 1); draw(); } }, ic('trash'))),
        h('div', { class: 'row', style: 'gap:8px;align-items:center' }, a, h('span', { class: 'muted', text: unit + (s.i === 9 ? ' (1.000 IE = 25 µg)' : '') })),
        h('div', { class: 'seg wide sm' }, ...FREQ.map(([v, t]) => h('button', { class: Math.abs((+s.freq || 1) - v) < 0.01 ? 'on' : '', onclick: () => { s.freq = v; draw(); } }, t))));
    }));
    const addS = h('div', { class: 'tagbox' }, ...SUPP_PRESETS.filter(p => !pf.supps.some(s => s.label === p[0])).map(([l, i, amt]) => h('button', { class: 'pill addp', onclick: () => { pf.supps.push({ label: l, i, amt, freq: 1 }); draw(); } }, '+ ' + l)));
    const save = h('button', { class: 'btn grad', onclick: async () => {
      if (!pf.age || !pf.height || !pf.weight) return toast('Alter, Größe und Gewicht fehlen noch');
      save.disabled = true; clearTimeout(saveT); try { await db.collection('profiles').doc(name).set(pf); profiles[name] = pf; LS.del(dKey); toast('Gespeichert'); back(); } catch (e) { showErr(e); save.disabled = false; }
    } }, 'Speichern');
    const sh = $('#sheet'); const sc = sh.scrollTop;
    openSheet('Angaben von ' + name, [
      h('div', { class: 'muted', style: 'margin:-4px 4px 14px', text: 'Daraus schätzt die App deinen Bedarf. Alles wird sofort gespeichert, du kannst also zwischendurch in die Health-App schauen.' }),
      h('div', { class: 'fsec' }, h('h3', { text: 'Körper' }), segOf('sex', [['w', 'Weiblich'], ['m', 'Männlich']]),
        h('div', { class: 'frows' }, num('age', 'Alter', 'Jahre', '–'), num('height', 'Größe', 'cm', '–'), num('weight', 'Gewicht', 'kg', '–'), num('bodyFat', 'Körperfett, geschätzt', '%', 'optional', true), num('steps', 'Schritte pro Tag', '', 'optional', true)),
        h('div', { class: 'muted', style: 'margin:10px 4px 0;font-size:12.5px', text: 'Mit Körperfett rechnet die App über die Muskelmasse, das ist genauer. Schritte am besten als Durchschnitt aus der Health-App.' })),
      h('div', { class: 'fsec' }, h('h3', { text: 'Arbeit und Alltag' }), pals),
      h('div', { class: 'fsec' }, h('h3', { text: 'Sport' }), sport, segOf('sportI', [[1, 'Locker'], [2, 'Mittel'], [3, 'Intensiv']]), h('div', { style: 'height:8px' }), segOf('train', [['kraft', 'Kraft'], ['mix', 'Gemischt'], ['ausdauer', 'Ausdauer']])),
      h('div', { class: 'fsec' }, h('h3', { text: 'Ziel' }), segOf('goal', [['halten', 'Halten'], ['ab', 'Abnehmen'], ['zu', 'Zunehmen']]),
        pf.goal === 'ab' || pf.goal === 'zu' ? h('div', { style: 'margin-top:8px' }, segOf('rate', pf.goal === 'ab' ? [[0.25, '¼ kg pro Woche'], [0.5, '½ kg pro Woche'], [0.75, '¾ kg pro Woche']] : [[0.25, '¼ kg pro Woche'], [0.5, '½ kg pro Woche']])) : null),
      h('div', { class: 'fsec' }, h('h3', { text: 'Eigene Ziele' }),
        h('div', { class: 'frows' }, num('protG', 'Eiweiß', 'g am Tag', 'auto ' + fmtInt(nd.pAuto), true), num('fibG', 'Ballaststoffe', 'g am Tag', '30', true), num('carbG', 'Kohlenhydrate', 'g am Tag', 'auto', true), num('fatG', 'Fett', 'g am Tag', 'auto', true)),
        h('div', { class: 'muted', style: 'margin:10px 4px 0;font-size:12.5px', text: 'Leer lassen heißt automatisch. Was du nicht festlegst, rechnet die App aus den restlichen Kalorien.' })),
      h('div', { class: 'fsec' }, h('h3', { text: 'Ernährung' }), segOf('diet', [['alles', 'Alles'], ['vegetarisch', 'Vegetarisch'], ['vegan', 'Vegan']]),
        pf.diet === 'vegan' ? h('div', { class: 'muted', style: 'margin:8px 4px 0;font-size:12.5px', text: 'Vitamin B12 kommt vegan fast nur über Supplemente oder angereicherte Produkte. Trag es unten ein, wenn du es nimmst.' }) : null),
      h('div', { class: 'fsec' }, h('h3', { text: 'Sonst noch' }), h('div', { class: 'muted', style: 'margin:0 4px 6px', text: 'Rauchen' }), segOf('smoker', [['nein', 'Nein'], ['ja', 'Ja']]),
        pf.sex === 'w' ? h('div', null, h('div', { class: 'muted', style: 'margin:12px 4px 6px', text: 'Schwangerschaft oder Stillzeit' }), segOf('special', [['', 'Nein'], ['schwanger', 'Schwanger'], ['stillend', 'Stillzeit']])) : null),
      res,
      h('div', { class: 'fsec' }, h('h3', { text: 'Supplemente' }), pf.supps.length ? supps : h('div', { class: 'muted', style: 'margin:0 4px 10px', text: 'Nimmst du etwas regelmäßig? Tippe es an und pass die Menge an.' }), addS),
      h('div', { class: 'actions' }, save)]);
    $('#sheet .xclose').onclick = () => { closeSheet(); back(); };
    sh.scrollTop = sc;
  };
  draw(); $('#sheet').scrollTop = 0;
}

/* ---- Tagebuch: Diktat auswerten, ohne KI ---- */
const DF = (window.DIARY_FOODS || []).map(([al, bls, portion, piece, v]) => ({ al: al.split('|').map(norm), bls, portion, piece, v }));
const DF_IDX = new Map();
for (const f of DF) for (const a of f.al) { DF_IDX.set(a, f); if (!a.includes(' ')) for (const v of [a + 'n', a + 'en', a + 'e', a + 's', a + 'er', a.replace(/(n|en|e|s|er)$/, '')]) if (!DF_IDX.has(v)) DF_IDX.set(v, f); }
const DNUM = { ein: 1, eine: 1, einen: 1, einem: 1, einer: 1, eins: 1, zwei: 2, drei: 3, vier: 4, funf: 5, sechs: 6, sieben: 7, acht: 8, neun: 9, zehn: 10, halb: 0.5, halbe: 0.5, halben: 0.5, halbes: 0.5, anderthalb: 1.5, eineinhalb: 1.5, paar: 3 };
const DUNIT = [[/^(g|gr|gramm)$/, () => 1], [/^(kg|kilo)$/, () => 1000], [/^(ml)$/, () => 1], [/^(l|liter)$/, () => 1000], [/^(scheibe|scheiben)$/, f => f.piece], [/^(stuck|stucke|stk)$/, f => f.piece],
  [/^(glas|glaser)$/, () => 200], [/^(tasse|tassen|kaffeetasse)$/, () => 200], [/^(becher)$/, f => f.portion], [/^(schussel|schusseln|schale|schalen|bowl)$/, () => 300], [/^(teller)$/, () => 350], [/^(portion|portionen)$/, f => f.portion],
  [/^(handvoll)$/, () => 30], [/^(scoop|scoops|messloffel|messloffeln)$/, () => 30], [/^(essloffel|el|loffel)$/, () => 12], [/^(teeloffel|tl)$/, () => 5], [/^(riegel)$/, () => 40], [/^(tafel|tafeln)$/, () => 100], [/^(kugel|kugeln)$/, () => 60], [/^(flasche|flaschen)$/, () => 500], [/^(dose|dosen)$/, () => 330], [/^(packung|packungen|tute)$/, f => f.portion * 2], [/^(stange|stangen|stuckchen)$/, f => f.piece]];
const DFILL = new Set('ich hab habe hatte hatten wir gegessen getrunken gefruhstuckt genascht noch so etwa ungefahr circa ca heute gestern es gab war waren also dann ne auch mir mich zum zur zu fruhstuck mittagessen abendessen mittag abend snack snacks zwischendurch abends mittags morgens nachmittags als nachtisch dessert den die das der dem des vom von davon sehr mal einfach eigentlich bisschen ganz glaube oder um uhr gerade nur mix mischung gemischt aus zusammen zusammengemischt selbstgemacht selbst gemacht shake'.split(' '));
function factorOf(c) {
  let m;
  if (/nicht ganz|fast (alles|ganz|komplett)/.test(c)) return 0.75;
  if ((m = c.match(/(\d+)\s*(%|prozent)/))) return +m[1] / 100;
  if (/drei ?viertel/.test(c)) return 0.75; if (/zwei ?drittel/.test(c)) return 0.67; if (/drittel/.test(c)) return 0.33; if (/viertel/.test(c)) return 0.25;
  if (/halb|hälfte|haelfte/.test(c)) return 0.5;
  if (/doppelt|zwei portionen|zwei teller|zweimal/.test(c)) return 2;
  if (/nachschlag|nachgenommen|extra portion|große portion|grosse portion/.test(c)) return 1.5;
  if (/bisschen|wenig|kleine portion|probiert|nur etwas/.test(c)) return 0.3;
  if (/\b(nicht|nichts|ausgelassen|übersprungen|weggelassen|keine?n?)\b/.test(c)) return 0;
  return 1;
}
const FAC_TXT = f => f === 0 ? 'nichts' : f === 1 ? 'ganz' : f === 0.5 ? 'die Hälfte' : Math.round(f * 100) + ' %';
const UML = [['brotchen', 'brötchen'], ['kase', 'käse'], ['musli', 'müsli'], ['hahnchen', 'hähnchen'], ['konfiture', 'konfitüre'], ['gemuse', 'gemüse'], ['mohre', 'möhre'], ['apfelmus', 'apfelmus'], ['sosse', 'soße'], ['kuchen', 'kuchen'], ['nusse', 'nüsse'], ['flugel', 'flügel'], ['gemuse', 'gemüse'], ['ol', 'öl'], ['grun', 'grün'], ['kuken', 'küken'], ['frucht', 'frucht'], ['susskartoffel', 'süßkartoffel'], ['weiss', 'weiß'], ['kase', 'käse']];
const deUml = w => cap(UML.reduce((a, [x, y]) => x === 'ol' ? a.replace(/(^|\s)ol(\s|$)/, '$1öl$2') : a.replace(x, y), w));
function findExact(words) {
  const mine = typeof findMine === 'function' && findMine(words); if (mine) return mine;
  for (let n = Math.min(3, words.length); n >= 1; n--) for (let s = 0; s + n <= words.length; s++) {
    const ph = words.slice(s, s + n).join(' '); const f = DF_IDX.get(ph);
    if (f) return { s, n, f: { name: displayName(ph, f.bls), src: f.bls, v: f.v, portion: f.portion, piece: f.piece } };
  }
  for (let n = Math.min(3, words.length); n >= 1; n--) for (let s = 0; s + n <= words.length; s++) {
    const ph = words.slice(s, s + n).join(' '); const k = canon(ph); const v = window.NUTRI && window.NUTRI[k];
    if (v && ph.length >= 3) { const b = baseByKey.get(k); const pc = PIECE[k], dense = v[0] >= 600; return { s, n, f: { name: b ? b.name : cap(ph), src: (window.NUTRI_DESC || {})[k] || 'BLS', v, portion: dense ? 15 : !pc ? 100 : pc < 60 ? 100 : Math.min(pc, 200), piece: dense ? 15 : pc || 100 } }; }
  }
  // Zusammengesetztes Wort, das es so nicht gibt: hinteren Teil suchen (Walnussbrötchen → Brötchen)
  for (let s = 0; s < words.length; s++) { const w = words[s]; if (w.length < 7) continue;
    for (let k = 1; k <= w.length - 4; k++) { const tail = w.slice(k), f = DF_IDX.get(tail), nv = !f && window.NUTRI && window.NUTRI[canon(tail)];
      if (f) return { s, n: 1, f: { name: deUml(w), src: `Ähnlich wie ${f.bls}`, v: f.v, portion: f.portion, piece: f.piece } };
      if (nv) return { s, n: 1, f: { name: deUml(w), src: 'Ähnlich wie ' + ((baseByKey.get(canon(tail)) || {}).name || cap(tail)), v: nv, portion: 100, piece: PIECE[canon(tail)] || 100 } }; } }
  return null;
}
// Rangfolge für BLS-Treffer: Grundlebensmittel vor Brühe, Fett, Pulver, Paniertem, Innereien und Fertiggerichten
const BLS_ODD = /brühe|bouillon|fett$|fettgewebe|schmalz|pulver|getrocknet|paniert|backteig|ragout|sülze|curry|geist|likör|innereien|leber|herz|magen|niere|zunge|lunge|milz|blut|hirn|knochen|ei roh|ei gekocht|eigelb|eiklar|konserve|sauce|soße|suppe|mit .* und |gefüllt|aufschnitt|grundbrät/i;
function blsRank(name, ws) {
  const k = norm(name), q = ws.join(' ');
  let r = name.length / 40;
  if (!k.startsWith(ws[0].replace(/(n|en|e)$/, ''))) r += 3;
  if (BLS_ODD.test(name) && !BLS_ODD.test(q)) r += 10;
  if (/roh\b/.test(name)) r -= 0.5; else if (/gekocht|gegart/.test(name)) r -= 0.3;
  if (PREP.test(name) && !PREP.test(q)) r += 1; PREP.lastIndex = 0;
  return r;
}
// Bester BLS-Eintrag zu einer Beschreibung wie „Hähnchen Brust, ohne Haut, gebraten“ (Wörter-Übereinstimmung)
// Gerichte und Mischungen erkennen, z. B. „Hähnchen mit Kaisergemüse“: dort ist unklar, wie viel wovon drin ist (Jakob).
// Sie kommen nicht in Suche und Zuordnung; Einzelnes wie „mit Haut“, „paniert“, „Brötchen mit Nüssen“ bleibt.
const COMP_OK = /^(\d|haut|fett|salz|meersalz|jodsalz|fruchtzubereitung|frucht|nüssen|nuss|haselnüssen|mandeln|walnüssen|ölsamen|vitaminen|vitamin|süßungsmitteln|süßstoff|zucker|fruchtzucker|traubenzucker|kakao|jod|calcium|hefe|kohlensäure|zimt|vanille|kräutern|kümmel|sesam|mohn|sonnenblumenkernen|kürbiskernen|leinsamen|rosinen|trockenfrüchten|schale|knochen|mineralstoffen|ballaststoffen|magermilchpulverzusatz|zitronen|zitrone|schokolade|honig|hagelsalz|kokos|geschmack|aroma|omega|eisen|magnesium|ballaststoff|stärke|eiweiß|protein|lactase|laktase|bifidus|kulturen|joghurtkulturen|pektin|säuerungsmittel|gewürzen|chili|knoblauch|pfeffer|paprikapulver|essig|buttermilch|tiefgefroren|roh|gebraten|gegrillt|gekocht|gedünstet|geschmort|mariniert|frittiert|gebacken|getrocknet|pasteurisiert|ultrahocherhitzt|abgetropft|konserve|gesäuert|geräuchert|gegart|ohne|natur|ungeschält|geschält|entbeint|pfanne|ofen)(\b|$)/i;
const COMP_DISH = /gefüllt|überbacken|garniert|belegt|eintopf|auflauf|ragout|frikassee|haschee|pilaw|risotto|lasagne|pizza|döner|kebab|burger|sandwich|\bwrap|bowl|menü|suppe\b|\bsalat\b|salat mit|salat \(|bratling|knödel mit|pfannengericht|\bin [a-zäöü-]*(sauce|soße|marinade|teig)|von (heller|dunkler)|grundsauce|zubereitet\)/i;
const DRINK = /^(kaffee|cappuccino|latte|milchkaffee|espresso|tee|kräutertee|kakao|schwarztee|früchtetee)/i;
function isComposite(name) {
  if (/ungefüllt/i.test(name) ? COMP_DISH.test(name.replace(/ungefüllt/ig, '')) : COMP_DISH.test(name)) return true;
  const i = name.search(/\bmit\b/); if (i < 0) return false;
  const tail = name.slice(i).replace(/\)/g, '');
  for (const m of tail.split(/\bmit\b/).slice(1)) for (const seg of m.split(/,|\bund\b|\/|\(/)) {
    const w = seg.trim().replace(/^(gerösteten|gehackten|geriebenen|ganzen|wenig|viel|frischen?)\s+/i, ''); if (!w) continue;
    if (COMP_OK.test(w)) continue;
    if (/^(milch|sahne|schlagsahne)/i.test(w) && DRINK.test(name)) continue;
    if (/^(angereichert|gesüßt|ungesüßt|zugesetzt|zusatz)/i.test(w)) continue;
    return true;
  }
  return false;
}
const PREP = /gebraten|gegrillt|frittiert|paniert|mariniert|geschmort|gebacken|mit fett|mit salz|gesalzen|geräuchert|gesüßt/gi;
function blsCands(hint, n = 8) {
  if (!blsAll || !hint) return [];
  const stem = w => w.replace(/(n|en|e|s|er)$/, '');
  const ws = norm(hint.replace(/[,()/]/g, ' ')).split(' ').filter(w => w.length >= 3 && !/^(mit|und|ohne|aus|der|die|das)$/.test(w)).map(stem);
  const neg = /ohne (fett|haut)/i.test(hint); if (!ws.length || norm(hint).split(' ')[0].length < 3) return [];
  const out = [];
  for (const x of blsAll) {
    const k = norm(x[0].replace(/[,()/]/g, ' ')); if (!k.includes(ws[0]) || isComposite(x[0])) continue;
    const toks = k.split(' ').filter(w => w.length >= 3);
    const hits = ws.reduce((a, w) => a + Math.max(0, ...toks.map(t => stem(t) === w || t === w ? 1 : t.startsWith(w) ? (t.length - w.length <= 3 ? 0.9 : 0.3) : 0)), 0);
    let sc = hits / ws.length - Math.max(0, toks.length - ws.length) * 0.03;
    if (!k.startsWith(ws[0])) sc -= 0.15;
    if (BLS_ODD.test(x[0]) && !BLS_ODD.test(hint)) sc -= 0.5;
    if (!neg && /ohne fett/i.test(x[0])) sc -= 0.02;
    // Keine Zubereitung dazuerfinden: gebraten, gegrillt, frittiert, mit Fett usw. nur, wenn es so gesagt wurde
    const prep = (x[0].match(PREP) || []).filter(p => !new RegExp(p, 'i').test(hint)); sc -= prep.length * 0.15;
    if (sc > 0.3) out.push({ x, sc });
  }
  return out.sort((a, b) => b.sc - a.sc).slice(0, n);
}
// Bester BLS-Eintrag zu einer Beschreibung wie „Hähnchen Brust, ohne Haut, gebraten“ (Wörter-Übereinstimmung)
function blsByHint(hint) { const c = blsCands(hint, 1)[0]; return c && c.sc >= 0.8 ? c.x : null; }
// Nährwerte je 100 g, die die KI schätzt, als Werte-Liste (nur Makros)
// Hauptwerte aus der Schätzung, Rest aus einem ähnlichen Datenbank-Eintrag. Weichen die Kalorien stark ab (anderes, dichteres
// oder wässrigeres Lebensmittel, z. B. Schoko-Himbeeren statt roher Himbeeren, frisches statt trockenes Sojahack), werden Vitamine
// und Mineralstoffe mit verdünnt, Fettsäuren folgen dem Fett, Aminosäuren dem Eiweiß (Jakob: keine zehnfachen Vitamine).
const MICRO_I = [8, 9, 10, 11, 12, 13, 14, 15, 16, 17, 18, 19, 20, 21, 22, 32, 33, 34, 35, 36, 37, 38];
function mixV(base, est) {
  const v = base.slice(); for (let i = 0; i < 8; i++) v[i] = est[i] || 0;
  const r = base[0] > 0 && est[0] > 0 ? est[0] / base[0] : 1;
  if (r < 0.67 || r > 1.5) { const f = r < 1 ? r : 1 / r; for (const i of MICRO_I) if (v[i] != null) v[i] = Math.round(v[i] * f * 1e4) / 1e4; }
  const sc = (idx, a, b) => { const k = b > 0 ? Math.min(3, (a || 0) / b) : 0; for (const i of idx) if (v[i] != null) v[i] = Math.round((base[i] || 0) * k * 1e4) / 1e4; };
  sc([23, 24, 25, 26, 27, 28, 29, 30], est[2], base[2]); sc([40, 41, 42, 43, 44, 45, 46, 47, 48], est[1], base[1]);
  if (base[3] > 0 && est[3] < base[3]) sc([31], est[3], base[3]);
  return v;
}
// Packungswerte nachschauen (Jakob: gebrannte Mandeln wurden auf 500 geschätzt, auf Packungen stehen 520 bis 600):
// Open Food Facts nach dem Namen durchsuchen, nur Produkte, die wirklich so heißen, Mittelwert (Median) ab 3 Produkten.
// Ergebnis 30 Tage im Gerät gemerkt.
async function offRef(name) {
  const q = norm(name); if (q.length < 4 || typeof offSearch !== 'function') return null;
  let cache = {}; try { cache = JSON.parse(localStorage.ep_offref || '{}'); } catch (e) { }
  const c = cache[q]; if (c && Date.now() - c.t < 30 * 864e5) return c.r;
  const r = await Promise.race([offSearch(name), new Promise(res => setTimeout(() => res(null), 4500))]).catch(() => null);
  if (!r) return null;
  const stem = w => w.replace(/(n|en|e|s|er)$/, '');
  const ws = q.split(' ').filter(w => w.length >= 3).map(stem); if (!ws.length) return null;
  const ok = r.filter(p => { const t = norm(p.name).split(' ').filter(w => w.length >= 3).map(stem); return p.v[0] > 0 && ws.every(w => t.includes(w)) && t.length <= ws.length + 1; });
  let res = null;
  if (ok.length >= 3) { const med = i => { const a = ok.map(p => p.v[i] || 0).sort((x, y) => x - y), m = a.length >> 1; return Math.round((a.length % 2 ? a[m] : (a[m - 1] + a[m]) / 2) * 10) / 10; }; res = { n: ok.length, v: [0, 1, 2, 3, 4, 5, 6, 7].map(med) }; }
  cache[q] = { t: Date.now(), r: res }; const ks = Object.keys(cache); if (ks.length > 300) ks.slice(0, ks.length - 300).forEach(k => delete cache[k]);
  try { localStorage.ep_offref = JSON.stringify(cache); } catch (e) { }
  return res;
}
// Nur nachschauen, wenn es keinen festen Alltags-Eintrag gibt (Apfel, Hähnchen, Reis … stimmen schon)
function needsRef(x) {
  if (x.marke || x.gewohnt) return false;
  const { local } = foodCands(x, 100);
  // Fester Eintrag nur, wenn er genau das Gesagte ist („Mandeln“ zählt nicht für „gebrannte Mandeln“)
  const st = t => norm(t).split(' ').filter(w => w.length >= 3).map(w => w.replace(/(n|en|e|s|er)$/, '')).sort().join(' ');
  return !(local.length === 1 && !local[0].unknown && local[0].v && !/^Ähnlich|eigenes produkt/i.test(local[0].src || '') && st(local[0].name) === st(x.name));
}
function aiVec(x) { const v = new Array(NV).fill(0); [['kcal', 0], ['protein', 1], ['fat', 2], ['carbs', 3], ['fiber', 4], ['sugar', 5], ['sat_fat', 6], ['salt', 7]].forEach(([k, i]) => { if (x[k] != null && isFinite(+x[k])) v[i] = Math.max(0, +x[k]); }); return v; }
// Ein Lebensmittel aus der KI-Antwort einem Datenbank-Eintrag zuordnen:
// Kandidaten aus genauer Beschreibung, Name und allgemeineren Suchwörtern; passt die Kalorienzahl nicht zur Schätzung der KI,
// wird der ähnlichste Eintrag genommen und die Hauptwerte durch die Schätzung ersetzt; gibt es gar nichts, gilt die Schätzung.
// Kandidaten aus der Datenbank für ein Lebensmittel der KI: genaue Beschreibung, Name, allgemeinere Suchwörter, Alltagsliste
function foodCands(x, g) {
  const local = parseFoods(`${g || 100} g ${x.name}`, false);
  const seen = new Map();
  const add = (nm, v, t) => { const o = seen.get(nm); if (!o || o.t < t) seen.set(nm, { nm, v, t }); };
  for (const q of [x.bls, x.name, ...(Array.isArray(x.alt) ? x.alt : [])]) for (const c of blsCands(q, 8)) add(c.x[0], c.x[1], q === x.bls ? c.sc + 0.05 : q === x.name && x.bls ? c.sc - 0.08 : c.sc - 0.1);
  if (local.length === 1 && !local[0].unknown && local[0].v && !/^Ähnlich/.test(local[0].src || '')) add(local[0].src && local[0].src !== 'BLS' ? local[0].src : local[0].name, local[0].v, 0.85);
  // Allgemeinere Wörter der KI auch in der eigenen Liste der Alltags-Lebensmittel suchen (Brötchen → Weizenbrötchen)
  for (const q of Array.isArray(x.alt) ? x.alt : []) { const ws = norm(String(q).replace(/[-–\/]/g, ' ')).split(' ').filter(Boolean), m = ws.length && findExact(ws);
    if (m && m.n === ws.length && !/^Ähnlich|eigenes produkt/i.test(m.f.src || '')) add(m.f.src && m.f.src !== 'BLS' ? m.f.src : m.f.name, m.f.v, 0.85); }
  return { local, seen };
}
function aiFood(x, g, tol = 0.3) {
  const name = cap(String(x.name || '').trim()), amt = x.label || `${g} g`;
  const { local, seen } = foodCands(x, g);
  if (local.length === 1 && /eigenes produkt/i.test(local[0].src || '')) { local[0].amt = amt; local[0].gr = g; return local; }
  const est = x.kcal != null && +x.kcal > 0 ? aiVec(x) : null;
  // Abstand zur Schätzung der KI: Kalorien, dazu Eiweiß und Fett (damit z. B. ein Müsliriegel nicht als Proteinriegel durchgeht)
  const rel = (a, b, min) => Math.abs((a || 0) - b) / Math.max(b, min);
  const dk = c => est ? Math.max(rel(c.v[0], est[0], 40), x.protein != null ? rel(c.v[1], est[1], 8) * 0.5 : 0, x.fat != null ? rel(c.v[2], est[2], 8) * 0.4 : 0) : 0;
  let best = null, bs = -9;
  for (const c of seen.values()) { const s = c.t - 0.8 * Math.min(1, dk(c)); if (s > bs) { bs = s; best = c; } }
  const out = { name, amt, gr: g, portion: g, piece: g, check: x.sicher === false };
  if (best && best.t >= 0.8 && dk(best) <= tol && !x.eigeneWerte) return [{ ...out, v: best.v, src: best.nm }];
  if (best && best.t >= 0.5 && est) return [{ ...out, v: mixV(best.v, est), src: x.eigeneWerte ? 'Deine Werte' : `Ähnlich wie ${best.nm}, Werte angepasst` + refTxt(x) }];
  if (est) return [{ ...out, v: est, src: x.eigeneWerte ? 'Deine Werte' : 'Von der KI geschätzt' }];
  if (local.length) { if (local.length === 1) { local[0].amt = amt; local[0].gr = g; } return local; }
  return [{ ...out, v: null, unknown: true, src: '' }];
}
// Zweiter Schritt (Jakob, Dez. 2026: „Apfel“ wurde „Apfel gedünstet“, Süßkartoffel „Kartoffel“, Hack „Rind Bug“):
// Die KI sieht die Kandidaten aus der Datenbank und wählt selbst den richtigen oder keinen. Stimmt das Lebensmittel,
// aber eine genannte Angabe nicht (Milch 0,7 %, Hack 5 % Fett), werden Kalorien und Makros aus ihrer Schätzung übernommen.
async function aiMatch(xs) {
  if (typeof aiCall !== 'function' || aiState === false || !xs.length) return null;
  const lists = xs.map(x => {
    const { local, seen } = foodCands(x, Math.max(1, Math.round(+x.grams || 100)));
    const cs = [...seen.values()].sort((a, b) => b.t - a.t).slice(0, 7);
    if (local.length === 1 && /eigenes produkt/i.test(local[0].src || '') && local[0].v) cs.unshift({ nm: local[0].name + ' (eigenes Produkt)', v: local[0].v, own: local[0] });
    return cs;
  });
  if (!lists.some(l => l.length)) return null;
  const n1 = v => Math.round(v || 0);
  const txt = xs.map((x, i) => `Lebensmittel ${i}: gesagt „${x.label ? x.label + ' ' : ''}${x.name}“, gemeint „${x.bls || x.name}“, Schätzung je 100 g: ${n1(x.kcal)} kcal, ${n1(x.protein)} g Eiweiß, ${n1(x.fat)} g Fett, ${n1(x.carbs)} g KH\n` +
    (lists[i].length ? lists[i].map((c, k) => `  ${k}: ${c.nm} (${n1(c.v[0])} kcal, ${n1(c.v[1])} g Eiweiß, ${n1(c.v[2])} g Fett, ${n1(c.v[3])} g KH)`).join('\n') : '  keine Kandidaten')).join('\n');
  const d = await aiCall('match', { text: txt }).catch(() => null);
  if (!d || !Array.isArray(d.picks)) return null;
  return xs.map((x, i) => { const p = d.picks.find(q => +q.i === i); return { cands: lists[i], wahl: p ? +p.wahl : null, anpassen: !!(p && p.anpassen) }; });
}
// Ergebnis der Zuordnung in einen Eintrag umwandeln; ohne Ergebnis wie bisher (aiFood)
function aiFoodPicked(x, g, m) {
  if (!m || m.wahl == null || isNaN(m.wahl)) return aiFood(x, g);
  const name = cap(String(x.name || '').trim()), amt = x.label || `${g} g`;
  const out = { name, amt, gr: g, portion: g, piece: g, check: x.sicher === false };
  const est = x.kcal != null && +x.kcal > 0 ? aiVec(x) : null;
  const c = m.wahl >= 0 ? m.cands[m.wahl] : null;
  if (x.eigeneWerte && est) return [{ ...out, v: c ? mixV(c.v, est) : est, src: 'Deine Werte' }];
  if (c && c.own) { const f = Object.assign({}, c.own, { amt, gr: g }); return [f]; }
  if (c && m.anpassen && est) return [{ ...out, v: mixV(c.v, est), src: `Ähnlich wie ${c.nm}, Werte angepasst` + refTxt(x) }];
  // Kalorien und Makros wie auf dem Etikett (Schätzung der KI), Vitamine und Mineralstoffe aus der Datenbank (Jakob: BLS-Lachs 180 kcal, Supermarkt 205 bis 220)
  if (c && est && Math.abs(c.v[0] - est[0]) > Math.max(8, est[0] * 0.05)) return [{ ...out, v: mixV(c.v, est), src: `${c.nm}, Werte wie im Supermarkt` + refTxt(x) }];
  if (c) return [{ ...out, v: c.v, src: c.nm }];
  if (est) return [{ ...out, v: est, src: x._web ? `Nachgeschlagen: ${x._web}` : x._off ? `Packungswerte von ${x._off} Produkten (Open Food Facts)` : 'Von der KI geschätzt' }];
  return [{ ...out, v: null, unknown: true, src: '' }];
}
const refTxt = x => x._web ? `, nachgeschlagen: ${x._web}` : x._off ? `, Packungswerte von ${x._off} Produkten` : '';
function findFuzzy(words) {
  if (!blsAll) return null;
  const ws = words.filter(w => w.length >= 4); if (!ws.length) return null;
  const hits = blsAll.filter(([n]) => { const k = norm(n); return !isComposite(n) && ws.every(w => k.includes(w.replace(/(n|en|e)$/, ''))); }).map(x => [x, blsRank(x[0], ws)]).sort((a, b) => a[1] - b[1]).map(x => x[0]);
  return hits[0] ? { name: cap(ws.join(' ')), src: hits[0][0], v: hits[0][1], portion: 100, piece: 100 } : null;
}
function findFood(words) { const x = findExact(words); return x ? x.f : findFuzzy(words); }
// Mehrere Lebensmittel in einem Stück Text, z. B. „Kokos Rosinen Mix“ oder „Whey Shake“: alle bekannten herausziehen
function findFoods(words) {
  const out = []; let rest = words.slice();
  for (let i = 0; i < 4 && rest.length; i++) { const x = findExact(rest); if (!x) break; if (!out.some(o => o.src === x.f.src)) out.push(x.f); rest.splice(x.s, x.n); }
  if (out.length) return out;
  const f = findFuzzy(words); return f ? [f] : [];
}
function displayName(ph, bls) {
  if (/^Whey/.test(bls)) return 'Whey-Protein';
  const last = ph.split(' ').pop();
  for (const tok of bls.split(/[\s,()/]+/)) { const nt = norm(tok); if (nt.endsWith(last) && nt.length >= last.length) { const word = tok.slice(tok.length - last.length); return cap(ph.split(' ').slice(0, -1).concat(word).join(' ')); } }
  const fix = { kase: 'Käse', brotchen: 'Brötchen', musli: 'Müsli', kasekuchen: 'Käsekuchen', apfel: 'Apfel', mohren: 'Möhren', gummibarchen: 'Gummibärchen', nusse: 'Nüsse', doner: 'Döner', ruhrei: 'Rührei', hahnchen: 'Hähnchen', platzchen: 'Plätzchen', huttenkase: 'Hüttenkäse', konfiture: 'Konfitüre', weissbrot: 'Weißbrot', weisswein: 'Weißwein', weissbier: 'Weißbier', tomatensosse: 'Tomatensoße', sosse: 'Soße', nudelsosse: 'Nudelsoße', bolognesesosse: 'Bolognesesoße', gemusesuppe: 'Gemüsesuppe', mussli: 'Müsli', susskartoffeln: 'Süßkartoffeln' };
  return cap(ph.split(' ').map(w => fix[w] || w).join(' '));
}
function gramsFor(f, num, unitG, size) { const base = unitG != null ? unitG : f.piece || f.portion || 100; return Math.round((num != null ? num : (unitG != null ? 1 : 0)) * base * size || f.portion * size); }
function parseFoods(raw, isSide) {
  const lw = raw.toLowerCase().replace(/[-–\/+&]/g, ' ').replace(/(\d)\s*(g|ml|kg|l)\b/g, '$1 $2');
  let words = norm(lw).split(' ').filter(Boolean);
  let size = /\b(gro(ß|ss)e?[nmrs]?|riesige?[nmrs]?)\b/.test(lw) ? 1.4 : /\bkleine?[nmrs]?\b/.test(lw) ? 0.7 : 1;
  words = words.filter(w => !/^(gross|grosse|grossen|grosser|grosses|kleine|kleinen|kleiner|kleines|klein|riesig|riesige|riesigen)$/.test(w));
  let num = null, unitG = null, unitW = '';
  const amtIdx = words.findIndex(w => /^\d+(\.\d+)?$/.test(w) || DNUM[w] != null);
  if (amtIdx >= 0) { const w = words[amtIdx]; num = /^\d/.test(w) ? +w : DNUM[w]; if (w === 'ein' && words[amtIdx + 1] === 'paar') { num = 3; words.splice(amtIdx + 1, 1); } words.splice(amtIdx, 1); }
  const ui = words.findIndex(w => DUNIT.some(([re]) => re.test(w)));
  let unitFn = null; if (ui >= 0) { unitW = words[ui]; unitFn = DUNIT.find(([re]) => re.test(unitW))[1]; words.splice(ui, 1); }
  words = words.filter(w => !DFILL.has(w) && w.length > 1);
  if (!words.length) return [];
  const fs = findFoods(words);
  if (!fs.length) return [{ name: cap(words.join(' ')), amt: amtText(num, unitW), gr: null, v: null, src: '', unknown: true }];
  // Nudeln, Reis und Getreide mit Grammangabe: trocken gewogen, also Werte roh statt gekocht
  if (/^(g|gr|gramm|kg)$/.test(unitW)) for (const f of fs) if (/gekocht/.test(f.src || '') && /teigwaren|reis|couscous|bulgur|quinoa|linse|hirse/i.test(f.src)) {
    const raw = blsCands(f.src.replace(/,?\s*gekocht.*$/, ' roh'), 3).find(c => /roh/.test(c.x[0])); if (raw) { f.src = raw.x[0]; f.v = raw.x[1]; } }
  const k = fs.length;
  return fs.map(f => {
    let gr;
    if (unitFn) unitG = unitFn(f);
    if (num == null && unitG == null) gr = Math.round((isSide ? Math.min(f.portion, f.piece || f.portion) : f.portion) * size / (k > 1 ? 1.5 : 1));
    else if (unitG == null) gr = Math.round(num * (f.piece || f.portion) * size / k);
    else gr = Math.round((num == null ? 1 : num) * unitG * size / k);
    const amt = k > 1 ? (num != null || unitW ? `${fmtInt(gr)} g` : 'eine Portion') : amtText(num, unitW) || 'eine Portion';
    return { name: f.name, amt, gr, v: f.v, src: f.src, portion: f.portion, piece: f.piece };
  });
}
function parseFoodChunk(raw, isSide) { return parseFoods(raw, isSide)[0] || null; }
function amtText(num, unitW) { if (num == null && !unitW) return ''; const n = num == null ? 1 : num; return (n === 0.5 ? '½' : String(n).replace('.', ',')) + (unitW ? ' ' + (/^(g|gr|ml|kg|l)$/.test(unitW) ? unitW : cap(unitW)) : ''); }
function parseDiary(text, ds) {
  const out = { foods: [], plans: {} };
  const t = (text || '').replace(/(\d),(\d)/g, '$1.$2');
  const chunks = t.split(/[,;\n.!?]+|\s(?:und dann|und|dann|danach|außerdem|ausserdem|sowie|plus|später|zum frühstück|zum mittag(?:essen)?|zum abendessen|als nachtisch|mittags|abends|morgens|nachmittags)\s/i).map(s => s && s.trim()).filter(Boolean);
  const plans = planOn(ds).map(p => ({ p, words: norm(p.title).split(' ').filter(w => w.length >= 4) }));
  const recs = recipes.filter(r => recipeNutrition(r).ok).map(r => ({ r, words: norm(r.title).split(' ').filter(w => w.length >= 4) }));
  const hit = (c, words) => { const nc = norm(c); return words.length && words.every(w => nc.includes(w) || nc.includes(w.replace(/(n|en|e|s)$/, ''))); };
  for (const c of chunks) {
    const pm = plans.find(x => hit(c, x.words));
    if (pm) { out.plans[pm.p.id] = factorOf(c.toLowerCase()); continue; }
    const rm = /rezept/i.test(c) && recs.find(x => hit(c.replace(/rezept/ig, ''), x.words));
    if (rm) { const fac = factorOf(c.toLowerCase()) || 1; const n = recipeNutrition(rm.r); out.foods.push({ name: rm.r.title, amt: (fac === 1 ? '1' : String(fac).replace('.', ',')) + ' Portion', gr: Math.round(100 * fac), v: n.per, src: 'Euer Rezept', portion: 100, piece: 100, recipe: true }); continue; }
    const parts = c.split(/\s+mit\s+|\s+und\s+/i);
    let main = null;
    parts.forEach((pt, k) => { for (const f of parseFoods(pt, k > 0)) { if (!main) main = f; else if (main && /kaffee|tee|cappuccino|espresso/i.test(main.src || '') && /milch|drink|sahne/i.test(f.src || '') && !/\d/.test(pt)) { f.gr = 30; f.amt = 'ein Schuss'; } out.foods.push(f); } });
  }
  return out;
}
function regrams(f) {
  const lw = (f.amt || '').toLowerCase().replace('½', '0.5').replace(',', '.');
  const ws = norm(lw.replace(/(\d)\s*(g|ml|kg|l)\b/g, '$1 $2')).split(' ').filter(Boolean);
  let num = null, unitFn = null;
  for (const w of ws) { if (num == null && (/^\d+(\.\d+)?$/.test(w) || DNUM[w] != null)) num = /^\d/.test(w) ? +w : DNUM[w]; else { const u = DUNIT.find(([re]) => re.test(w)); if (u) unitFn = u[1]; } }
  const fb = { portion: f.portion || 100, piece: f.piece || f.portion || 100 };
  if (f.recipe) { f.gr = Math.round(100 * (num == null ? 1 : num)); return; }
  if (unitFn) f.gr = Math.round((num == null ? 1 : num) * unitFn(fb));
  else if (num != null) f.gr = Math.round(num * fb.piece);
}

// Live-Diktat des Geräts nur für diese Sitzung abschalten, wenn es verweigert wird (früher dauerhaft, dann kam der Text nur noch stückweise)
const kcalAt = (v, g) => v && g ? Math.round(v[0] * g / 100) : 0;
let LIVE_OFF = false; try { if (LS.get('ep_livesr') === 'off') LS.set('ep_livesr', ''); } catch (x) { }
// Gedächtnis (Jakob, Dez. 2026): Wie diese Person ein Lebensmittel zuletzt eingetragen hat, gilt beim nächsten Mal wieder,
// ohne Rückfrage („mein Lachs“). Zählt nur, was mit der neuen Auswertung (Feld t) oder von Hand eingetragen/korrigiert wurde.
const memKey = s => norm(String(s || '').replace(/\(.*?\)/g, '')).replace(/\b(roh|frisch|mit haut|ohne haut)\b/g, '').trim();
function habitIndex(who) {
  const m = new Map();
  for (const [id, e] of Object.entries(diary)) {
    if (!id.startsWith(who + '_')) continue; const ds = id.slice(who.length + 1);
    for (const f of (e && e.foods) || []) {
      if (!f || !f.t || !f.v || !f.name || f.recipe) continue; const k = memKey(f.name); if (!k) continue;
      const o = m.get(k); if (!o || o.t < f.t) m.set(k, { name: f.name, src: f.src || '', v: f.v, t: f.t, ds });
    }
  }
  return m;
}
// Nur die gewohnten Lebensmittel, die im Gesagten vorkommen, gehen an die KI (hält die Anfrage klein)
function habitContext(who, said) {
  const s = ' ' + norm(said) + ' ', out = [];
  for (const [k, x] of habitIndex(who)) { const ws = k.split(' ').filter(w => w.length >= 3); if (ws.length && ws.every(w => s.includes(w.replace(/(n|en|e|s)$/, '')))) out.push(`- ${x.name}: ${x.src ? x.src + ', ' : ''}${Math.round(x.v[0])} kcal, ${fmtInt(x.v[1])} g Eiweiß, ${fmtInt(x.v[2])} g Fett, ${fmtInt(x.v[3])} g KH je 100 g`); }
  return out.length ? 'Gewohnt (so trägt die Person diese Lebensmittel normalerweise ein):\n' + out.slice(0, 30).join('\n') : '';
}
// KI-Zeilen in Einträge umwandeln: Datenbank-Zuordnung, Gruppe (Bratfett gehört zum Gericht), Rückfrage mit Auswahl
// Stückzahl ohne Gewicht („2 Äpfel“, „1 Ei“): Gramm aus der eigenen Liste der Stückgewichte statt aus der Schätzung der KI
// (Jakob, Dez. 2026: aus 2 Äpfeln wurden 300 g). Gibt die Gramm zurück oder null.
function pieceGrams(x) {
  const lab = norm(String(x.label || '').replace(/(\d),(\d)/g, '$1.$2').replace(/½/g, '0.5'));
  if (!lab || /\b(g|gr|gramm|kg|ml|l|liter|el|tl|essloffel|teeloffel|handvoll|portion|portionen|teller|becher|glas|tasse|schale|schussel|scheibe|scheiben|packung|dose|flasche|riegel|tafel|kugel|scoop|messloffel)\b/.test(lab)) return null;
  const w = lab.split(' ').find(t => /^\d+(\.\d+)?$/.test(t) || DNUM[t] != null); if (!w) return null;
  const num = /^\d/.test(w) ? +w : DNUM[w]; if (!(num > 0) || num > 20) return null;
  const ws = norm(String(x.name || '')).split(' ').filter(Boolean); if (!ws.length) return null;
  const m = findExact(ws); if (!m || m.n !== ws.length || /^Ähnlich/.test(m.f.src || '')) return null;
  const pc = m.f.piece; if (!pc || pc === 100 && !DF_IDX.has(ws.join(' '))) return null;
  const size = /\b(gross|grosse|grossen|grosser|riesig)/.test(lab) ? 1.3 : /\bklein/.test(lab) ? 0.75 : 1;
  return Math.round(num * pc * size);
}
// Markenprodukte (z. B. „ESN Designer Bar“): Werte von der Packung über Open Food Facts statt einer Schätzung
async function brandFood(x) {
  if (!x.marke || typeof offSearch !== 'function') return null;
  const q = String(x.marke).trim(); if (q.length < 3) return null;
  const r = await Promise.race([offSearch(q), new Promise(res => setTimeout(() => res(null), 5000))]).catch(() => null);
  if (!r || !r.length) return null;
  const ws = norm(q).split(' ').filter(w => w.length >= 3);
  const ok = r.filter(p => { const k = norm(`${p.brand} ${p.name}`); return ws.filter(w => k.includes(w)).length >= Math.max(1, Math.ceil(ws.length * 0.6)); });
  if (!ok.length) return null;
  const est = +x.kcal || 0;
  ok.sort((a, b) => (est ? Math.abs(a.v[0] - est) - Math.abs(b.v[0] - est) : 0));
  return ok[0];
}
// Hat die Person selbst Nährwerte genannt („höchstens 20 g Fett, etwa 18 g Eiweiß auf 100 g“)? Die KI sagt es je Lebensmittel
// (werte_genannt); fehlt die Angabe, entscheidet der Text. „200 g Protein Pudding“ zählt nicht.
const SAID_KCAL = /\d\s*(kcal|kalorien)|(kcal|kalorien)\D{0,14}\d/i;
const SAID_MACRO = /\d[\d.,]*\s*(g|gramm|%|prozent)?\s*(fett|eiwei(ß|ss)|kohlenhydrate?|carbs|zucker)\b|\b(fett|eiwei(ß|ss)|protein|kohlenhydrate?|carbs)\b\D{0,14}\d/i;
function markOwn(xs, said) {
  for (const x of xs) {
    x.eigeneWerte = typeof x.werte_genannt === 'boolean' ? x.werte_genannt : !!said && xs.length === 1 && (SAID_KCAL.test(said) || SAID_MACRO.test(said));
    if (!x.eigeneWerte) continue;
    x.sicher = true; delete x.frage; delete x.optionen;
    // Fett/Eiweiß genannt, Kalorien nicht: Kalorien müssen dazu passen
    const k = 4 * (+x.protein || 0) + 4 * (+x.carbs || 0) + 9 * (+x.fat || 0);
    if (k > 0 && !SAID_KCAL.test(said || '') && Math.abs(k - (+x.kcal || 0)) > Math.max(15, k * 0.12)) x.kcal = Math.round(k);
  }
}
async function buildFoodsFor(xs, who, said, note) {
  markOwn(xs, said);
  const out = [], gidOf = {}, mem = who ? habitIndex(who) : new Map(), now = Date.now();
  for (const x of xs) { const pg = pieceGrams(x); if (pg) { x.grams = pg; x.stueck = true; } }
  // Gewohntes direkt übernehmen (keine Datenbank-Suche, keine Rückfrage)
  const memOf = x => x.gewohnt && !x.eigeneWerte ? mem.get(memKey(x.name)) || [...mem.values()].find(m => memKey(m.name).includes(memKey(x.name)) || memKey(x.name).includes(memKey(m.name))) : null;
  const rest = xs.filter(x => !memOf(x));
  // Packungswerte nachschauen und als Schätzung nehmen (nicht bei eigenen Produkten und selbst genannten Werten)
  await Promise.all(rest.map(async x => {
    if (x.eigeneWerte || (typeof findMine === 'function' && findMine(norm(x.name || '').split(' '))) || !needsRef(x)) return;
    const r = await offRef(x.name).catch(() => null); if (!r) return;
    [['kcal', 0], ['protein', 1], ['fat', 2], ['carbs', 3], ['fiber', 4], ['sugar', 5], ['sat_fat', 6], ['salt', 7]].forEach(([k, i]) => { if (r.v[i] > 0 || i < 4) x[k] = r.v[i]; });
    x._off = r.n;
  }));
  // Unsicheres im Netz nachschlagen (Jakob, Dez. 2026: „wenn ich die Kalorien richtig schätzen kann, kann eine KI das auch“).
  // Nur, was die KI selbst als unsicher markiert oder wofür es weder festen Eintrag noch Packungswerte gibt.
  const look = rest.filter(x => !x.eigeneWerte && !x.gewohnt && !(typeof findMine === 'function' && findMine(norm(x.name || '').split(' '))) && (x.sicher === false || (needsRef(x) && !x._off && !x.marke))).slice(0, 4);
  if (look.length && typeof aiCall === 'function' && aiState !== false) {
    if (note) note('Ich schlage nach …');
    const q = look.map((x, i) => `${i + 1}. ${x.name} (${x.label || Math.round(+x.grams || 100) + ' g'}, gegessen ${Math.round(+x.grams || 100)} g). Beschreibung: ${x.bls || x.name}${x.marke ? ', Marke ' + x.marke : ''}. Schätzung je 100 g: ${Math.round(+x.kcal || 0)} kcal, ${fmtInt(+x.protein || 0)} g Eiweiß, ${fmtInt(+x.fat || 0)} g Fett, ${fmtInt(+x.carbs || 0)} g KH.${x.frage ? ' Offene Frage der ersten Schätzung: ' + x.frage : ''}`).join('\n');
    const d = await Promise.race([aiCall('nachschlagen', { text: `Gesagt: „${said || ''}“\n\n${q}` }), new Promise(res => setTimeout(() => res(null), 45000))]).catch(() => null);
    for (const w of (d && d.foods) || []) {
      const x = look[(+w.i || 0) - 1]; if (!x || !(+w.kcal > 0) || +w.kcal > 950) continue;
      ['kcal', 'protein', 'fat', 'carbs', 'sugar', 'fiber', 'salt', 'sat_fat'].forEach(k => { if (w[k] != null && isFinite(+w[k])) x[k] = +w[k]; });
      if (w.grams > 0 && !x.stueck && !/\d\s*(g|ml)\b/i.test(x.label || '')) x.grams = +w.grams;
      x._web = String(w.quelle || 'Internet').slice(0, 60);
      if ((w.optionen || []).length >= 2) x.optionen = w.optionen; // Sorten bleiben in den Details wählbar, gefragt wird nicht
      x.sicher = true; delete x.frage;
    }
  }
  const [ms, brands] = await Promise.all([rest.length ? aiMatch(rest).catch(() => null) : null, Promise.all(xs.map(x => memOf(x) || x.eigeneWerte ? null : brandFood(x).catch(() => null)))]);
  for (const [i, x] of xs.entries()) {
    let g = Math.max(1, Math.round(+x.grams || 100)), fs;
    const gid = Math.random().toString(36).slice(2, 9), hm0 = memOf(x), k = rest.indexOf(x), b = brands[i], own = typeof findMine === 'function' && findMine(norm(x.name || '').split(' '));
    const brand = b && !own && !hm0;
    if (hm0) fs = [{ name: hm0.name, amt: x.label || `${g} g`, gr: g, portion: g, piece: g, v: hm0.v.slice(), src: hm0.src || 'Wie zuletzt eingetragen' }];
    else if (brand) {
      const cnt = (String(x.label || '').match(/^\s*(\d+)/) || [])[1];
      if (b.portion && cnt && !/\d\s*(g|ml)\b/i.test(x.label || '')) g = +cnt * b.portion;
      fs = [{ name: cap(String(x.name || b.name).trim()), amt: x.label || `${g} g`, gr: g, portion: b.portion || g, piece: b.portion || g, v: b.v, src: `${b.brand ? b.brand + ' ' : ''}${b.name} (Packungswerte, Open Food Facts)` }];
    } else fs = ms ? aiFoodPicked(x, g, ms[k]) : aiFood(x, g);
    fs.forEach(f => { f.gid = gid; f.check = false; f.t = now; });
    if (fs.length === 1 && !hm0 && !brand) { const o = foodOpts(x, fs[0]); if (o) fs[0].opts = o; } // andere Sorten stehen in den Details, gefragt wird nicht
    gidOf[norm(x.name || '')] = gid; out.push(...fs.map(f => [f, x]));
  }
  for (const [f, x] of out) if (x.zu && gidOf[norm(x.zu)]) f.gid = gidOf[norm(x.zu)];
  return out.map(([f]) => f);
}
// Jakob, 24. Dez. 2026: „bei jeder Scheiße kommt diese Frage“. Die beste Schätzung wird eingetragen und fertig;
// die anderen Sorten, die die KI kennt, stehen mit ihren Werten in den Details des Lebensmittels zum Umstellen.
function foodOpts(x, f) {
  if (x.eigeneWerte) return null;
  // Stückzahl mit Standardgewicht gerechnet: keine reine Größen-Frage (Jakob: lieber vernünftiger Standard als Nachfragen)
  if (x.stueck && (x.optionen || []).every(o => o && o.grams && !o.bls && o.kcal == null)) return null;
  const opts = (x.optionen || []).filter(o => o && o.label).map(o => {
    const gr = o.grams ? Math.max(1, Math.round(+o.grams)) : null; let v = f.v, src = f.src;
    if (o.bls || o.kcal != null) { const m = aiFood({ name: x.name, bls: o.bls || x.bls, alt: x.alt, kcal: o.kcal != null ? o.kcal : x.kcal, protein: o.protein != null ? o.protein : x.protein, fat: o.fat != null ? o.fat : x.fat, carbs: o.carbs != null ? o.carbs : x.carbs }, gr || f.gr, 0.1)[0]; if (m && m.v) { v = m.v; src = m.src; } }
    return { label: o.label, v, src, gr };
  }).filter(o => o.v);
  // Nur fragen, wenn es bei der gegessenen Menge mehr als 30 kcal ausmacht (Jakob)
  if (opts.length >= 2) { const ks = opts.map(o => kcalAt(o.v, o.gr || f.gr)); if (Math.max(...ks) - Math.min(...ks) <= 30) return null; }
  return opts.length >= 2 ? opts.slice(0, 4) : null;
}

// Essen ohne Fenster eintragen (Assistent): gleiche Auswertung wie im Eintragen-Fenster, Rückfragen bleiben am Eintrag
// und erscheinen beim nächsten Öffnen. Vorher den Stand aus der Datenbank holen, damit nichts überschrieben wird.
async function logFoodText(name, ds, said, orig) {
  await loadBls().catch(() => { });
  let r = null;
  if (typeof aiCall === 'function' && aiState !== false) {
    const ps = planOn(ds), rs = recipes.filter(x => recipeNutrition(x).ok);
    const ctx = (ps.length ? 'Geplant für diesen Tag:\n' + ps.map(p => `- ${p.title} (id ${p.id})`).join('\n') + '\n' : '') + (rs.length ? 'Eigene Rezepte: ' + rs.map(x => x.title).slice(0, 80).join(', ') : '') + (myFoods.length ? '\n' + myFoodsContext() : '') + '\n' + habitContext(name, said)
      // Was die Person wirklich geschrieben hat: dort stehen ihre Nährwerte, auch wenn der Assistent sie weggelassen hat
      + (orig && orig !== said ? `\nOriginalnachricht der Person (nur für genannte Nährwerte und Sorten beachten, nichts daraus zusätzlich eintragen): „${orig.slice(0, 1500)}“` : '');
    const d = await aiCall('diary', { text: said, context: ctx }).catch(() => null);
    if (d) {
      r = { foods: [], plans: {} };
      for (const p of d.plans || []) if (ps.some(x => x.id === p.id)) r.plans[p.id] = Math.max(0, +p.factor || 1);
      for (const x of /rezept/i.test(said) ? d.recipes || [] : []) { const rr = rs.find(y => norm(y.title) === norm(x.title || '')); if (!rr) continue; const fac = +x.factor || 1; const n = recipeNutrition(rr); r.foods.push({ name: rr.title, amt: (fac === 1 ? '1' : String(fac).replace('.', ',')) + ' Portion', gr: Math.round(100 * fac), v: n.per, src: 'Euer Rezept', portion: 100, recipe: true }); }
      r.foods.push(...await buildFoodsFor(d.foods || [], name, orig || said));
    }
  }
  if (!r) r = parseDiary(said, ds);
  const id = name + '_' + ds, ref = db.collection('diary').doc(id);
  const cur = (await ref.get()).data() || diary[id] || { person: name, date: ds, text: '', foods: [], plans: {} };
  const e = JSON.parse(JSON.stringify(cur)); e.foods = e.foods || []; e.plans = e.plans || {};
  e.foods.unshift(...r.foods); Object.assign(e.plans, r.plans); e.text = [e.text, said].filter(Boolean).join('\n');
  await ref.set(e); diary[id] = e;
  return r;
}

// Standard-Mahlzeiten (Sammlung `vorlagen`): Name und was drin ist (mit Mengen). Speichert sich beim Tippen,
// öffnet sich als Unterseite, damit Wischen zurück dorthin führt, wo man herkam (Jakob, Dez. 2026)
function tplEdit(name, v, text0, onBack) {
  const id = v ? v.id : 'v' + Date.now().toString(36); let saved = !!v;
  const ni = h('input', { class: 'nwin', value: v ? v.name : '', placeholder: 'Name, z. B. Frühstück', autocomplete: 'off', enterkeyhint: 'next' });
  const ti = h('textarea', { class: 'nwtext', rows: '4', placeholder: 'Was drin ist, mit Mengen. z. B. 80 g Haferflocken, 250 ml Milch 1,5 %, 1 Apfel' }); ti.value = v ? v.text : (text0 || '');
  const save = () => { const n = cap(ni.value.trim()), t = ti.value.trim(); if (!n || !t) return;
    db.collection('vorlagen').doc(id).set({ who: name, name: n, text: t, created: v ? v.created || Date.now() : Date.now() }); saved = true; };
  let tm = 0; const later = () => { clearTimeout(tm); tm = setTimeout(save, 400); };
  ni.addEventListener('input', later); ti.addEventListener('input', later);
  const grow = () => { ti.style.height = 'auto'; ti.style.height = ti.scrollHeight + 'px'; }; ti.addEventListener('input', grow);
  const back = subSheet(v ? v.name : 'Neue Mahlzeit', [h('div', { class: 'nw' }, ni, h('div', { class: 'nwbody' }, h('div', { class: 'nwlbl', text: 'Inhalt' }), ti,
    h('div', { class: 'nwnote', text: 'Im Eintragen-Fenster trägt ein Tipp auf den Namen alles auf einmal ein.' }),
    saved ? h('button', { class: 'nwdel', onclick: () => { db.collection('vorlagen').doc(id).delete(); vorlagen = vorlagen.filter(x => x.id !== id); back(); } }, 'Löschen') : null))],
    () => { clearTimeout(tm); save(); if (onBack) setTimeout(onBack, 0); });
  setTimeout(grow, 0); if (!v) setTimeout(() => ni.focus(), 250);
}
// Einstellungen > Standard-Mahlzeiten
function tplPage(name) {
  const mine = vorlagen.filter(v => v.who === name).sort((a, b) => (a.created || 0) - (b.created || 0));
  return [h('div', { class: 'ln' }, ...mine.map(v => lrow({ class: 'lr col tap', onclick: () => tplEdit(name, v, '', refreshSet) },
      h('div', { class: 'top' }, h('span', { class: 'tx', text: v.name }), h('span', { class: 'chev', text: '›' })), h('div', { class: 'sub', text: v.text }))),
    lrow({ class: 'lr tap addr', onclick: () => tplEdit(name, null, '', refreshSet) }, plusDot(), h('span', { class: 'tx', text: 'Neu' }))),
    h('div', { class: 'sheetnote', text: 'Zum Beispiel dein Standard-Frühstück. Im Eintragen-Fenster stehen sie als Knöpfe, ein Tipp trägt alles ein. Der Assistent kennt sie auch.' })];
}
// Vorlage anlegen oder ändern: Name und was drin ist (mit Mengen). Wie „Neu“ bei den To-dos:
// zwei Textfelder ohne Kasten, speichert beim Tippen, leeres Feld = gelöscht (Jakob: kein Plus, keine Kästen)
function newTpl(name, text, v, after) {
  const docId = v ? v.id : 'v' + Date.now().toString(36); let saved = !!v;
  const ni = h('input', { class: 'nwin', value: v ? v.name : '', placeholder: 'Name, z. B. Frühstück', enterkeyhint: 'next', autocomplete: 'off' });
  const ti = h('textarea', { class: 'nwtxt', rows: '2', placeholder: 'Was gehört dazu? z. B. 80 g Haferflocken, 250 ml Milch 1,5 %, 1 Apfel' }); ti.value = v ? v.text : text || '';
  const grow = () => { ti.style.height = 'auto'; ti.style.height = ti.scrollHeight + 'px'; };
  const save = () => { const n = cap(ni.value.trim()), t = ti.value.trim();
    if (!n || !t) { if (saved && !n && !t) { db.collection('vorlagen').doc(docId).delete(); saved = false; } return; }
    db.collection('vorlagen').doc(docId).set({ who: name, name: n, text: t, created: v ? v.created || Date.now() : Date.now() }); saved = true; };
  let tmr = 0; const later = () => { clearTimeout(tmr); tmr = setTimeout(save, 400); };
  ni.addEventListener('input', later); ti.addEventListener('input', () => { grow(); later(); });
  ni.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); ti.focus(); } });
  openSheet(v ? 'Vorlage' : 'Neue Vorlage', [h('div', { class: 'nw' }, ni, ti, h('div', { class: 'nwnote', text: 'Ein Tipp auf die Vorlage trägt alles auf einmal ein. Speichert sich von selbst.' }))]);
  const x = $('#sheet .xclose'); if (x) { const o = x.onclick; x.onclick = () => { clearTimeout(tmr); save(); o && o(); if (after) after(); }; }
  // Oben „‹ Zurück“ führt ins Eintragen-Fenster zurück (Wischen nach unten/rechts ebenso)
  if (after) sheetBack = () => { clearTimeout(tmr); save(); after(); };
  setTimeout(() => { grow(); if (!v) ni.focus(); }, 60);
}
// Ladeanzeige: Kugel aus Punkten, die sich um zwei Achsen dreht (vorne groß und hell, hinten klein und blass).
// Läuft nur, solange die App nachdenkt; danach steht nichts still im Bild herum.
function dotSphere(size) {
  const dpr = Math.min(3, window.devicePixelRatio || 1), c = h('canvas', { class: 'orb', width: String(size * dpr), height: String(size * dpr) });
  c.style.width = c.style.height = size + 'px';
  const ctx = c.getContext('2d'), N = 64, pts = [], ga = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < N; i++) { const y = 1 - (i / (N - 1)) * 2, r = Math.sqrt(1 - y * y), t = ga * i; pts.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
  let raf = 0, t0 = 0;
  const frame = now => {
    if (!t0) t0 = now; const t = (now - t0) / 1000, a = t * 1.4, b = t * 0.9, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    const W = size * dpr, R = W * 0.38; ctx.clearRect(0, 0, W, W);
    const ps = pts.map(([x, y, z]) => { const x1 = x * ca + z * sa, z1 = -x * sa + z * ca, y1 = y * cb - z1 * sb, z2 = y * sb + z1 * cb; return [x1, y1, z2]; }).sort((p, q) => p[2] - q[2]);
    for (const [x, y, z] of ps) { const d = (z + 1) / 2; ctx.fillStyle = `rgba(${Math.round(30 + 170 * d)},${Math.round(180 + 70 * d)},${Math.round(155 + 80 * d)},${(0.25 + 0.75 * d).toFixed(2)})`; ctx.beginPath(); ctx.arc(W / 2 + x * R, W / 2 + y * R, (0.7 + 1.5 * d) * dpr, 0, 6.283); ctx.fill(); }
    raf = requestAnimationFrame(frame);
  };
  return { el: c, start() { if (!raf) { t0 = 0; raf = requestAnimationFrame(frame); } }, stop() { cancelAnimationFrame(raf); raf = 0; } };
}
function openDiary(name, ds, back) {
  const id = name + '_' + ds; const old = diary[id];
  const e = old ? JSON.parse(JSON.stringify(old)) : { person: name, date: ds, text: '', foods: [], plans: {} };
  e.plans = e.plans || {}; e.foods = e.foods || [];
  loadBls().catch(() => { });
  const pf = profiles[name]; const nd = pf ? needsOf(pf) : null;
  const dt = new Date(ds); const today = ymd(new Date()), yest = ymd(addDays(new Date(), -1));
  const dlabel = (ds === today ? 'Heute' : ds === yest ? 'Gestern' : WDL[dt.getDay()]) + `, ${dt.getDate()}. ${MON[dt.getMonth()]}`;
  // Speichert sich von selbst: nach jeder Änderung kurz warten, dann in die Datenbank
  let saveT = 0, saving = Promise.resolve(), dirty = false;
  const saveLbl = h('span', { class: 'dysave' });
  // Schutz vor Datenverlust: vor jedem Speichern den Stand in der Datenbank holen und alles,
  // was dort steht und hier nicht bekannt war (anderes Gerät, App noch nicht fertig geladen), behalten
  // Schlüssel unabhängig von der Reihenfolge der Angaben (die Datenbank sortiert sie um)
  const canon = x => Array.isArray(x) ? x.map(canon) : x && typeof x === 'object' ? Object.fromEntries(Object.keys(x).sort().map(k => [k, canon(x[k])])) : x;
  const key = x => JSON.stringify(canon(x));
  let base = new Set(e.foods.map(key)), basePlans = { ...e.plans }, baseText = e.text || '';
  const mergeServer = srv => {
    if (!srv) return false; let got = false;
    const have = new Set(e.foods.map(key));
    for (const f of srv.foods || []) { const k = key(f); if (!base.has(k) && !have.has(k)) { e.foods.push(f); have.add(k); got = true; } }
    for (const [pid, v] of Object.entries(srv.plans || {})) if (!(pid in basePlans) && !(pid in e.plans)) { e.plans[pid] = v; got = true; }
    const st = srv.text || ''; if (st && st !== baseText && !(e.text || '').includes(st)) { e.text = st + (e.text ? '\n' + e.text.replace(baseText, '').trim() : ''); got = true; }
    base = new Set((srv.foods || []).map(key).concat([...base])); basePlans = { ...(srv.plans || {}), ...basePlans }; baseText = st || baseText;
    return got;
  };
  const persist = (now) => {
    dirty = true; clearTimeout(saveT);
    const run = () => { saveT = 0; if (!dirty) return saving; dirty = false; saveLbl.textContent = '';
      saving = saving.then(async () => {
        const ref = db.collection('diary').doc(id);
        const srv = (await ref.get()).data();
        if (mergeServer(srv)) { drawPlans(); drawList(); drawSum(); }
        const copy = JSON.parse(JSON.stringify(e));
        await ref.set(copy); diary[id] = copy; base = new Set(copy.foods.map(key)); basePlans = { ...copy.plans }; baseText = copy.text || '';
      }).then(() => { saveLbl.textContent = ''; }, err => { console.error(err); dirty = true; saveLbl.textContent = 'Nicht gespeichert, keine Verbindung'; });
      return saving; };
    if (now) return run(); saveT = setTimeout(run, 500); return saving;
  };
  // Beim Öffnen frisch aus der Datenbank holen, falls die App noch nicht alles geladen hat
  db.collection('diary').doc(id).get().then(r => { if (mergeServer(r.data())) { diary[id] = JSON.parse(JSON.stringify(e)); drawPlans(); drawList(); drawSum(); } }).catch(() => { });
  const txt = h('textarea', { class: 'dyin', rows: '1', placeholder: 'Was hast du gegessen?', enterkeyhint: 'done' }); txt.value = '';
  const grow = () => { txt.style.height = 'auto'; txt.style.height = txt.scrollHeight + 'px'; };
  const stTxt = h('span', { class: 'dyst' }); const stBtn = h('button', { class: 'dygo hidden', type: 'button' });
  // Ladeanzeige: Kugel aus Punkten, die sich dreht, solange die App nachdenkt (Jakob, Dez. 2026)
  const orb = dotSphere(40);
  const status = h('div', { class: 'dystat hidden' }, orb.el, stTxt, stBtn);
  const setStatus = (t, btn, fn, busy) => { status.classList.toggle('hidden', !t && !btn); status.classList.toggle('busy', !!busy); busy ? orb.start() : orb.stop(); stTxt.textContent = t || ''; stBtn.classList.toggle('hidden', !btn); stBtn.textContent = btn || ''; stBtn.onclick = fn || null; };
  const listBox = h('div'), planBox = h('div'), sumBox = h('div', { class: 'dysum tap', role: 'button', 'aria-label': 'Nährstoffe an diesem Tag', onclick: () => { flush(); openDayNut(Math.max(0, Math.round((parseYmd(today) - parseYmd(ds)) / 864e5)), () => openDiary(name, ds, back)); } });
  const kcalOf = f => f.v && f.gr ? f.v[0] * f.gr / 100 : 0;
  // Eine Zeile Summe mit Balken über der Liste; Antippen öffnet alle Nährwerte des Tages (vorher zwei eigene Kästen ganz unten)
  const drawSum = () => {
    const kc = e.foods.reduce((a, f) => a + kcalOf(f), 0) + planOn(ds).reduce((a, p) => { const r = recipeOf(p); if (!r) return a; const n = recipeNutrition(r); return a + (n.ok ? n.per[0] * (e.plans[p.id] ?? 1) : 0); }, 0);
    sumBox.replaceChildren(h('div', { class: 'dykc' }, h('b', { text: fmtInt(kc) }), h('span', { text: nd ? `von ${fmtInt(nd.kcal)} kcal` : 'kcal' }), h('span', { class: 'chev', text: '›' })),
      nd ? h('div', { class: 'pbar' }, h('i', { style: `width:${Math.min(100, kc / nd.kcal * 100)}%` })) : '', saveLbl);
  };
  const changed = () => { drawSum(); persist(); };
  const drawPlans = () => {
    const ps = planOn(ds);
    planBox.className = ps.length ? 'dygrp' : 'hidden';
    planBox.replaceChildren(...(ps.length ? [h('h3', { text: 'Aus dem Plan' }), ...ps.map(p => h('div', { class: 'dplan' }, h('div', { class: 'dpt dyplt' }, h('span', { text: p.title + (recipeOf(p) ? '' : ' (ohne Rezept, zählt nicht mit)') }), h('button', { class: 'dydel', 'aria-label': 'Aus der Essenswoche löschen', onclick: async () => { if (!confirm(`„${p.title}“ aus der Essenswoche löschen?`)) return; delete e.plans[p.id]; await db.collection('plan').doc(p.id).delete().catch(showErr); plan = plan.filter(x => x.id !== p.id); drawPlans(); changed(); } }, ic('trash'))),
      h('div', { class: 'seg wide sm' }, ...[[0, '0'], [0.25, '¼'], [0.5, '½'], [0.75, '¾'], [1, '1'], [1.5, '1½']].map(([v, t]) => h('button', { class: Math.abs((e.plans[p.id] ?? 1) - v) < 0.01 ? 'on' : '', onclick: () => { e.plans[p.id] = v; drawPlans(); changed(); } }, t)))))] : []));
  };
  // Lebensmittel genauer wählen: Suche mit dem Namen vorausgefüllt, Treffer ersetzt die Werte
  const fixFood = f => { const g = { name: f.name }; pickProduct(g, () => { if (g.product) { f.v = g.product.v; f.src = g.product.name; f.unknown = false; f.check = false; delete f.q; if (!f.gr) { f.gr = 100; f.amt = '100 g'; } } drawQ(); drawList(); changed(); }); };
  // Gegessenes als einzelne Kacheln (Jakob, Dez. 2026): eine Zeile je Lebensmittel, gleiche Schrift, Antippen öffnet die Details
  const gTxt = f => f.gr ? `${fmtInt(f.gr)} g` : (f.amt || '');
  const drawList = () => {
    listBox.className = e.foods.length ? 'dyfoods' : 'hidden';
    listBox.replaceChildren(...e.foods.map(f => {
      // Lang drücken (Jakob, 20. Dez. 2026): Kachel zeigt rechts „Löschen“; Antippen woanders bricht ab
      const tile = h('div', { class: 'dyt' + (f.unknown ? ' unk' : ''), onclick: () => tile.classList.contains('del') ? drawList() : openFood(f) },
        h('span', { class: 'dytn' }, h('span', { class: 'dytnm' }, f.name, f.my ? h('span', { class: 'dytc' }, svgEl(CROWN_SVG)) : null), h('span', { class: 'dyta', text: f.unknown ? 'Nicht gefunden' : gTxt(f) })),
        f.unknown ? null : h('span', { class: 'dytk' }, h('b', { text: f.v && f.gr ? fmtInt(kcalOf(f)) : '–' }), ' kcal'),
        h('span', { class: 'chev', text: '›' }),
        h('button', { class: 'dytdel', 'aria-label': f.name + ' löschen', onclick: ev => { ev.stopPropagation(); haptic(); const i = e.foods.indexOf(f); if (i >= 0) e.foods.splice(i, 1); drawList(); changed(); toast(f.name + ' gelöscht'); } }, 'Löschen'));
      onLong(tile, () => { listBox.querySelectorAll('.dyt.del').forEach(x => x.classList.remove('del')); tile.classList.add('del'); });
      return tile;
    }));
  };
  // ---- Ein Lebensmittel im Detail: Menge, Nährwerte (Stift = selbst ändern), Krone = Standard-Produkt, Packung, Alternativen ----
  const NUT_MAIN = [[0, 'Kalorien', 'kcal'], [1, 'Eiweiß', 'g'], [2, 'Fett', 'g'], [6, 'davon gesättigt', 'g'], [3, 'Kohlenhydrate', 'g'], [5, 'davon Zucker', 'g'], [4, 'Ballaststoffe', 'g'], [7, 'Salz', 'g']];
  const nfmt = x => x >= 100 ? fmtInt(x) : x >= 10 ? String(Math.round(x)) : x >= 1 || x === 0 ? String(Math.round(x * 10) / 10).replace('.', ',') : String(Math.round(x * 100) / 100).replace('.', ',');
  const openFood = f => {
    let edit = false; const root = h('div', { class: 'fd' });
    const stdP = () => f.my && myFoods.find(x => x.id === f.my && isStd(x));
    const touched = () => { f.t = Date.now(); delete f.q; f.unknown = false; f.check = false; changed(); };
    let micOpen = false;
    // Änderungen an einem Standard-Produkt gelten auch dort
    const syncStd = () => { const p = stdP(); if (p) { p.v = f.v.slice(); saveMyFood(p).catch(() => { }); } };
    const setCrown = async () => {
      const p = stdP();
      try {
        if (p) { p.std = false; await saveMyFood(p); delete f.my; toast('Kein Standard-Produkt mehr'); }
        else { if (!f.v) return toast('Erst Nährwerte wählen'); const np = { name: f.name, v: f.v.slice(), portion: f.gr || null, alias: f.name, src: 'Eigen', std: true }; await saveMyFood(np); f.my = np.id; f.src = 'Eigenes Produkt'; toast(`${f.name} ist jetzt dein Standard`); }
      } catch (err) { return showErr(err); }
      touched(); draw();
    };
    // Packungswerte übernehmen (Foto oder Strichcode): Hauptwerte von der Packung, fehlende Vitamine aus der Datenbank; danach Standard
    const takePack = async (p, how) => {
      const v = (f.v || new Array(NV).fill(0)).slice(); for (let i = 0; i < NV; i++) if (i < 8 || p.v[i] > 0) v[i] = p.v[i] || 0;
      f.v = v; f.src = `${p.brand ? p.brand + ', ' : ''}${how}`; touched();
      const np = { ...(stdP() || {}), name: f.name, brand: p.brand || '', code: p.code || '', v: v.slice(), portion: p.portion || f.gr || null, alias: f.name, src: how === 'Strichcode' ? 'Strichcode' : 'Foto', std: true };
      try { await saveMyFood(np); f.my = np.id; toast('Übernommen und als Standard gemerkt'); } catch (err) { showErr(err); }
      draw();
    };
    const photo = () => { const fi = h('input', { type: 'file', accept: 'image/*' }); fi.style.display = 'none'; document.body.appendChild(fi);
      fi.addEventListener('change', async () => { const file = fi.files[0]; fi.remove(); if (!file) return; toast('Lese die Nährwerte …');
        try { const p = await labelFromPhoto(file); if (!p) return toast('Keine Nährwerttabelle erkannt. Nochmal gerade und näher versuchen.'); takePack(p, 'Foto der Packung'); } catch (err) { toast(err.message || 'Konnte das Foto nicht lesen'); } });
      fi.click(); };
    const scan = () => openScanner(async code => { toast('Suche das Produkt …'); let p = null; try { p = await offProduct(code); } catch (err) { return toast('Open Food Facts gerade nicht erreichbar'); }
      if (!p || !p.v) return toast('Zu diesem Strichcode gibt es keine Nährwerte. Fotografier die Tabelle.'); takePack(p, 'Strichcode'); });
    const useAlt = x => { const un = JSON.stringify(f); f.v = x.v; f.src = x.mine ? (x.brand ? `${x.brand}, eigenes Produkt` : 'Eigenes Produkt') : x.src === 'OFF' ? `${x.brand ? x.brand + ', ' : ''}Open Food Facts` : (x.bls || x.name); if (x.mine) f.my = x.id; else delete f.my; delete f.variant; touched(); draw(); setStatus(`${f.name}: ${x.name}`, 'Rückgängig', () => { const o = JSON.parse(un); Object.keys(f).forEach(k => delete f[k]); Object.assign(f, o); drawList(); changed(); setStatus('Zurückgenommen'); }); };
    function draw() {
      const v = f.v || [], g = f.gr || 0, k = x => x * g / 100;
      const amt = h('input', { class: 'fdamt', value: f.amt || (g ? `${fmtInt(g)} g` : ''), placeholder: 'Menge', enterkeyhint: 'done' });
      amt.addEventListener('keydown', ev => { if (ev.key === 'Enter') amt.blur(); });
      amt.addEventListener('change', () => { f.amt = amt.value; regrams(f); f.t = Date.now(); changed(); draw(); });
      const head = h('div', { class: 'fdhd' }, h('span', { class: 'st', text: edit ? 'Je 100 g' : `In ${fmtInt(g)} g` }),
        h('button', { class: 'fdpen' + (edit ? ' on' : ''), type: 'button', 'aria-label': 'Nährwerte selbst ändern', onclick: () => { edit = !edit; draw(); } }, svgEl(PEN_SVG)),
        crownBtn(!!stdP(), setCrown));
      const rows = NUT_MAIN.map(([i, nm, u]) => {
        const sub = /^davon/.test(nm);
        if (edit) { const inp = h('input', { class: 'fdin', value: v[i] ? String(Math.round(v[i] * 10) / 10).replace('.', ',') : '', placeholder: '0', inputmode: 'decimal' });
          inp.addEventListener('change', () => { f.v = (f.v || new Array(NV).fill(0)).slice(); f.v[i] = Math.max(0, +String(inp.value).replace(',', '.') || 0); if (!/selbst/.test(f.src || '')) f.src = (f.src ? f.src + ', ' : '') + 'Werte selbst geändert'; touched(); syncStd(); });
          return h('div', { class: 'fdr' + (sub ? ' fds' : '') }, h('span', { text: nm }), inp, h('span', { class: 'fdu', text: u })); }
        return h('div', { class: 'fdr' + (sub ? ' fds' : '') }, h('span', { text: nm }), h('b', { text: `${nfmt(k(v[i] || 0))} ${u}` }));
      });
      const refs = typeof REF !== 'undefined' ? REF : {};
      const micro = edit ? [] : Object.keys(refs).map(Number).filter(i => i > 7 && v[i] > 0).map(i => h('div', { class: 'fdr' }, h('span', { text: refs[i][1] }), h('b', { text: `${nfmt(k(v[i]))} ${refs[i][2]}` })));
      const vr = f.recipe || f.unknown ? null : varRow(f.name, f.variant, l => { const o = varVec(f.name, l); if (o) { f.variant = l; f.v = o[1]; f.src = o[2]; } touched(); draw(); });
      const altOk = x => x.v && !(x.mine && x.id === f.my) && norm(x.bls || x.name) !== norm(f.src || '');
      let alts = foodSearch(f.name).filter(altOk);
      // Wortendungen tolerieren („gebrannte Mandeln“ findet „Mandeln gebrannt“)
      if (alts.length < 4) { const st = norm(f.name).split(' ').map(w => w.replace(/(en|e|n|s)$/, '')).filter(w => w.length >= 3).join(' '); if (st) for (const x of foodSearch(st).filter(altOk)) if (!alts.some(y => norm(y.name) === norm(x.name))) alts.push(x); }
      alts = alts.slice(0, 6);
      // Dazu echte Packungen aus dem Supermarkt (Open Food Facts), kommen nach
      const offBox = h('div', { class: 'ln sep nobox' });
      if (!f.recipe && typeof offSearch === 'function') offSearch(f.name).then(r => { const rr = (r || []).slice(0, 5); if (rr.length) offBox.replaceChildren(...rr.map(x => foodRow(x, () => useAlt(x)))); }, () => { });
      const varBox = h('div', { class: 'ln sep nobox' });
      if (!f.recipe && alts.length < 4) foodVariants(f.name).then(r => varBox.replaceChildren(...r.map(x => foodRow(x, () => useAlt(x)))), () => { });
      root.replaceChildren(...[
        h('div', { class: 'fdtop' }, amt, h('span', { class: 'fdk', text: v[0] && g ? `${fmtInt(k(v[0]))} kcal` : '' })),
        h('div', { class: 'gbox fdbox' }, head, ...rows),
        (t => t ? h('div', { class: 'fdsrc', text: t }) : null)(f.unknown ? 'Noch nicht gefunden' : f.src === 'BLS' ? 'Lebensmittel-Datenbank' : typeof f.src === 'string' && f.src !== 'null' ? f.src : ''),
        vr ? h('div', { class: 'gbox fdvar' }, vr) : null,
        // Andere Sorten, die die KI beim Eintragen kannte: mit allen Werten, Antippen stellt um (früher kam hier eine Rückfrage)
        (f.opts || []).length ? h('div', { class: 'gbox' }, h('div', { class: 'fdhd' }, h('span', { class: 'st', text: 'Andere Sorte' })),
          h('div', { class: 'ln sep nobox' }, ...f.opts.map(o => foodRow({ name: o.label, bls: o.gr && o.gr !== f.gr ? `${fmtInt(o.gr)} g` : '', v: o.v }, () => { f.v = o.v.slice(); f.src = o.src; if (o.gr) { f.gr = o.gr; f.amt = `${fmtInt(o.gr)} g`; } delete f.my; delete f.variant; touched(); draw(); })))) : null,
        f.recipe ? null : fixBox,
        micro.length ? h('div', { class: 'gbox fdbox' }, h('button', { class: 'fdhd fdfold', type: 'button', onclick: () => { micOpen = !micOpen; draw(); } }, h('span', { class: 'st', text: 'Vitamine und Mineralstoffe' }), h('i', { class: 'dchev' + (micOpen ? ' open' : '') })), ...(micOpen ? micro : [])) : null,
        h('div', { class: 'fdacts' },
          h('button', { class: 'dyact', onclick: photo }, svgEl('<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'), 'Nährwert-Foto'),
          h('button', { class: 'dyact', onclick: scan }, svgEl('<svg viewBox="0 0 24 24"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>'), 'Strichcode')),
        h('div', { class: 'gbox' }, h('div', { class: 'fdhd' }, h('span', { class: 'st', text: 'Alternativen' })),
          h('div', { class: 'ln sep nobox' }, ...alts.map(x => foodRow(x, () => useAlt(x)))),
          varBox, offBox,
          h('div', { class: 'ln sep nobox' },
            lrow({ class: 'lr tap wsrch', onclick: () => searchFlow(fo => { f.v = fo.v; f.src = fo.src; if (fo.my) f.my = fo.my; else delete f.my; touched(); draw(); }, f.name) }, h('span', { class: 'tx', text: 'Weitere suchen' }), h('span', { class: 'chev', text: '›' })))),
        h('button', { class: 'fddel', onclick: () => { const i = e.foods.indexOf(f); if (i >= 0) e.foods.splice(i, 1); changed(); backF(); } }, 'Löschen')].filter(Boolean));
    }
    // Korrigieren in eigenen Worten („mager, 12 g Fett“, „waren nur 150 g“): die KI rechnet den Eintrag neu
    const fixIn = h('input', { class: 'fdfix', placeholder: 'Stimmt nicht? Sag, was anders war', enterkeyhint: 'send', autocomplete: 'off' });
    fixIn.addEventListener('keydown', ev => { if (ev.key !== 'Enter') return; const a = fixIn.value.trim(); if (!a) return; fixIn.value = ''; fixIn.blur(); backF(); answerQ(f, a); });
    const fixBox = h('div', { class: 'gbox fdfixw' }, fixIn);
    draw();
    const backF = subSheet(f.name, [root], () => { drawQ(); drawList(); drawSum(); });
  };
  // ---- Rückfragen wie im Chat: eine nach der anderen, antippen, eintippen oder per Mikrofon beantworten ----
  const qBox = h('div', { class: 'dyq hidden' });
  const qIn = h('textarea', { class: 'dyqin', rows: '1', placeholder: 'Antworten …', enterkeyhint: 'send' });
  const qGrow = () => { qIn.style.height = 'auto'; qIn.style.height = qIn.scrollHeight + 'px'; };
  const qMic = h('button', { class: 'dyqmic', type: 'button', 'aria-label': 'Antwort sprechen' }, ic('microphone'));
  qIn.addEventListener('input', qGrow);
  qIn.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); answerQ(); } });
  // Gefragt wird nur noch, wenn ein Lebensmittel gar nicht gefunden wurde (Jakob, 24. Dez. 2026)
  const pendingQ = () => e.foods.find(f => f.unknown);
  const drawQ = () => {
    const f = pendingQ(), n = e.foods.filter(x => x.unknown).length;
    if (!f) { qBox.className = 'dyq hidden'; qBox.replaceChildren(); return; }
    const q = { text: 'Nicht gefunden. Was genau war das?' };
    qBox.className = 'dyq';
    qBox.replaceChildren(
      h('div', { class: 'dyqhead' }, h('span', { text: `${f.name}, ${f.amt || (f.gr ? fmtInt(f.gr) + ' g' : '')}`.replace(/, $/, '') }), n > 1 ? h('span', { text: `danach noch ${n - 1}` }) : null),
      h('div', { class: 'dyqt', text: q.text }),
      h('div', { class: 'ln' },
        lrow({ class: 'lr tap', onclick: () => fixFood(f) }, h('span', { class: 'tx', text: 'Suchen' }), h('span', { class: 'chev', text: '›' })),
        lrow({ class: 'lr tap', onclick: () => { const un = snap(); setTimeout(() => setStatus('Übernommen', 'Rückgängig', un)); if (f.unknown) e.foods.splice(e.foods.indexOf(f), 1); else { delete f.q; f.check = false; } drawQ(); drawList(); changed(); } }, h('span', { class: 'tx', text: f.unknown ? 'Weglassen' : 'Passt so' }))),
      h('div', { class: 'dyqline' }, qIn, qMic));
  };
  // Jede Auswahl lässt sich zurücknehmen (Jakob: nach „Zucht“ waren seine eigenen Werte weg, ohne Weg zurück)
  const snap = () => { const s = JSON.stringify(e.foods); return () => { e.foods = JSON.parse(s); drawQ(); drawList(); changed(); setStatus('Zurückgenommen'); }; };
  // Antwort in eigenen Worten: die KI rechnet den Eintrag neu (auch Bratfett); ohne KI zählt eine Zahl als Gramm
  const answerQ = async (f0, ans0) => {
    const f = f0 || pendingQ(), ans = ans0 || qIn.value.trim(); if (!f || !ans) return; if (!f0) { qIn.value = ''; qGrow(); }
    const un = snap();
    setStatus('Rechne deine Antwort ein …', '', null, true);
    const grp = e.foods.filter(x => x === f || (f.gid && x.gid === f.gid));
    let repl = null;
    if (typeof aiCall === 'function' && aiState !== false) {
      await loadBls().catch(() => { });
      const ctx = `Rückfrage zu einem Eintrag. Bisherige Zeilen: ${grp.map(x => `${x.name}, ${fmtInt(x.gr || 0)} g${x.v ? `, je 100 g ${Math.round(x.v[0])} kcal, ${fmtInt(x.v[1])} g Eiweiß, ${fmtInt(x.v[2])} g Fett, ${fmtInt(x.v[3])} g KH` : ''} (${x.src || 'unbekannt'})`).join('; ')}. Frage: ${f0 ? 'Was war anders? Alles, was die Person nicht nennt, bleibt wie bisher.' : 'Was genau war das?'}` + (myFoods.length ? '\n' + myFoodsContext() : '');
      const d = await aiCall('diary', { text: 'Antwort: ' + ans, context: ctx }).catch(() => null);
      if (d && (d.foods || []).length) repl = await buildFoods(d.foods, ans);
    }
    if (!repl) {
      const m = ans.match(/(\d+(?:[.,]\d+)?)/);
      if (m && !/[a-zäöüß]{4,}/i.test(ans.replace(/gramm|etwa|ungefähr|ca/ig, ''))) { f.gr = Math.round(parseFloat(m[1].replace(',', '.'))); f.amt = `${fmtInt(f.gr)} g`; delete f.q; if (!f.v) f.unknown = true; else repl = [f]; }
      else { const fs = parseFoods(ans.toLowerCase()); if (fs.length && !fs[0].unknown) repl = fs; }
    }
    // Eigene Nährwerte genannt: die gelten, keine weitere Rückfrage dazu
    if (repl && /kcal|kalorien|eiweiß|eiweiss|protein|fett|kohlenhydrat/i.test(ans)) repl.forEach(x => { delete x.q; x.check = false; });
    if (repl) { const i = Math.max(0, e.foods.indexOf(grp[0])); e.foods = e.foods.filter(x => !grp.includes(x)); e.foods.splice(i, 0, ...repl); }
    else if (f0 || f.unknown) { setStatus('Das habe ich nicht verstanden. Such es oder tipp es genauer ein.'); return; }
    drawQ(); drawList(); changed(); setStatus(`Verstanden: „${ans}“`, 'Rückgängig', un);
  };
  const buildFoods = (xs, said) => buildFoodsFor(xs, name, said, t => setStatus(t, null, null, true));
  // Auswerten nacheinander, nie doppelt gleichzeitig
  let queue = Promise.resolve();
  const evalText = () => { const said = txt.value.trim(); if (!said) return queue; txt.value = ''; grow(); queue = queue.then(() => evalNow(said)); return queue; };
  const evalNow = async (said) => {
    setStatus('Denke nach …', '', null, true);
    await loadBls().catch(() => { });
    let r = null;
    if (typeof aiCall === 'function' && aiState !== false) {
      const ps = planOn(ds), rs = recipes.filter(x => recipeNutrition(x).ok);
      const ctx = (ps.length ? 'Geplant für diesen Tag:\n' + ps.map(p => `- ${p.title} (id ${p.id})`).join('\n') + '\n' : '') + (rs.length ? 'Eigene Rezepte: ' + rs.map(x => x.title).slice(0, 80).join(', ') : '') + (myFoods.length ? '\n' + myFoodsContext() : '') + '\n' + habitContext(name, said);
      const d = await aiCall('diary', { text: said, context: ctx }).catch(() => null);
      if (d) {
        r = { foods: [], plans: {} };
        for (const p of d.plans || []) if (ps.some(x => x.id === p.id)) r.plans[p.id] = Math.max(0, +p.factor || 1);
        for (const x of /rezept/i.test(said) ? d.recipes || [] : []) { const rr = rs.find(y => norm(y.title) === norm(x.title || '')); if (!rr) continue; const fac = +x.factor || 1; const n = recipeNutrition(rr); r.foods.push({ name: rr.title, amt: (fac === 1 ? '1' : String(fac).replace('.', ',')) + ' Portion', gr: Math.round(100 * fac), v: n.per, src: 'Euer Rezept', portion: 100, recipe: true }); }
        r.foods.push(...await buildFoods(d.foods || [], said));
      }
    }
    if (!r) r = parseDiary(said, ds);
    Object.assign(e.plans, r.plans); e.foods.unshift(...r.foods); e.text = [e.text, said].filter(Boolean).join('\n');
    drawPlans(); drawList(); changed();
      drawQ();
    const n = r.foods.length + Object.keys(r.plans).length;
    setStatus(n ? `Verstanden: „${said}“` : `Nichts erkannt in „${said}“. Nenn Lebensmittel und Mengen.`);
  };
  txt.addEventListener('input', () => { grow(); if (!rec) setStatus('', txt.value.trim() ? 'Eintragen' : '', evalText); });
  txt.addEventListener('keydown', ev => { if (ev.key === 'Enter' && !ev.shiftKey) { ev.preventDefault(); txt.blur(); } });
  txt.addEventListener('blur', () => { if (txt.value.trim() && !rec && !live) evalText(); });
  // Aufnahme: Mikrofon im Feld, beim Zuhören ein klarer Fertig-Knopf
  let rec = null, chunks = [];
  const mic = h('button', { class: 'dybig', type: 'button', 'aria-label': 'Einsprechen' }, h('i', { class: 'r1' }), h('i', { class: 'r2' }), ic('microphone'));
  const micLbl = h('div', { class: 'dybiglbl' });
  const box = h('div', { class: 'dybox' }, h('div', { class: 'dyboxr' }, txt, mic), micLbl, status);
  // Ringe folgen der Lautstärke der Stimme (nur während der Aufnahme)
  let meter = null;
  const startMeter = stream => {
    try {
      const ac = new (window.AudioContext || window.webkitAudioContext)(); const an = ac.createAnalyser(); an.fftSize = 512;
      ac.createMediaStreamSource(stream).connect(an); const buf = new Uint8Array(an.fftSize); let lv = 0, raf = 0;
      const tick = () => { an.getByteTimeDomainData(buf); let sum = 0; for (const b of buf) { const x = (b - 128) / 128; sum += x * x; } const v = Math.min(1, Math.sqrt(sum / buf.length) * 5); lv = v > lv ? v : lv * 0.85 + v * 0.15; tgt.mic.style.setProperty('--lv', lv.toFixed(3)); raf = requestAnimationFrame(tick); };
      tick(); meter = () => { cancelAnimationFrame(raf); ac.close().catch(() => { }); tgt.mic.style.setProperty('--lv', '0'); meter = null; };
    } catch (err) { meter = null; }
  };
  // Live-Diktat mit der Spracherkennung des Geräts (Safari/iOS): Text erscheint schon beim Sprechen. Sonst Aufnahme wie bisher.
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let live = null;
  const startLive = () => {
    const r = new SR(); r.lang = 'de-DE'; r.interimResults = true; r.continuous = true;
    const base = tgt.el.value.trim(); let fin = '', heard = false, stopped = false, lv = 0, raf = 0;
    const decay = () => { lv *= 0.9; tgt.mic.style.setProperty('--lv', lv.toFixed(3)); raf = lv > 0.02 ? requestAnimationFrame(decay) : 0; };
    const bump = () => { lv = Math.min(1, lv + 0.6); if (!raf) raf = requestAnimationFrame(decay); };
    const show = interim => { tgt.el.value = [base, (fin + interim).trim()].filter(Boolean).join(', '); tgt.grow(); };
    const end = () => { cancelAnimationFrame(raf); tgt.mic.style.setProperty('--lv', '0'); live = null; tgt.mic.classList.remove('rec'); tgt.lbl(''); tgt.el.classList.remove('livetxt'); tgt.el.placeholder = tgt.ph; };
    r.onresult = ev => { let interim = ''; for (let k = ev.resultIndex; k < ev.results.length; k++) { const x = ev.results[k]; if (x.isFinal) fin += x[0].transcript.trim() + ' '; else interim += x[0].transcript; } heard = true; show(interim); bump(); };
    r.onspeechstart = bump;
    r.onerror = ev => {
      if (!/not-allowed|service-not-allowed|audio-capture|language-not-supported|network/.test(ev.error)) return;
      stopped = true; if (heard) return; end(); if (/not-allowed|service-not-allowed|language-not-supported/.test(ev.error)) LIVE_OFF = true; startRecording();
    };
    // iOS beendet nach einer Pause von selbst; dann weiter zuhören, bis Fertig getippt wird
    r.onend = () => { if (!live && stopped) return; if (!stopped) { try { r.start(); return; } catch (x) { } } end(); show(''); if (tgt.el.value.trim()) tgt.done(); else setStatus('Nichts verstanden. Tippe nochmal aufs Mikrofon.'); };
    live = { stop: () => { stopped = true; try { r.stop(); } catch (x) { r.onend(); } } };
    try { r.start(); } catch (x) { live = null; return startRecording(); }
    tgt.mic.classList.add('rec'); tgt.el.classList.add('livetxt'); tgt.el.placeholder = 'Was du sagst, erscheint hier'; tgt.lbl('rec'); setStatus('');
  };
  const stopRec = () => { if (live) return live.stop(); if (rec && rec.state !== 'inactive') rec.stop(); };
  // Wohin das Diktat schreibt: ins große Feld oder in die Antwort auf eine Rückfrage
  const mainTgt = { el: txt, ph: 'Was hast du gegessen?', grow, mic, done: () => evalText(), lbl: m => { box.classList.toggle('rec', !!m); micLbl.textContent = m ? 'Ich höre zu. Zum Beenden aufs Mikrofon tippen.' : ''; } };
  let tgt = mainTgt;
  // Diktat in Abschnitten (dictStart in diktat.js): Text erscheint nach jeder kurzen Pause im Feld. Klappt das nicht, Aufnahme am Stück
  const startRT = async () => {
    const T = tgt, base = T.el.value.trim(); let cancel = false;
    live = { stop: () => { cancel = true; } };
    T.mic.classList.add('rec'); T.el.classList.add('livetxt'); T.el.placeholder = 'Was du sagst, erscheint hier'; T.lbl('rec'); setStatus('');
    const off = () => { T.mic.classList.remove('rec'); T.el.classList.remove('livetxt'); T.el.placeholder = T.ph; T.lbl(''); T.mic.style.setProperty('--lv', '0'); };
    const show = t => { T.el.value = [base, t].filter(Boolean).join(', '); T.grow(); };
    let c;
    try { c = await dictStart({ onText: show, onLevel: v => T.mic.style.setProperty('--lv', v.toFixed(3)) }); }
    catch (err) { live = null; off(); if (cancel) return; return startRecording(); }
    if (cancel) { c.cancel(); live = null; off(); return; }
    live = { stop: async () => { live = null; setStatus('Schreibe auf …', '', null, true); const t = await c.stop(); off(); show(t); setStatus(''); if (T.el.value.trim()) T.done(); else setStatus('Nichts verstanden. Tippe nochmal aufs Mikrofon.'); } };
  };
  const listen = t => { if (live || rec) { const same = tgt === t; stopRec(); if (same) return; } tgt = t; startRT(); };
  mic.addEventListener('click', () => listen(mainTgt));
  const qTgt = { el: qIn, ph: 'Antworten …', grow: qGrow, mic: qMic, done: () => answerQ(), lbl: () => { } };
  qMic.addEventListener('click', () => listen(qTgt));
  const startRecording = async () => {
    if (!navigator.mediaDevices || !window.MediaRecorder) return toast('Aufnahme wird hier nicht unterstützt');
    try {
      const stream = await getMic();
      chunks = []; rec = new MediaRecorder(stream);
      rec.ondataavailable = ev => ev.data.size && chunks.push(ev.data);
      const base = tgt.el.value.trim();
      rec.onstop = async () => {
        tgt.el.value = base; tgt.grow(); tgt.el.classList.remove('livetxt'); tgt.el.placeholder = tgt.ph;
        releaseMic(); if (meter) meter(); rec = null; tgt.mic.classList.remove('rec'); tgt.lbl('');
        const blob = new Blob(chunks, { type: chunks[0] ? chunks[0].type : 'audio/mp4' });
        setStatus('Schreibe auf …', '', null, true);
        try {
          const t = await window.transcribeVideo(blob, (m, fr) => { if (fr != null) setStatus(`Schreibe auf … ${Math.round(fr * 100)} %`, '', null, true); });
          if (t && t.trim()) { tgt.el.value = (tgt.el.value.trim() ? tgt.el.value.trim() + ', ' : '') + t.trim(); await tgt.done(); }
          else setStatus('Nichts verstanden. Tippe nochmal aufs Mikrofon.');
        } catch (err) { console.error(err); setStatus('Konnte die Aufnahme nicht auswerten. Tippe es sonst ein.'); }
      };
      rec.start(1000); startMeter(stream); tgt.mic.classList.add('rec'); tgt.el.placeholder = 'Ich höre zu …'; tgt.lbl('rec');
      setStatus('');
    } catch (err) { toast('Kein Zugriff aufs Mikrofon'); }
  };
  const addMine = f => { f.t = Date.now(); e.foods.unshift(f); drawList(); changed(); setStatus(`Eingetragen: ${f.name}, ${f.amt}`); };
  drawPlans(); drawList(); drawSum(); drawQ();
  // Beim Schließen oder Tag wechseln: Aufnahme beenden, Getipptes auswerten, alles speichern
  const away = () => { if (box.isConnected) stopRec(); else micHide.delete(away); }; micHide.add(away);
  const flush = () => { stopRec(); evalText(); const pend = !!saveT; clearTimeout(saveT); saveT = 0; queue.then(() => { if (pend || dirty) return persist(true); }); };
  // Vorlagen (z. B. Standard-Frühstück): ein Tipp trägt sie ein, lang drücken löscht. Anlegen über den Assistenten oder „+ Vorlage“
  // Standard-Mahlzeiten: ein Tipp trägt sie ein, lang drücken = ändern (als Unterseite, Wischen führt hierher zurück)
  function tplRow() {
    const mine = vorlagen.filter(v => v.who === name).sort((a, b) => (a.created || 0) - (b.created || 0));
    if (!mine.length) return null; // angelegt werden sie in den Einstellungen
    return h('div', { class: 'tpls' }, ...mine.map(v => onLong(h('button', { class: 'tpl', onclick: () => { queue = queue.then(() => evalNow(v.text)); } }, v.name), () => tplEdit(name, v, ''))));
  }
  openSheet('Gegessen', [h('div', { class: 'dy' },
    dayStrip(ds, d => { flush(); openDiary(name, d, back); }, d => ((diary[name + '_' + d] || {}).foods || []).length > 0, dlabel),
    h('div', { class: 'dyadd2' }, box, tplRow(),
      h('div', { class: 'dyacts' },
        h('button', { class: 'dyact', onclick: () => searchFlow(addMine) }, svgEl('<svg viewBox="0 0 24 24"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21"/></svg>'), 'Suchen'),
        h('button', { class: 'dyact', onclick: () => scanFlow(addMine) }, svgEl('<svg viewBox="0 0 24 24"><path d="M3 7V4h3M21 7V4h-3M3 17v3h3M21 17v3h-3M7 8v8M10 8v8M13 8v8M16.5 8v8"/></svg>'), 'Strichcode'),
        h('button', { class: 'dyact', onclick: () => photoFlow(addMine) }, svgEl('<svg viewBox="0 0 24 24"><path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/></svg>'), 'Packung'))),
    qBox,
    sumBox,
    listBox,
    planBox)]);
  // Immer gleich hoch, egal wie viel eingetragen ist: beim Blättern zwischen Tagen springt nichts
  $('#sheet').classList.add('fixh');
  $('#sheet .xclose').onclick = () => { flush(); closeSheet(); back(); };
}
