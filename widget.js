/* ============ Widget für den Home-Bildschirm (Dez. 2026) ============
   iOS lässt Web-Apps keine Widgets anlegen. Darum: kostenlose App „Scriptable“, darin ein Skript, das mit einem
   eigenen Schlüssel pro Person die Datenbank-Funktion `widget_get` fragt (supabase-widget.sql).
   Die App hinterlegt dafür bei jeder Änderung einen kleinen Stand (Kalorien, Eiweiß, Schlaf) über `widget_snap`. */
let widgetKey = null, widgetErr = '';

async function widgetKeyLoad(fresh) {
  await window.epReady;
  const { data, error } = await sb.rpc('widget_key', { p_household: household.id, p_who: me(), p_new: !!fresh });
  if (error || !data) throw error || new Error('widget');
  widgetKey = data; LS.set('ep_widget', me()); widgetSnapSoon(true);
  return data;
}

// Stand fürs Widget: nur wenn ein Widget eingerichtet ist und sich etwas geändert hat
let _wsT = 0;
function widgetSnapSoon(force) {
  if (LS.get('ep_widget') !== me() || !me() || !sb || !household) return;
  clearTimeout(_wsT); _wsT = setTimeout(() => widgetSnap(force).catch(e => console.warn(e)), force ? 50 : 2000);
}
async function widgetSnap(force) {
  const name = me(), pf = profiles[name], t = today();
  const snap = { date: t };
  if (pf && typeof dayIntake === 'function') {
    const d = dayIntake(name, t), refs = allRefs(needsOf(pf));
    Object.assign(snap, { kcal: Math.round(d.tot[0]), kcalGoal: Math.round(refs[0][0]), prot: Math.round(d.tot[1]), protGoal: Math.round(refs[1][0]) });
  }
  const s = typeof sleepOf === 'function' && sleepOf(t), m = s && sleepMinutes(s);
  if (m) snap.sleep = m;
  const js = JSON.stringify(snap);
  if (!force && LS.get('ep_wsnap') === js) return;
  await window.epReady;
  const { error } = await sb.rpc('widget_snap', { p_household: household.id, p_who: name, p_snap: { ...snap, t: Date.now() } });
  if (!error) LS.set('ep_wsnap', js);
}

// Einstellungen > Widget
function widgetPage(note) {
  if (!widgetKey && !widgetErr) widgetKeyLoad().then(() => refreshSet(), e => { widgetErr = (e && e.message) || 'x'; console.warn(e); refreshSet(); });
  const intro = note('Kalorien und To-dos von heute direkt auf dem Home-Bildschirm. Das iPhone erlaubt Web-Apps keine eigenen Widgets, deshalb geht es über die kostenlose App Scriptable.');
  if (widgetErr && !widgetKey) return [intro, note(navigator.onLine === false ? 'Gerade keine Verbindung.' : 'Das hat nicht geklappt.'),
    h('button', { class: 'btn s', style: 'width:100%;margin-top:20px', onclick: () => { widgetErr = ''; refreshSet(); } }, 'Nochmal versuchen')];
  if (!widgetKey) return [intro, note('Lädt …')];
  const copy = () => (navigator.clipboard ? navigator.clipboard.writeText(widgetScript(widgetKey)) : Promise.reject())
    .then(() => toast('Skript kopiert'), () => { toast('Kopieren nicht möglich'); });
  const step = (n, ...kids) => h('div', { class: 'wstep' }, h('span', { class: 'wn', text: n + '.' }), h('div', { class: 'wt' }, ...kids));
  return [intro,
    h('div', { class: 'wsteps' },
      step(1, 'Scriptable aus dem App Store laden: ', h('a', { href: 'https://apps.apple.com/de/app/scriptable/id1405459188', target: '_blank', rel: 'noopener', text: 'Scriptable' })),
      step(2, 'Skript kopieren:', h('button', { class: 'btn grad', style: 'width:100%;margin-top:12px', onclick: copy }, 'Skript kopieren')),
      step(3, 'Scriptable öffnen, oben rechts auf Plus tippen, alles einfügen. Oben auf „Untitled Script“ tippen und „Essensplan“ nennen, dann „Done“.'),
      step(4, 'Auf dem Home-Bildschirm lange drücken, oben links „Bearbeiten“ > „Widget hinzufügen“ > Scriptable, mittlere Größe wählen.'),
      step(5, 'Das neue Widget antippen (noch im Bearbeiten-Modus) und bei „Script“ Essensplan wählen.')),
    note('Das Widget zeigt Kalorien, Eiweiß und deine offenen To-dos von heute. Das iPhone frischt es etwa alle 15 bis 30 Minuten auf. Antippen öffnet Scriptable, nicht die App.'),
    h('button', { class: 'btn s', style: 'width:100%;margin-top:20px', onclick: async e => {
      e.target.disabled = true;
      try { await widgetKeyLoad(true); toast('Neuer Schlüssel, Skript bitte neu kopieren'); } catch (err) { toast('Hat nicht geklappt'); }
      refreshSet();
    } }, 'Neuen Schlüssel erzeugen'),
    note('Das alte Widget zeigt danach nichts mehr an. Nur nötig, wenn jemand anderes dein Skript hat.')];
}

