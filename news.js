'use strict';
/* News: Meldungen kommen fertig aufbereitet aus der Datenbank (news_get, siehe supabase-news.sql).
   Die Supabase-Funktion "news" holt sie morgens, mittags und abends per RSS und lässt sie von der KI zusammenfassen. */

let newsData = (() => { try { return JSON.parse(LS.get('ep_news') || 'null'); } catch (e) { return null; } })();
let newsBusy = false, newsAsked = 0, newsWait = false, newsFail = false, newsPoll = 0;

async function loadNews(force) {
  if (!sb || newsBusy) return;
  if (!force && Date.now() - newsAsked < 3 * 60e3) return;
  newsBusy = true; newsAsked = Date.now();
  try {
    const { data, error } = await sb.rpc('news_get', { p_url: CFG.url, p_anon: CFG.key });
    if (error) throw error;
    newsFail = false; newsWait = !!(data && data.loading);
    if (data && data.sections && (!newsData || data.at !== newsData.at)) { newsData = data; LS.set('ep_news', JSON.stringify(data)); }
    preloadNewsImgs(newsData);
    // beim allerersten Mal etwa eine Minute warten, dann noch einmal nachsehen
    if (newsWait && newsPoll < 4) { newsPoll++; setTimeout(() => { if (tab === 'news') loadNews(true); }, 45e3); } else newsPoll = 0;
  } catch (e) { console.warn('News', e); newsFail = true; }
  newsBusy = false;
  if (tab === 'news' && !$('#ov').classList.contains('on')) render();
}

function newsAgo(t) {
  if (!t) return '';
  const m = Math.round((Date.now() - t) / 60e3);
  if (m < 60) return m < 2 ? 'gerade eben' : `vor ${m} Min.`;
  const hh = Math.round(m / 60); if (hh < 24) return `vor ${hh} Std.`;
  const d = new Date(t); return `${d.getDate()}. ${MON[d.getMonth()].slice(0, 3)}`;
}
function newsStand(iso) {
  const d = new Date(iso); if (isNaN(d)) return '';
  const t = `${pad(d.getHours())}:${pad(d.getMinutes())} Uhr`;
  return ymd(d) === ymd(new Date()) ? `heute ${t}` : ymd(d) === ymd(addDays(new Date(), -1)) ? `gestern ${t}` : `${d.getDate()}. ${MON[d.getMonth()]} ${t}`;
}
const newsMeta = it => [it.src, newsAgo(it.date)].filter(Boolean).join(' / ');
/* Bilder verkleinert über wsrv.nl (freier Bild-Verkleinerer mit Zwischenspeicher): Vorschau 160 px statt bis zu 2000 px.
   Klappt das nicht, wird das Originalbild geladen. */
const newsThumb = (src, w, hh) => `https://wsrv.nl/?url=${encodeURIComponent(src.replace(/^https?:\/\//, ''))}&w=${w}${hh ? `&h=${hh}&fit=cover&a=attention` : ''}&output=webp&q=72`;
function newsImg(src, cls) {
  if (!src) return null;
  const small = cls === 'nimg', url = small ? newsThumb(src, 160, 160) : newsThumb(src, 900);
  return h('img', { class: cls, src: url, alt: '', loading: small ? 'eager' : 'lazy', decoding: 'async', referrerpolicy: 'no-referrer',
    onerror: e => { const i = e.target; if (i.dataset.orig) i.remove(); else { i.dataset.orig = '1'; i.src = src; } } });
}
// Vorschaubilder schon laden, sobald die Nachrichten da sind (auch wenn die Seite noch nicht offen ist)
let newsPre = '';
function preloadNewsImgs(d) {
  if (!d || !d.sections || newsPre === d.at) return; newsPre = d.at;
  for (const s of d.sections) for (const it of s.items || []) if (it.img) { const i = new Image(); i.decoding = 'async'; i.referrerPolicy = 'no-referrer'; i.src = newsThumb(it.img, 160, 160); }
}

