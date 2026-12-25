'use strict';
/* Hinweise von sich aus (Jakob, 25. Dez. 2026): Die App vergleicht die letzten Tage mit dem eigenen Normalwert (4 Wochen davor)
   und meldet sich auf Start nur, wenn etwas deutlich abweicht: krank, wenig Schlaf, Stress, schlechter gegessen, wenig Energie.
   Alles mit festen Regeln auf dem Gerät gerechnet, kostet nichts. Es sind Vermutungen, keine Diagnosen; das steht auch so da.
   Belege: Schlaf und Erkältung: Prather u. a. 2015, Sleep (164 Personen, Schlaf gemessen, dann Virus: unter 6 Std. gut 4-mal so oft krank
   wie über 7 Std.). Stress und Infekte: Meta-Analyse 2010, Psychosomatic Medicine (27 Studien, kleiner bis mittlerer Zusammenhang). */
const HN = {
  day(who, ds) {
    const s = sleeps.find(x => x.who === who && x.date === ds), j = journalOf(ds, who) || {}, d = dayIntake(who, ds), e = diary[who + '_' + ds];
    const r = { ds, sl: s ? sleepMinutes(s) : null, tr: trainings.filter(x => x.who === who && x.date === ds).reduce((a, x) => a + (+x.min || 0), 0), stress: +j.stress || null, energie: +j.energie || null, krank: j.krank === true, note: j.notiz || '', log: !!d.logged };
    if (d.logged) { r.kcal = d.tot[0]; r.prot = d.tot[1]; r.fib = d.tot[4]; r.sug = d.tot[5]; r.sat = d.tot[6]; r.alc = ((e && e.foods) || []).some(f => f.gr && ALC.test((f.name || '') + ' ' + (f.src || ''))); }
    return r;
  },
  // Tage von … bis … (Abstand zu einem Datum in Tagen, z. B. -7 bis -1)
  span(who, ds, a, b) { const o = []; for (let i = a; i <= b; i++) o.push(HN.day(who, ymd(addDays(parseYmd(ds), i)))); return o; },
  avg(l, k) { const v = l.map(x => x[k]).filter(x => x != null); return v.length ? v.reduce((a, b) => a + b, 0) / v.length : null; },
  n(l, k) { return l.filter(x => x[k] != null).length; },
};
const hnH = m => `${Math.floor(Math.round(m) / 60)} Std. ${pad(Math.round(m) % 60)}`;
// Was in einem Zeitraum anders war als sonst. now = betrachtete Tage, base = die Wochen davor.
function hnDiffs(now, base) {
  const out = [];
  const a = HN.avg(now, 'sl'), b = HN.n(base, 'sl') >= 7 ? HN.avg(base, 'sl') : null, short = now.filter(x => x.sl != null && x.sl < 360).length;
  if (a != null && HN.n(now, 'sl') >= 2 && ((b != null && b - a >= 45 && a < 450) || a < 360))
    out.push({ k: 'sleep', dom: 'schlaf', t: 'Weniger geschlafen', now: hnH(a), base: b != null ? hnH(b) : null, w: b != null ? b - a : 90, n: short ? `${short} ${short === 1 ? 'Nacht' : 'Nächte'} unter 6 Stunden.` : '' });
  const st = now.filter(x => x.stress >= 4), sb = HN.n(base, 'stress') >= 5 ? HN.avg(base, 'stress') : null;
  if (st.length >= 2 && (sb == null || HN.avg(now, 'stress') - sb >= 0.7)) {
    const why = now.map(x => x.note).filter(x => /stress|arbeit|uni|klausur|prüfung|streit|termin|druck/i.test(x)).slice(-1)[0];
    out.push({ k: 'stress', dom: 'well', t: 'Mehr Stress', now: `an ${st.length} Tagen`, base: null, w: 60, first: st[0].ds, n: why ? `Du hattest notiert: „${why.split('\n')[0].slice(0, 90)}“` : '' });
  }
  // Essen: nur wenn mindestens zwei Werte deutlich schlechter sind als sonst, ein einzelner Ausreißer sagt nichts
  if (HN.n(now, 'kcal') >= 2 && HN.n(base, 'kcal') >= 7) {
    const f = []; const cmp = (k, up, q, min, txt, unit) => { const x = HN.avg(now, k), y = HN.avg(base, k); if (y > 0 && Math.abs(x - y) >= min && (up ? x >= y * q : x <= y * q)) f.push(`${txt} ${Math.round(x)} statt ${Math.round(y)} ${unit}`); };
    cmp('sug', true, 1.4, 25, 'Zucker', 'g'); cmp('sat', true, 1.4, 10, 'gesättigtes Fett', 'g'); cmp('prot', false, 0.7, 25, 'Eiweiß', 'g'); cmp('fib', false, 0.65, 8, 'Ballaststoffe', 'g');
    const al = now.filter(x => x.alc).length, ab = base.filter(x => x.alc).length / Math.max(1, base.filter(x => x.log).length);
    if (al >= 2 && al / HN.n(now, 'kcal') > ab * 1.5) f.push(`Alkohol an ${al} Tagen`);
    if (f.length >= 2) out.push({ k: 'food', dom: 'essen', t: 'Schlechter gegessen', now: null, base: null, w: 50 + f.length * 10, n: cap(f.join(', ')) + '.' });
  }
  const tb = base.reduce((s, x) => s + x.tr, 0) / base.length * now.length, tn = now.reduce((s, x) => s + x.tr, 0);
  if (now.length >= 5 && tb >= 60 && tn >= tb * 1.6 && tn - tb >= 90) out.push({ k: 'train', dom: 'train', t: 'Mehr trainiert', now: hnH(tn), base: hnH(tb), w: 40, n: '' });
  return out.sort((x, y) => y.w - x.w);
}
const HN_WHY = {
  sleep: 'In einem Versuch bekamen Menschen mit weniger als 6 Stunden Schlaf nach Viruskontakt etwa viermal so oft eine Erkältung wie Menschen mit über 7 Stunden (Prather 2015).',
  stress: 'Wer länger gestresst ist, bekommt etwas häufiger Infekte. Das zeigen 27 Studien zusammen, der Effekt ist aber eher klein bis mittel (2010).',
  food: 'Ein paar schlechte Tage machen allein nicht krank. Über Wochen zu wenig Eiweiß, Vitamine oder Kalorien schwächt aber die Abwehr.',
  train: 'Deutlich mehr Training als gewohnt braucht mehr Erholung. Ob es direkt anfälliger macht, ist umstritten.',
};
// Der eine Hinweis, der gerade am wichtigsten ist (oder null)
function hintNow(who) {
  who = who || me(); if (!who || !profiles[who]) return null;
  const t = today(), days = HN.span(who, t, -14, 0), low1 = x => x.t[0].toLowerCase() + x.t.slice(1);
  const list = l => l.length > 1 ? l.slice(0, -1).map(low1).join(', ') + ' und ' + low1(l[l.length - 1]) : low1(l[0]);
  const why = { id: '', dom: 'well' };
  // 1. Krank: seit wann, und was war in den 7 Tagen davor anders
  const lastSick = [...days].reverse().slice(0, 2).find(x => x.krank);
  if (lastSick) {
    let s = days.indexOf(lastSick); while (s > 0 && (days[s - 1].krank || (s > 1 && days[s - 2].krank))) s--;
    const d0 = days[s].ds, now = HN.span(who, d0, -7, -1), base = HN.span(who, d0, -35, -8), df = hnDiffs(now, base);
    const known = HN.n(now, 'sl') >= 3 || HN.n(now, 'kcal') >= 3 || HN.n(now, 'stress') >= 3;
    if (!known) return null;
    return { ...why, id: 'krank_' + d0, title: 'Warum du krank sein könntest', text: df.length ? `Die Woche davor: ${list(df)}.` : 'In der Woche davor war nichts auffällig. Wohl einfach angesteckt.', df, span: 'In den 7 Tagen davor', proof: df.map(x => HN_WHY[x.k]),
      help: 'Jetzt hilft vor allem Schlaf und viel trinken. Training besser pausieren, bis es dir wieder gut geht. Bei hohem Fieber, Atemnot oder wenn es nach einer Woche nicht besser wird: zum Arzt.' };
  }
  const now = HN.span(who, t, -2, 0), base = HN.span(who, t, -30, -3);
  const df = hnDiffs(now.map(x => x.ds === t ? { ...x, kcal: null, prot: null, fib: null, sug: null, sat: null, alc: false } : x), base), get = k => df.find(x => x.k === k);
  // 2. Stress: War der Schlaf davor schon kürzer?
  const st = get('stress');
  if (st) {
    const pre = hnDiffs(HN.span(who, st.first, -3, 0), HN.span(who, st.first, -31, -4)).filter(x => x.k === 'sleep');
    const rest = [...pre, ...df.filter(x => x.k !== 'stress' && !(pre.length && x.k === 'sleep'))];
    return { ...why, id: 'stress_' + st.first, title: 'Gerade viel Stress', text: pre.length ? `Du hast davor weniger geschlafen (${pre[0].now}). Das kann mit reinspielen.` : rest.length ? `Dazu in den letzten Tagen: ${list(rest)}.` : 'Seit ein paar Tagen höher als sonst. Achte jetzt besonders auf deinen Schlaf.', df: [st, ...rest], span: 'In den letzten Tagen',
      proof: ['Schlaf und Stress schaukeln sich gegenseitig hoch: Wer wenig schläft, reagiert empfindlicher, und wer gestresst ist, schläft schlechter. Was zuerst da war, lässt sich nur an den Tagen ablesen.', HN_WHY.stress], help: 'Der einfachste Hebel ist der Schlaf: heute eine Stunde früher ins Bett. Bewegung hilft ebenfalls, ein Spaziergang reicht.' };
  }
  // 3. Weniger Schlaf, schlechter gegessen
  const main = get('sleep') || get('food');
  if (main) {
    const low = now.filter(x => x.energie && x.energie <= 2).length >= 2;
    return main.k === 'sleep'
      ? { ...why, dom: 'schlaf', id: 'schlaf_' + monday(new Date()).getTime(), title: 'Weniger geschlafen als sonst', text: `Zuletzt ${main.now}${main.base ? `, sonst ${main.base}` : ''}.${low ? ' Deine Energie ist auch niedriger.' : ''}`, df, span: 'In den letzten 3 Nächten', proof: [HN_WHY.sleep], help: 'Heute früher ins Bett bringt mehr als am Wochenende lange auszuschlafen, weil der Rhythmus gleich bleibt.' }
      : { ...why, dom: 'essen', id: 'essen_' + monday(new Date()).getTime(), title: 'Schlechter gegessen als sonst', text: main.n, df, span: 'In den letzten Tagen', proof: [HN_WHY.food], help: 'Kein Drama. Heute eine Mahlzeit mit viel Eiweiß und Gemüse holt schon einiges auf.' };
  }
  return null;
}
const hintOff = () => { try { return JSON.parse(LS.get('ep_hintoff') || '[]'); } catch (e) { return []; } };
function hintCard() {
  let x = null; try { x = hintNow(); } catch (e) { console.error(e); }
  if (!x || hintOff().includes(x.id)) return null;
  return h('div', { class: 'hint tap dom-' + x.dom, role: 'button', onclick: () => openHint(x) }, dic(x.dom),
    h('div', { class: 'hinttx' }, h('b', { text: x.title }), h('span', { text: x.text })),
    h('button', { class: 'tmx', type: 'button', 'aria-label': 'Hinweis ausblenden', onclick: e => { e.stopPropagation(); LS.set('ep_hintoff', JSON.stringify([...hintOff(), x.id].slice(-40))); render(); } }, ic('xmark')));
}
function openHint(x) {
  const box = (t, ...k) => h('div', { class: 'gbox hnb' }, h('div', { class: 'fdhd' }, h('span', { class: 'st', text: t })), ...k);
  openSheet(x.title, [h('div', { class: 'hn' }, x.df.length ? box(x.span, ...x.df.map(d => h('div', { class: 'hnr dom-' + d.dom }, dic(d.dom), h('div', { class: 'hinttx' }, h('b', { text: d.t }), d.now ? h('span', { text: d.now + (d.base ? `, sonst ${d.base}` : '') }) : null, d.n ? h('span', { text: d.n }) : null)))) : box(x.span, h('p', { text: x.text })),
    x.proof.length ? box('Was man dazu weiß', ...x.proof.map(p => h('p', { text: p }))) : null,
    box('Was jetzt hilft', h('p', { text: x.help })),
    h('p', { class: 'hnn', text: 'Das ist eine Vermutung aus deinen Einträgen, keine Diagnose. Je regelmäßiger du einträgst, desto besser passt der Vergleich.' }),
    h('button', { class: 'btn p', onclick: () => { closeSheet(); openAssistant(`Die App zeigt mir den Hinweis „${x.title}“: ${x.text} Schau in meine Daten, ob das stimmt und ob es noch andere Ursachen geben könnte.`); } }, 'Genauer prüfen lassen'))]);
}
// Für den Assistenten: was die App gerade selbst sieht
function hintContext() { try { const x = hintNow(); return x ? `Hinweis der App (feste Regeln, Vergleich mit den 4 Wochen davor): ${x.title}. ${x.text} ${x.df.map(d => `${d.t}${d.now ? ' ' + d.now : ''}${d.base ? ' statt ' + d.base : ''} ${d.n}`).join('; ')}` : ''; } catch (e) { return ''; } }