// Das Skript für Scriptable (läuft dort, nicht in der App)
function widgetScript(key) {
  const cfg = JSON.stringify({ url: CFG.url, anon: CFG.key, key });
  return `// Essensplan-Widget (Kalorien und To-dos von heute). Aus der App kopiert, nicht weitergeben.
const CFG = ${cfg};
const PINK = new Color('#ff7aa8'), GREY = new Color('#8E8E93'), DARK = new Color('#3A3A3C'), WHITE = Color.white();
const CAT = { privat: '#30D158', uni: '#FF9F0A', arbeit: '#BF5AF2' };
const pad = n => String(n).padStart(2, '0');
const ymd = d => d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate());
const parse = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
const de = n => Math.round(n).toLocaleString('de-DE');
function dueOn(x, ds) {
  const start = x.date || ds; if (!x.repeat || ds < start) return false;
  const d = parse(ds), s = parse(start);
  if (x.repeat === 'daily') return true;
  if (x.repeat === 'workdays') return d.getDay() > 0 && d.getDay() < 6;
  if (x.repeat === 'weekly') return d.getDay() === s.getDay();
  if (x.repeat === 'monthly') return d.getDate() === s.getDate();
  return false;
}
async function load() {
  const fm = FileManager.local(), p = fm.joinPath(fm.documentsDirectory(), 'essensplan-widget.json');
  try {
    const r = new Request(CFG.url + '/rest/v1/rpc/widget_get');
    r.method = 'POST'; r.timeoutInterval = 15;
    r.headers = { apikey: CFG.anon, Authorization: 'Bearer ' + CFG.anon, 'Content-Type': 'application/json' };
    r.body = JSON.stringify({ p_key: CFG.key });
    const d = await r.loadJSON();
    if (d && d.who) { fm.writeString(p, JSON.stringify(d)); return d; }
    if (d === null) return { bad: true };
  } catch (e) { }
  return fm.fileExists(p) ? JSON.parse(fm.readString(p)) : null;
}
function ring(p, kcal, size) {
  const c = new DrawContext(); c.size = new Size(size, size); c.opaque = false; c.respectScreenScale = true;
  const lw = size * 0.08, r = size / 2 - lw;
  c.setStrokeColor(DARK); c.setLineWidth(lw); c.strokeEllipse(new Rect(lw, lw, size - 2 * lw, size - 2 * lw));
  if (p > 0) {
    const pts = [], n = Math.max(2, Math.round(120 * Math.min(1, p)));
    for (let i = 0; i <= n; i++) { const a = -Math.PI / 2 + 2 * Math.PI * Math.min(1, p) * i / n; pts.push(new Point(size / 2 + r * Math.cos(a), size / 2 + r * Math.sin(a))); }
    const path = new Path(); path.addLines(pts); c.addPath(path); c.setStrokeColor(PINK); c.setLineWidth(lw); c.strokePath();
  }
  c.setTextAlignedCenter();
  c.setFont(Font.boldSystemFont(size * 0.2)); c.setTextColor(WHITE); c.drawTextInRect(de(kcal), new Rect(0, size * 0.33, size, size * 0.26));
  c.setFont(Font.systemFont(size * 0.12)); c.setTextColor(GREY); c.drawTextInRect('kcal', new Rect(0, size * 0.56, size, size * 0.16));
  return c.getImage();
}
function bar(st, w, p) {
  const o = st.addStack(); o.size = new Size(w, 6); o.cornerRadius = 3; o.backgroundColor = DARK; o.layoutHorizontally();
  if (p > 0) { const i = o.addStack(); i.size = new Size(Math.max(6, w * Math.min(1, p)), 6); i.cornerRadius = 3; i.backgroundColor = PINK; }
  o.addSpacer();
}
const fam = config.widgetFamily || 'medium';
const d = await load(), w = new ListWidget();
w.backgroundColor = Color.black(); w.setPadding(14, 14, 14, 14);
w.refreshAfterDate = new Date(Date.now() + 15 * 60000);
if (!d || d.bad) {
  const t = w.addText(d && d.bad ? 'Schlüssel ungültig. In der App unter Einstellungen > Widget das Skript neu kopieren.' : 'Keine Verbindung.');
  t.font = Font.systemFont(13); t.textColor = GREY;
} else {
  const t = ymd(new Date()), s = d.snap && d.snap.date === t ? d.snap : { kcal: 0, prot: 0, kcalGoal: d.snap && d.snap.kcalGoal, protGoal: d.snap && d.snap.protGoal };
  const ordCmp = (a, b) => (a.ord != null || b.ord != null) ? (a.ord != null ? a.ord : 1e9) - (b.ord != null ? b.ord : 1e9) : 0;
  const todos = (d.todos || []).filter(x => x.repeat ? dueOn(x, t) && !(x.doneDays || {})[t] : !x.done && (x.date || t) <= t)
    .sort((a, b) => ordCmp(a, b) || ((a.time || '99') < (b.time || '99') ? -1 : (a.time || '99') > (b.time || '99') ? 1 : 0) || (a.created || 0) - (b.created || 0))
    .map(x => ({ text: x.text || '', time: x.time || '', cat: x.cat }));
  const goals = (d.goals || []).filter(g => !(g.days || {})[t]).map(g => ({ text: g.title || '', time: '' }));
  const open = [...todos, ...goals].filter(x => x.text);
  const kp = s.kcalGoal ? (s.kcal || 0) / s.kcalGoal : 0;
  const row = w.addStack(); row.layoutHorizontally(); row.topAlignContent();
  const left = row.addStack(); left.layoutVertically();
  const big = fam === 'small' ? 78 : 92;
  const im = left.addImage(ring(kp, s.kcal || 0, big)); im.imageSize = new Size(big, big);
  if (s.protGoal && fam !== 'small') {
    left.addSpacer(8);
    const pt = left.addText('Eiweiß ' + de(s.prot || 0) + ' / ' + de(s.protGoal) + ' g'); pt.font = Font.systemFont(10); pt.textColor = GREY; pt.lineLimit = 1;
    left.addSpacer(4); bar(left, big, (s.prot || 0) / s.protGoal);
  }
  if (fam === 'small') {
    w.addSpacer(8);
    const nx = open[0];
    const a = w.addText(open.length ? (open.length === 1 ? '1 offen' : open.length + ' offen') : 'Alles erledigt'); a.font = Font.boldSystemFont(13); a.textColor = WHITE;
    if (nx) { const b = w.addText((nx.time ? nx.time + ' ' : '') + nx.text); b.font = Font.systemFont(12); b.textColor = GREY; b.lineLimit = 1; }
  } else {
    row.addSpacer(16);
    const right = row.addStack(); right.layoutVertically();
    const hd = right.addStack(); hd.layoutHorizontally();
    const ht = hd.addText('Heute'); ht.font = Font.boldSystemFont(15); ht.textColor = WHITE;
    hd.addSpacer();
    const max = fam === 'large' ? 10 : 4;
    if (!open.length) { right.addSpacer(8); const e = right.addText('Alles erledigt'); e.font = Font.systemFont(13); e.textColor = GREY; }
    for (const x of open.slice(0, max)) {
      right.addSpacer(7);
      const r = right.addStack(); r.layoutHorizontally(); r.centerAlignContent();
      const dot = r.addStack(); dot.size = new Size(11, 11); dot.cornerRadius = 5.5; dot.borderWidth = 1.5; dot.borderColor = x.cat && CAT[x.cat] ? new Color(CAT[x.cat]) : GREY;
      r.addSpacer(7);
      const tx = r.addText(x.text); tx.font = Font.systemFont(13); tx.textColor = WHITE; tx.lineLimit = 1;
      r.addSpacer();
      if (x.time) { r.addSpacer(4); const tt = r.addText(x.time); tt.font = Font.systemFont(12); tt.textColor = GREY; }
    }
    if (open.length > max) { right.addSpacer(6); const m = right.addText(open.length - max + ' weitere'); m.font = Font.systemFont(12); m.textColor = GREY; }
    right.addSpacer();
  }
  w.addSpacer();
}
if (config.runsInWidget) Script.setWidget(w); else await w.presentMedium();
Script.complete();
`;
}