/* Börse: Zeile (auch die Prozente rechts) antippen zeigt Verlauf, Punkte/Euro und Erklärung */
const fmt1 = (n, d) => Number(n).toLocaleString('de-DE', { minimumFractionDigits: d, maximumFractionDigits: d });
const mkDec = m => m.unit === 'Punkte' || m.value >= 1000 ? 0 : 2;
function mkValue(m) { return m.unit === 'Punkte' ? `${fmt1(m.value, 0)} Punkte` : `${fmt1(m.value, mkDec(m))} €`; }
function mkPct(m) { return `${m.chg >= 0 ? '+' : '−'}${fmt1(Math.abs(m.chg), 1)} %`; }
function mkAbsTxt(m) { const a = Math.abs(m.abs == null ? 0 : m.abs), sg = m.chg >= 0 ? '+' : '−'; return m.unit === 'Punkte' ? `${sg}${fmt1(a, 0)} Pkt.` : `${sg}${fmt1(a, a >= 100 ? 0 : 2)} €`; }
// Börse wie die Aktien-App (Jakob, 3. Dez. 2026): Name, kleiner Monatsverlauf, rechts farbiges Feld mit Prozenten.
// Feld antippen wechselt bei allen Zeilen zwischen Prozent und Kurs (Punkte bzw. Euro), Zeile antippen öffnet die Erklärung.
let mkMode = LS.get('ep_mkmode') || 'pct';
function mkBadgeTxt(m) { return mkMode === 'pct' ? mkPct(m) : m.unit === 'Punkte' ? `${fmt1(m.value, 0)} Pkt.` : `${fmt1(m.value, mkDec(m))} €`; }
function mkMini(t, up) {
  if (!t || t.length < 3) return h('span', { class: 'mkmini' });
  const W = 64, H = 26, lo = Math.min(...t), hi = Math.max(...t), r = hi - lo || 1;
  const pts = t.map((v, i) => `${(i / (t.length - 1) * W).toFixed(1)},${(H - 2 - (v - lo) / r * (H - 4)).toFixed(1)}`).join(' ');
  return svgEl(`<svg class="mkmini" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? '#30D158' : '#FF453A'}" stroke-width="1.8" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
}
function mkRow(m, open) {
  const t = m.trend || [];
  const b = h('button', { class: 'mkb ' + (m.chg >= 0 ? 'up' : 'dn'), type: 'button', 'aria-label': 'Prozent oder Kurs' });
  b._m = m; b.textContent = mkBadgeTxt(m);
  b.onclick = e => { e.stopPropagation(); mkMode = mkMode === 'pct' ? 'val' : 'pct'; LS.set('ep_mkmode', mkMode); document.querySelectorAll('.mkb').forEach(x => { if (x._m) x.textContent = mkBadgeTxt(x._m); }); };
  return lrow({ class: 'lr tap mkr', onclick: open || (() => openMarket(m)) }, h('span', { class: 'tx', text: m.name }), mkMini(t, t.length > 2 ? t[t.length - 1] >= t[0] : m.chg >= 0), b);
}
// Größte Bewegungen im DAX: Kachel mit Pfeil, Antippen öffnet ein eigenes Fenster nur mit den Bewegungen (Jakob, Dez. 2026)
function openMovers(movers) {
  const show = () => {
    openSheet('DAX-Bewegungen', [h('div', { class: 'ln mk mvsheet' }, ...movers.slice().sort((x, y) => Math.abs(y.chg) - Math.abs(x.chg)).map(m => mkRow(m, () => { openMarket(m); sheetBack = show; })))]);
  };
  show();
}
function marketBlock(mk, movers) {
  const out = [];
  if (!(mk && mk.length) && !(movers && movers.length)) return out;
  out.push(secHead('Börse', 'heute'), h('div', { class: 'ln mk' }, ...(mk || []).map(m => mkRow(m))));
  if (movers && movers.length) {
    const top = movers.slice().sort((x, y) => Math.abs(y.chg) - Math.abs(x.chg))[0];
    out.push(h('button', { class: 'qb mvtile', type: 'button', onclick: () => openMovers(movers) },
      h('span', { class: 'mvt' }, h('span', { class: 'qbl', text: 'Größte Bewegungen im DAX' }), h('span', { class: 'chev', text: '›' })),
      h('span', { class: 'qbv' }, `${top.name} `, h('span', { class: 'chg ' + (top.chg >= 0 ? 'up' : 'dn'), text: mkPct(top) }), movers.length > 1 ? ` und ${movers.length - 1} weitere` : '')));
  }
  return out;
}
function sparkSvg(vals, up) {
  if (!vals || vals.length < 3) return null;
  const W = 320, H = 110, lo = Math.min(...vals), hi = Math.max(...vals), r = hi - lo || 1;
  const pts = vals.map((v, i) => `${(i / (vals.length - 1) * W).toFixed(1)},${(H - 6 - (v - lo) / r * (H - 12)).toFixed(1)}`).join(' ');
  return svgEl(`<svg class="spark" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none"><polyline points="${pts}" fill="none" stroke="${up ? '#30D158' : '#FF6961'}" stroke-width="2" vector-effect="non-scaling-stroke" stroke-linejoin="round" stroke-linecap="round"/></svg>`);
}
function openMarket(m) {
  const t = m.trend || [], mon = t.length > 5 ? (t[t.length - 1] - t[0]) / t[0] * 100 : null;
  openSheet(m.name, [h('div', { class: 'art mkart' },
    h('div', { class: 'mkbig' }, h('b', { text: mkValue(m) }), h('span', { class: 'chg ' + (m.chg >= 0 ? 'up' : 'dn'), text: `${mkPct(m)} / ${mkAbsTxt(m)}` })),
    h('div', { class: 'ntm', text: 'Veränderung zum Vortag' }),
    m.why ? h('div', { class: 'asub', text: 'Warum?' }) : null,
    m.why ? h('p', { text: m.why }) : h('p', { class: 'apay', text: 'Für heute gibt es keine Erklärung.' }),
    t.length > 5 ? h('div', { class: 'asub', text: 'Letzter Monat' }) : null,
    t.length > 5 ? sparkSvg(t, t[t.length - 1] >= t[0]) : null,
    mon != null ? h('div', { class: 'ntm', text: `${mon >= 0 ? '+' : '−'}${fmt1(Math.abs(mon), 1)} % in etwa einem Monat` }) : null,
    m.note ? h('p', { class: 'apay', text: m.note + '.' }) : null)]);
}
function newsRow(it, s) {
  return h('div', { class: 'lr nr tap', onclick: () => openArticle(it, s) },
    h('div', { class: 'ntt' },
      h('div', { class: 'nth', text: it.title }),
      it.teaser ? h('div', { class: 'ntx', text: it.teaser }) : null,
      h('div', { class: 'ntm', text: newsMeta(it) })),
    newsImg(it.img, 'nimg'));
}
function openArticle(it, s) {
  const terms = it.terms || [], body = it.body && it.body.length ? it.body : [it.teaser].filter(Boolean);
  openSheet(s.title, [h('div', { class: 'art' },
    newsImg(it.img, 'aimg'),
    h('h3', { class: 'ah', text: it.title }),
    h('div', { class: 'ntm', text: newsMeta(it) }),
    ...body.map(p => h('p', { text: p })),
    it.context ? h('div', { class: 'asub', text: 'Einordnung' }) : null,
    it.context ? h('p', { text: it.context }) : null,
    terms.length ? h('div', { class: 'asub', text: 'Begriffe' }) : null,
    ...terms.map(t => h('p', { class: 'term' }, h('b', { text: t.term }), document.createTextNode(' ' + t.text))),
    it.pay ? h('p', { class: 'apay', text: `Bei ${it.src} ist der ganze Artikel nur mit Abo lesbar. Die Zusammenfassung beruht auf dem frei sichtbaren Anfang.` }) : null,
    h('div', { class: 'alinks' },
      h('a', { href: it.url, target: '_blank', rel: 'noopener', text: `Ganzer Artikel bei ${it.src}` }),
      ...(it.also || []).map(a => h('a', { href: a.url, target: '_blank', rel: 'noopener', text: `Auch bei ${a.src}` }))))]);
}

PAGES.news = function () {
  loadNews(); preloadNewsImgs(newsData);
  const d = newsData;
  if (!d || !d.sections || !d.sections.length) {
    const msg = !sb ? 'Ohne Verbindung zur Datenbank gibt es keine Nachrichten.'
      : newsFail ? 'Die Nachrichten konnten gerade nicht geladen werden. Versuch es gleich noch einmal.'
      : 'Die Nachrichten werden gerade zusammengestellt. Beim ersten Mal dauert das etwa eine Minute.';
    return h('div', { class: 'pg' }, h('div', { class: 'ln pad' }, h('p', { class: 'soon', text: msg })));
  }
  return h('div', { class: 'pg news' },
    ...marketBlock(d.markets, d.movers),
    ...d.sections.flatMap(s => [secHead(s.title), h('div', { class: 'ln nl' }, ...s.items.map(it => newsRow(it, s)))]),
    h('p', { class: 'nfoot', text: `Stand ${newsStand(d.at)}${newsWait ? ', wird gerade aktualisiert' : ''}. Ausgewählt und kurz zusammengefasst von der KI, aus Tagesschau, Spiegel, Zeit, Deutschlandfunk, heise, t3n, The Decoder, Handelsblatt und FAZ.` }));
};

// Nach dem Start in Ruhe die Nachrichten und ihre Vorschaubilder holen, damit die News-Seite sofort fertig ist
window.addEventListener('load', () => setTimeout(() => { preloadNewsImgs(newsData); if (sb && tab !== 'news') loadNews(); }, 4000));
