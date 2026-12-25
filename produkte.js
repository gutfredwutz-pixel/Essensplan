'use strict';
/* ============ Meine Lebensmittel: Strichcode, Nährwert-Foto, eigene Produkte ============
   Sammlung `foods` (ganzer Haushalt, in der App „Standard-Produkte“): name, brand, code, v (Nährwerte je 100 g, Reihenfolge wie nutrition.js), portion (g), alias (Text), src ('Strichcode' | 'Foto' | 'Eigen'), by, created.
   Strichcode: ZXing (lib/zxing.min.js, MIT) liest das Kamerabild, Nährwerte kommen von Open Food Facts.
   Foto: die KI (Aufgabe `label`) liest die Nährwerttabelle. */
let myFoods = [];
// Standard-Produkt nur, wenn die Krone gesetzt ist (Jakob, Dez. 2026: Baumstriezel, Pizza Salsiccia standen dort, ohne dass er es wollte).
// Alte Einträge ohne Angabe: Standard, wenn von Foto/Strichcode/selbst angelegt oder mit „Mein Standard für“.
const isStd = p => p && (p.std === true || (p.std == null && (!!p.alias || /^(Foto|Strichcode|Eigen)$/.test(p.src || ''))));
const stdFoods = () => myFoods.filter(isStd);
const CROWN_SVG = '<svg viewBox="0 0 24 24"><path d="M3.5 8.5 8 12.5l4-6.5 4 6.5 4.5-4-1.8 10H5.3z"/></svg>';
const PEN_SVG = '<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
// Krone als Knopf: an = Standard-Produkt
function crownBtn(on, fn) { return h('button', { class: 'crown' + (on ? ' on' : ''), type: 'button', 'aria-label': on ? 'Kein Standard-Produkt mehr' : 'Als Standard-Produkt merken', onclick: e => { e.stopPropagation(); fn(); } }, svgEl(CROWN_SVG)); }

// Open Food Facts liefert alle Werte je 100 g in Gramm; umgerechnet auf die Einheiten der App
const OFF_MAP = [[0, 'energy-kcal', 1], [1, 'proteins', 1], [2, 'fat', 1], [3, 'carbohydrates', 1], [4, 'fiber', 1], [5, 'sugars', 1], [6, 'saturated-fat', 1], [7, 'salt', 1],
  [8, 'vitamin-a', 1e6], [9, 'vitamin-d', 1e6], [10, 'vitamin-e', 1e3], [11, 'vitamin-b1', 1e3], [12, 'vitamin-b2', 1e3], [13, 'vitamin-b6', 1e3], [14, 'vitamin-b9', 1e6], [15, 'vitamin-b12', 1e6], [16, 'vitamin-c', 1e3],
  [17, 'potassium', 1e3], [18, 'calcium', 1e3], [19, 'magnesium', 1e3], [20, 'iron', 1e3], [21, 'zinc', 1e3], [22, 'iodine', 1e6], [23, 'omega-3-fat', 1],
  [24, 'monounsaturated-fat', 1], [25, 'polyunsaturated-fat', 1], [26, 'omega-6-fat', 1], [27, 'alpha-linolenic-acid', 1], [28, 'eicosapentaenoic-acid', 1], [29, 'docosahexaenoic-acid', 1],
  [31, 'starch', 1], [32, 'vitamin-k', 1e6], [33, 'vitamin-pp', 1e3], [34, 'pantothenic-acid', 1e3], [35, 'biotin', 1e6], [36, 'phosphorus', 1e3], [37, 'copper', 1e3], [38, 'manganese', 1e3], [39, 'lactose', 1]];
function offVec(n) {
  const v = new Array(NV).fill(0);
  for (const [i, k, f] of OFF_MAP) { const x = +n[k + '_100g']; if (x > 0) v[i] = Math.round(x * f * 1000) / 1000; }
  if (!v[0] && +n['energy_100g']) v[0] = Math.round(+n['energy_100g'] / 4.184);
  if (!v[14] && +n['folates_100g']) v[14] = Math.round(+n['folates_100g'] * 1e6);
  return v;
}
async function offProduct(code) {
  const u = `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(code)}.json?fields=code,product_name,product_name_de,generic_name_de,brands,nutriments,serving_quantity,quantity`;
  const j = await (await fetch(u)).json();
  if (!j || j.status !== 1 || !j.product) return null;
  const p = j.product, n = p.nutriments || {};
  if (n['energy-kcal_100g'] == null && n['energy_100g'] == null) return { code, name: p.product_name_de || p.product_name || '', brand: (p.brands || '').split(',')[0].trim(), v: null };
  return { code, name: p.product_name_de || p.product_name || p.generic_name_de || 'Produkt', brand: (p.brands || '').split(',')[0].trim(), v: offVec(n), portion: Math.round(+p.serving_quantity) || null, src: 'Strichcode' };
}

/* ---- Unterseite in einem offenen Sheet, zurück per Wischen nach rechts ---- */
function subSheet(title, content, onBack) {
  const s = $('#sheet'); const saved = [...s.childNodes], sc = s.scrollTop, prevBack = sheetBack, cls = s.className;
  const restore = () => { if (onBack) onBack(); s.className = cls; s.replaceChildren(...saved); $('#ov').classList.add('on'); lockBody(true); barColor(); s.scrollTop = sc; sheetBack = prevBack; };
  openSheet(title, content); sheetBack = restore;
  const x = $('#sheet .xclose'); if (x) x.onclick = () => { if (onBack) onBack(); restore(); };
  return restore;
}

/* ---- Strichcode scannen ---- */
let zxingP = null;
function loadZxing() { if (window.ZXing) return Promise.resolve(); if (!zxingP) zxingP = new Promise((res, rej) => { const sc = document.createElement('script'); sc.src = 'lib/zxing.min.js'; sc.onload = res; sc.onerror = rej; document.head.appendChild(sc); }); return zxingP; }
function zxReader() {
  const Z = window.ZXing, hints = new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS, [Z.BarcodeFormat.EAN_13, Z.BarcodeFormat.EAN_8, Z.BarcodeFormat.UPC_A, Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER, true);
  const r = new Z.MultiFormatReader(); r.setHints(hints); return r;
}
function zxDecode(reader, canvas) {
  const Z = window.ZXing;
  try { return reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.HTMLCanvasElementLuminanceSource(canvas)))).getText(); } catch (e) { return null; }
}
async function decodeImageFile(file) {
  await loadZxing(); const reader = zxReader();
  const bmp = await createImageBitmap(file); const c = document.createElement('canvas'), ctx = c.getContext('2d');
  for (const rot of [0, 90]) {
    const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height)), w = Math.round(bmp.width * k), hh = Math.round(bmp.height * k);
    if (rot) { c.width = hh; c.height = w; ctx.translate(hh, 0); ctx.rotate(Math.PI / 2); } else { c.width = w; c.height = hh; }
    ctx.drawImage(bmp, 0, 0, w, hh); ctx.setTransform(1, 0, 0, 1, 0, 0);
    const t = zxDecode(reader, c); if (t) return t;
  }
  return null;
}
// Öffnet die Kamera; onCode(code) bekommt die erkannte Nummer
function openScanner(onCode) {
  let stream = null, timer = 0, done = false;
  const video = h('video', { class: 'scanv', playsinline: '', muted: '', autoplay: '' });
  const msg = h('div', { class: 'scanmsg', text: 'Kamera startet …' });
  const num = h('input', { class: 'scannum', placeholder: 'Oder Nummer eintippen', inputmode: 'numeric', enterkeyhint: 'search' });
  const file = h('input', { type: 'file', accept: 'image/*', class: 'hidden' });
  const stop = () => { done = true; clearInterval(timer); if (stream) stream.getTracks().forEach(t => t.stop()); stream = null; };
  const finish = code => { if (done && !code) return; stop(); if (navigator.vibrate) navigator.vibrate(30); back(); onCode(code); };
  num.addEventListener('keydown', e => { if (e.key === 'Enter' && /^\d{6,14}$/.test(num.value.trim())) finish(num.value.trim()); });
  file.addEventListener('change', async () => { const f = file.files[0]; if (!f) return; msg.textContent = 'Lese das Foto …'; const t = await decodeImageFile(f).catch(() => null); if (t) finish(t); else msg.textContent = 'Auf dem Foto war kein Strichcode zu erkennen. Nochmal näher und gerade versuchen.'; });
  const back = subSheet('Strichcode scannen', [h('div', { class: 'scanbox' }, video, h('div', { class: 'scanline' })), msg,
    h('div', { class: 'ln scanalt' }, lrow({ class: 'lr' }, num), lrow({ class: 'lr tap', onclick: () => file.click() }, h('span', { class: 'tx', text: 'Foto vom Strichcode wählen' }), h('span', { class: 'chev', text: '›' }))), file], stop);
  (async () => {
    try {
      await loadZxing(); if (done) return;
      stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }, audio: false });
      if (done) { stream.getTracks().forEach(t => t.stop()); return; }
      video.srcObject = stream; await video.play().catch(() => { });
      msg.textContent = 'Halte den Strichcode in den Rahmen.';
      const reader = zxReader(), c = document.createElement('canvas'), ctx = c.getContext('2d', { willReadFrequently: true });
      timer = setInterval(() => {
        if (done || !video.videoWidth) return;
        const vw = video.videoWidth, vh = video.videoHeight, sw = Math.round(vw * 0.8), sh = Math.round(vh * 0.45);
        c.width = sw; c.height = sh; ctx.drawImage(video, (vw - sw) / 2, (vh - sh) / 2, sw, sh, 0, 0, sw, sh);
        const t = zxDecode(reader, c); if (t) finish(t);
      }, 180);
    } catch (e) { console.warn(e); msg.textContent = 'Kein Zugriff auf die Kamera. Du kannst ein Foto vom Strichcode wählen oder die Nummer eintippen.'; }
  })();
}

/* ---- Nährwerttabelle fotografieren ---- */
const LABEL_MICRO = [[/vitamin a\b|retinol/, 8, 'µg'], [/vitamin d/, 9, 'µg'], [/vitamin e/, 10, 'mg'], [/vitamin b1\b|thiamin/, 11, 'mg'], [/vitamin b2|riboflavin/, 12, 'mg'], [/vitamin b6/, 13, 'mg'], [/fols|folat|vitamin b9/, 14, 'µg'], [/vitamin b12|cobalamin/, 15, 'µg'], [/vitamin c/, 16, 'mg'],
  [/kalium|potassium/, 17, 'mg'], [/calcium|kalzium/, 18, 'mg'], [/magnesium/, 19, 'mg'], [/eisen|iron/, 20, 'mg'], [/zink|zinc/, 21, 'mg'], [/jod|iod/, 22, 'µg'], [/omega.?3/, 23, 'g'], [/einfach unges|monounsat/, 24, 'g'], [/mehrfach unges|polyunsat/, 25, 'g'], [/omega.?6/, 26, 'g'],
  [/alpha.?linol|\bala\b/, 27, 'g'], [/\bepa\b|eicosapent/, 28, 'g'], [/\bdha\b|docosahex/, 29, 'g'], [/st(ä|ae)rke|starch/, 31, 'g'], [/vitamin k/, 32, 'µg'], [/niacin|vitamin b3/, 33, 'mg'], [/panthoten|pantothen|vitamin b5/, 34, 'mg'], [/biotin|vitamin b7/, 35, 'µg'], [/phosphor/, 36, 'mg'], [/kupfer|copper/, 37, 'mg'], [/mangan/, 38, 'mg'], [/lactose|laktose|milchzucker/, 39, 'g']];
const UNIT_F = { g: 1, mg: 1e-3, 'µg': 1e-6, ug: 1e-6, mcg: 1e-6 };
function convUnit(x, from, to) { const a = UNIT_F[String(from || to).toLowerCase().replace('μ', 'µ')] || UNIT_F[to]; return x * a / UNIT_F[to]; }
async function labelFromPhoto(file) {
  if (typeof aiCall !== 'function' || aiState === false) throw new Error('Für das Foto wird die KI gebraucht. Sie ist gerade nicht erreichbar.');
  const b64 = await toJpeg64(file, 1600);
  const d = await aiCall('label', { frames: [b64], text: 'Lies die Nährwerttabelle und den Produktnamen auf dem Foto.' });
  if (!d || d.kcal == null) return null;
  const v = new Array(NV).fill(0);
  [[0, 'kcal'], [1, 'protein'], [2, 'fat'], [3, 'carbs'], [4, 'fiber'], [5, 'sugar'], [6, 'sat_fat'], [7, 'salt']].forEach(([i, k]) => { const x = +d[k]; if (x > 0) v[i] = Math.round(x * 100) / 100; });
  for (const m of d.micros || []) { const nm = norm(m.name || '').replace(/ä/g, 'a'); const hit = LABEL_MICRO.find(([re]) => re.test(String(m.name || '').toLowerCase()) || re.test(nm)); if (hit && +m.amount > 0) v[hit[1]] = Math.round(convUnit(+m.amount, m.unit, hit[2]) * 1000) / 1000; }
  return { name: d.name || 'Produkt', brand: d.brand || '', v, portion: Math.round(+d.portion_g) || null, src: 'Foto' };
}

/* ---- Produkt ansehen, speichern, eintragen ---- */
const KEY_ROWS = [[0, 'Kalorien', 'kcal'], [1, 'Eiweiß', 'g'], [3, 'Kohlenhydrate', 'g'], [5, 'davon Zucker', 'g'], [2, 'Fett', 'g'], [6, 'davon gesättigt', 'g'], [4, 'Ballaststoffe', 'g'], [7, 'Salz', 'g']];
const numDe = x => (x >= 100 ? fmtInt(x) : String(Math.round(x * 10) / 10).replace('.', ','));
function myFoodId(p) { return p.id || (p.code ? 'c' + p.code : slug(p.name || 'produkt') + '-' + Date.now().toString(36)); }
async function saveMyFood(p) {
  const id = myFoodId(p); p.id = id;
  const doc = { name: p.name, brand: p.brand || '', code: p.code || '', v: p.v, portion: p.portion || null, alias: p.alias || '', src: p.src || 'Eigen', std: p.std !== false, by: me(), created: p.created || Date.now() };
  await db.collection('foods').doc(id).set(doc);
  const i = myFoods.findIndex(x => x.id === id); if (i >= 0) myFoods[i] = { id, ...doc }; else myFoods.push({ id, ...doc });
  return id;
}
// p: Produkt; onUse(food) trägt ein (optional)
function openProductSheet(p, onUse, opts = {}) {
  const saved = () => !!(p.id && myFoods.some(x => x.id === p.id && isStd(x)));
  const name = h('input', { class: 'pdname', value: p.name || '', placeholder: 'Name' });
  const alias = h('input', { class: 'pdin', value: p.alias || '', placeholder: 'z. B. Skyr, Whey' });
  const portion = h('input', { class: 'pdin', value: p.portion ? String(p.portion) : '', placeholder: '100', inputmode: 'decimal' });
  const amount = h('input', { class: 'pdin', value: String(p.portion || 100), inputmode: 'decimal' });
  const status = h('div', { class: 'pdstat' });
  const autosave = () => { if (!saved()) return; p.name = name.value.trim() || p.name; p.alias = alias.value.trim(); p.portion = +String(portion.value).replace(',', '.') || null; saveMyFood(p).then(() => status.textContent = 'Gespeichert', () => status.textContent = 'Nicht gespeichert, keine Verbindung'); };
  [name, alias, portion].forEach(x => x.addEventListener('change', autosave));
  if (opts.edit && !p.v) p.v = new Array(NV).fill(0);
  const v = p.v || [];
  const rows = KEY_ROWS.map(([i, nm, u]) => {
    if (opts.edit) { const inp = h('input', { class: 'pdin', value: v[i] ? String(v[i]).replace('.', ',') : '', placeholder: '0', inputmode: 'decimal' }); inp.addEventListener('change', () => { v[i] = Math.max(0, +String(inp.value).replace(',', '.') || 0); autosave(); }); return lrow({}, h('span', { class: 'tx' + (/^davon/.test(nm) ? ' dim' : ''), text: nm }), inp, h('span', { class: 'dim pdu', text: u })); }
    return lrow({}, h('span', { class: 'tx' + (/^davon/.test(nm) ? ' dim' : ''), text: nm }), h('span', { class: 'n', text: v[i] ? `${numDe(v[i])} ${u}` : (i <= 3 ? '0 ' + u : '-') }));
  });
  const refs = typeof REF !== 'undefined' ? REF : {};
  const micro = Object.keys(refs).map(Number).filter(i => i > 7 && i !== 1 && v[i] > 0).map(i => lrow({}, h('span', { class: 'tx', text: refs[i][1] }), h('span', { class: 'n', text: `${numDe(v[i])} ${refs[i][2]}` })));
  // Krone = Standard-Produkt (Jakob, Dez. 2026): nur dann wird es gespeichert und beim Eintragen bevorzugt
  const crownWrap = h('span', { class: 'pdcrown' });
  const drawCrown = () => crownWrap.replaceChildren(crownBtn(saved(), async () => {
    p.name = name.value.trim() || p.name; p.alias = alias.value.trim(); p.portion = +String(portion.value).replace(',', '.') || null;
    try { if (saved()) { p.std = false; await saveMyFood(p); status.textContent = 'Kein Standard-Produkt mehr'; } else { p.std = true; if (!p.alias) { p.alias = p.name; alias.value = p.name; } await saveMyFood(p); status.textContent = 'Als Standard-Produkt gemerkt'; } } catch (e) { showErr(e); }
    drawCrown(); }));
  drawCrown();
  if (opts.std && !saved() && p.v) { p.std = true; if (!p.alias) p.alias = p.name; saveMyFood(p).then(() => { drawCrown(); status.textContent = 'Als Standard-Produkt gemerkt'; if (typeof render === 'function') render(); }, showErr); }
  const useBtn = onUse ? h('button', { class: 'pdbtn', onclick: async () => {
    const g = Math.max(1, Math.round(+String(amount.value).replace(',', '.') || 100));
    p.name = name.value.trim() || p.name; p.alias = alias.value.trim(); p.portion = +String(portion.value).replace(',', '.') || p.portion || null;
    back(); onUse(foodFromProduct(p, g));
  } }, 'Eintragen') : null;
  const del = saved() && opts.allowDelete ? h('button', { class: 'pdbtn dim', onclick: async () => { await db.collection('foods').doc(p.id).delete().catch(showErr); myFoods = myFoods.filter(x => x.id !== p.id); back(); if (opts.onDelete) opts.onDelete(); } }, 'Löschen') : null;
  const back = subSheet(p.brand ? p.brand : opts.edit ? 'Selbst anlegen' : p.src === 'BLS' ? 'Lebensmittel' : 'Produkt', [
    h('div', { class: 'pd' },
      h('div', { class: 'pdtop' }, name, crownWrap),
      h('div', { class: 'pdsrc', text: p.src === 'Foto' ? 'Von deinem Foto der Nährwerttabelle' : p.src === 'Strichcode' ? `Strichcode ${p.code || ''}, Werte von Open Food Facts` : p.src === 'OFF' ? 'Herstellerangaben von Open Food Facts' : p.src === 'BLS' ? `Lebensmittel-Datenbank: ${p.bls || p.name}${window.MARKT && window.MARKT[p.bls || p.name] ? ', Kalorien und Makros wie auf Etiketten (USDA)' : ''}` : p.src === 'KI' ? (p.bls || 'Von der KI geschätzt') : opts.edit ? 'Trag die Werte pro 100 g von der Packung ein' : 'Eigenes Lebensmittel' }),
      onUse ? h('div', { class: 'pdline' }, h('span', { text: 'Gegessen' }), amount, h('span', { class: 'dim', text: 'g' }), h('span', { class: 'pdsp' }), useBtn) : null,
      secHead('Pro 100 g'), h('div', { class: 'ln' }, ...rows),
      micro.length ? secHead('Vitamine und Mineralstoffe') : null, micro.length ? h('div', { class: 'ln' }, ...micro) : null,
      secHead('Einstellungen'), h('div', { class: 'ln' },
        lrow({}, h('span', { class: 'tx', text: 'Eine Portion' }), portion, h('span', { class: 'dim', text: 'g' })),
        lrow({ class: 'lr col' }, h('span', { class: 'tx', text: 'Mein Standard für' }), alias)),
      h('div', { class: 'pdacts' }, del), status)]);
  return back;
}
function foodFromProduct(p, g) {
  const src = p.src === 'BLS' ? (p.bls || p.name) : p.src === 'OFF' ? `${p.brand ? p.brand + ', ' : ''}Open Food Facts` : p.brand ? `${p.brand}, eigenes Produkt` : 'Eigenes Produkt';
  return { name: p.name, amt: `${fmtInt(g)} g`, gr: g, v: p.v, src, portion: p.portion || 100, piece: p.portion || 100, my: p.id && isStd(myFoods.find(x => x.id === p.id)) ? p.id : null, t: Date.now() };
}

/* ---- Lebensmittel selbst suchen ---- */
// Andere Namen für dasselbe (Datenbank ist deutsch): Suche nimmt beide
const FOOD_SYN = [[/spare ?-?ribs?|schalrippe\w*|baby ?back ?ribs?/, 'rippchen'], [/pulled pork/, 'schwein schulter'], [/pulled beef/, 'rind schulter'], [/chicken/, 'hahnchen'], [/\bbeef\b/, 'rind'], [/\bpork\b/, 'schwein'], [/\bturkey\b/, 'pute'], [/salmon/, 'lachs'], [/shrimps?|prawns?/, 'garnele'], [/\bfries\b/, 'pommes'], [/peanut ?butter/, 'erdnussbutter'], [/sweet ?potato(es)?/, 'susskartoffel'], [/cottage cheese/, 'huttenkase']];
// Eine Suche für alles (Suchfenster und Details fanden früher Verschiedenes): genau, dann andere Namen, dann ohne Wortendungen
function foodSearch(q) {
  const out = foodSearch0(q); if (q.__tail || out.length >= 12) return out;
  const n = norm(String(q)), more = [];
  for (const [re, to] of FOOD_SYN) if (re.test(n)) more.push(n.replace(re, to));
  if (out.length < 5) { const st = n.split(' ').filter(w => w.length >= 3).map(w => w.length > 4 ? w.replace(/(en|e|n|s)$/, '') : w).join(' '); if (st && st !== n) more.push(st); }
  const seen = new Set(out.map(x => norm(x.bls || x.name)));
  for (const m of more) for (const x of foodSearch0(m)) { const k = norm(x.bls || x.name); if (!seen.has(k)) { seen.add(k); out.push(x); } }
  return out.slice(0, 40);
}
const macTxt = v => `${nf(v[2] || 0)} g Fett, ${nf(v[1] || 0)} g Eiweiß`;
// Eine Zeile je Treffer, überall gleich: Name, genaue Beschreibung, Fett und Eiweiß, rechts Kalorien je 100 g
function foodRow(x, onclick) {
  const ds = [x.brand, x.bls && norm(x.bls) !== norm(x.name) ? x.bls : ''].filter(Boolean).join(', ');
  return lrow({ class: 'lr tap frow2', onclick }, h('span', { class: 'tx' }, h('span', { text: x.name }), ds ? h('span', { class: 'desc', text: ds }) : null, h('span', { class: 'desc mac', text: macTxt(x.v) })),
    h('span', { class: 'n' }, h('b', { text: fmtInt(x.v[0]) }), ' kcal'));
}
// Typische Sorten aus dem Supermarkt von der KI (Haiku, unter 0,1 Cent), wenn die Datenbank wenig hergibt. Ergebnis im Gerät gemerkt.
const varCache = new Map();
async function foodVariants(q) {
  const k = norm(q); if (k.length < 3 || typeof aiCall !== 'function' || aiState === false) return [];
  if (varCache.has(k)) return varCache.get(k);
  const p = (async () => { await loadBls().catch(() => { }); const d = await aiCall('varianten', { text: q });
    return ((d && d.foods) || []).filter(x => x && x.name && +x.kcal > 0 && +x.kcal < 950).slice(0, 6).map(x => ({ name: cap(x.name), v: aiFood({ ...x, eigeneWerte: true }, 100)[0].v, portion: Math.round(+x.grams) || 100, src: 'KI' })); })();
  varCache.set(k, p); p.then(r => { if (!r.length) varCache.delete(k); }, () => varCache.delete(k));
  return p;
}
function foodSearch0(q) {
  const words = norm(q).split(' ').filter(w => w.length >= 2); if (!words.length) return [];
  const has = t => { const k = norm(t); return words.every(w => k.includes(w)); };
  // Rangfolge (Jakob: „Lachs“ zeigte Fisch, Schweinelachs, Lachs im Blätterteig): Treffer im Namen vor Treffern nur in der Beschreibung,
  // Name beginnt mit dem Wort vor Wort mittendrin, Grundlebensmittel (roh, natur) vor Zubereitetem, kurze Namen vor langen
  const score = (name, desc, mine) => {
    const n = norm(name), d = norm(desc || ''), w0 = words[0];
    let r = mine ? -3 : 0;
    if (!words.every(w => n.includes(w))) r += 6;
    if (n === words.join(' ') || n.replace(/(n|en|e|s)$/, '') === w0.replace(/(n|en|e|s)$/, '')) r -= 3;
    else if (n.startsWith(w0)) r -= 1;
    else if (new RegExp('(^| )' + w0).test(n)) r += 0.5; else r += 2.5;
    const full = name + ' ' + (desc || '');
    if (BLS_ODD.test(full) && !BLS_ODD.test(q)) r += 4;
    if (PREP.test(full) && !PREP.test(q)) r += 1.5; PREP.lastIndex = 0;
    if (/\broh\b/.test(desc || name) && !/frittiert|gesalzen|getrocknet/.test(desc || name)) r -= 0.5;
    return r + Math.min(3, (desc || name).length / 30);
  };
  const out = [], seen = new Set(), seenBls = new Set();
  const push = (x) => { const k = norm(x.name), kb = x.bls ? norm(x.bls) : ''; if (seen.has(k) || (kb && seenBls.has(kb) && !x.mine)) return; seen.add(k); if (kb) seenBls.add(kb); out.push(x); };
  const cand = [];
  for (const p of stdFoods()) if (p.v && has(`${p.name} ${p.brand || ''} ${p.alias || ''}`)) cand.push([{ ...p, mine: true }, score(p.name + ' ' + (p.alias || ''), '', true)]);
  for (const [al, bls, portion, piece, v] of window.DIARY_FOODS || []) if (has(al.replace(/\|/g, ' ') + ' ' + bls)) { const nm = deUml(al.split('|').find(a => has(a)) || al.split('|')[0]); cand.push([{ name: cap(nm), bls, v, portion, src: 'BLS' }, score(nm, bls) - 0.3]); }
  for (const [k, v] of Object.entries(window.NUTRI || {})) { const ds = (window.NUTRI_DESC || {})[k] || ''; if (has(k + ' ' + ds)) { const b = baseByKey.get(k); const nm = b ? b.name : cap(k); cand.push([{ name: nm, bls: ds, v, portion: PIECE[k] || 100, src: 'BLS' }, score(nm, ds) - 0.3]); } }
  if (blsAll) for (const [n, v] of blsAll) if (has(n) && !isComposite(n)) cand.push([{ name: n, bls: n, v, portion: 100, src: 'BLS' }, score(n, '')]);
  cand.sort((a, b) => a[1] - b[1]).forEach(([x]) => push(x));
  // Nichts oder wenig gefunden bei einem zusammengesetzten Wort: hinteren Teil suchen (Brombeermarmelade → Marmelade)
  if (out.length < 3 && words.length === 1 && words[0].length >= 7 && !q.__tail) for (let k = 1; k <= words[0].length - 4; k++) {
    const t = new String(words[0].slice(k)); t.__tail = 1; const r = foodSearch0(t); if (r.length) { r.forEach(push); break; }
  }
  return out.slice(0, 40);
}
// Supermarkt-Produkte. Die alte Suchadresse von Open Food Facts gibt es seit Dez. 2026 nur noch mit Konto,
// deshalb zuerst deren neuer Suchdienst, sonst die alte. Antwortet beides nicht: leere Liste, nie ein Fehler.
const offMem = new Map();
async function offSearch(q) {
  const k = norm(q); if (offMem.has(k)) return offMem.get(k);
  const get = async u => { const r = await fetch(u); if (!r.ok || !/json/.test(r.headers.get('content-type') || '')) throw new Error('OFF ' + r.status); return r.json(); };
  const F = 'code,product_name,product_name_de,brands,nutriments,serving_quantity', e = encodeURIComponent(q); let ps;
  try { ps = (await get(`https://search.openfoodfacts.org/search?page_size=50&langs=de&fields=${F}&q=${e}`)).hits; }
  catch (err) { ps = (await get(`https://world.openfoodfacts.org/cgi/search.pl?search_simple=1&json=1&page_size=20&lc=de&cc=de&fields=${F}&search_terms=${e}`)).products; }
  // Die Suche liefert Marken als ['xx:tillman-s', 'xx:tillmanns']: Kürzel weg, lesbare Schreibweise bevorzugen
  const br = b => { const l = (Array.isArray(b) ? b : String(b || '').split(',')).map(x => String(x).replace(/^[a-z]{2}:/, '').trim()).filter(Boolean), t = l.find(x => !x.includes('-')) || (l[0] || '').replace(/-s$/, '’s').replace(/-/g, ' '); return t === t.toLowerCase() ? t.replace(/(^|\s)\S/g, c => c.toUpperCase()) : t; }, seen = new Set();
  const r = (ps || []).filter(p => p.nutriments && +p.nutriments['energy-kcal_100g'] > 0 && (p.product_name_de || p.product_name)).map(p => ({ name: p.product_name_de || p.product_name, brand: br(p.brands), code: p.code, v: offVec(p.nutriments), portion: Math.round(+p.serving_quantity) || null, src: 'OFF' }))
    .filter(p => { const id = norm(p.brand + p.name) + Math.round(p.v[0]); if (seen.has(id)) return false; seen.add(id); return true; });
  offMem.set(k, r); return r;
}
function searchFlow(onUse0, q0) {
  loadBls().catch(() => { });
  let backS = null; const onUse = onUse0 ? f => { if (backS) backS(); onUse0(f); } : null;
  const q = h('input', { class: 'scannum', placeholder: 'Lebensmittel oder Produkt', enterkeyhint: 'search', autocomplete: 'off' });
  const res = h('div', { class: 'ln sep' }), vars = h('div'), more = h('div', { class: 'offmore' });
  const row = x => foodRow(x, () => openProductSheet({ ...x }, onUse, { autoSave: !!(x.src === 'OFF') }));
  let t = 0;
  const run = () => { const r = foodSearch(q.value); res.replaceChildren(...r.map(row)); const sh = $('#sheet'); if (sh && sh.classList.contains('srch')) sh.scrollTop = 0; };
  q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(run, 180); });
  q.addEventListener('keydown', e => { if (e.key === 'Enter') { q.blur(); run(); } });
  // Typische Sorten (KI) und Packungen (Open Food Facts) kommen dazu, sobald kurz nichts getippt wird
  let offT = 0, offQ = '';
  const block = (title, r) => r.length ? [h('div', { class: 'sh' }, h('span', { class: 'st', text: title })), h('div', { class: 'ln sep' }, ...r.map(row))] : [];
  const loadOff = () => {
    const w = q.value.trim(); if (w.length < 3 || w === offQ) return; offQ = w;
    const still = () => q.value.trim() === w; let wait = 2; vars.replaceChildren(h('div', { class: 'ln' }, lrow({}, h('span', { class: 'tx dim', text: 'Suche weitere Sorten …' })))); more.replaceChildren();
    const done = (el, kids) => { wait--; if (!still()) return; if (el !== vars && !wait && vars.querySelector('.dim')) vars.replaceChildren(); el.replaceChildren(...kids);
      if (!wait && !res.children.length && !vars.children.length && !more.children.length) vars.replaceChildren(h('div', { class: 'ln' }, lrow({}, h('span', { class: 'tx dim', text: 'Nichts gefunden. Leg es unten selbst an.' })))); };
    foodVariants(w).then(r => done(vars, block('Typische Sorten, geschätzt', r)), () => done(vars, []));
    offSearch(w).then(r => done(more, block('Aus dem Supermarkt', r.slice(0, 15))), () => done(more, []));
  };
  q.addEventListener('input', () => { clearTimeout(offT); if (!q.value.trim()) { offQ = ''; vars.replaceChildren(); more.replaceChildren(); } offT = setTimeout(loadOff, 800); });
  backS = subSheet('Lebensmittel suchen', [h('div', { class: 'ln' }, lrow({ class: 'lr' }, q)), res, vars, more,
    h('div', { class: 'ln srchmore' },
      lrow({ class: 'lr tap', onclick: () => scanFlow(onUse) }, h('span', { class: 'tx', text: 'Strichcode scannen' }), h('span', { class: 'chev', text: '›' })),
      lrow({ class: 'lr tap', onclick: () => photoFlow(onUse) }, h('span', { class: 'tx', text: 'Nährwerte fotografieren' }), h('span', { class: 'chev', text: '›' })),
      lrow({ class: 'lr tap', onclick: () => openProductSheet({ name: cap(q.value.trim()), src: 'Eigen' }, onUse, { edit: true }) }, h('span', { class: 'tx', text: 'Selbst anlegen' }), h('span', { class: 'chev', text: '›' })))]);
  // Suchfeld bleibt oben stehen (Jakob, 20. Dez. 2026): feste Fensterhöhe, damit das Fenster beim Laden der Treffer nicht wächst und das Feld wegschiebt
  $('#sheet').classList.add('fixh', 'srch');
  if (q0) { q.value = q0; run(); loadBls().then(run, () => { }); offT = setTimeout(loadOff, 300); } else setTimeout(() => q.focus(), 60);
}
// Ganzer Ablauf: scannen → nachschlagen → Produktfenster
function scanFlow(onUse, opts = {}) {
  openScanner(async code => {
    const known = myFoods.find(x => x.code === code); if (known) return openProductSheet({ ...known }, onUse, opts);
    toast('Suche das Produkt …');
    let p = null; try { p = await offProduct(code); } catch (e) { toast('Open Food Facts gerade nicht erreichbar'); return; }
    if (!p) { toast('Produkt nicht gefunden. Fotografier die Nährwerttabelle.'); return photoFlow(onUse, { code }, opts); }
    if (!p.v) { toast('Zu diesem Produkt fehlen Nährwerte. Fotografier die Nährwerttabelle.'); return photoFlow(onUse, { code, name: p.name, brand: p.brand }, opts); }
    openProductSheet(p, onUse, opts);
  });
}
function photoFlow(onUse, base = {}, opts = {}) {
  const file = h('input', { type: 'file', accept: 'image/*' }); file.style.display = 'none'; document.body.appendChild(file);
  file.addEventListener('change', async () => {
    const f = file.files[0]; file.remove(); if (!f) return;
    toast('Lese die Nährwerte …');
    try {
      const p = await labelFromPhoto(f);
      if (!p) return toast('Auf dem Foto war keine Nährwerttabelle zu lesen. Nochmal gerade und näher versuchen.');
      if (base.code) p.code = base.code; if (base.name && (!p.name || p.name === 'Produkt')) p.name = base.name; if (base.brand && !p.brand) p.brand = base.brand;
      openProductSheet(p, onUse, opts);
    } catch (e) { toast(e.message || 'Konnte das Foto nicht lesen'); }
  });
  file.click();
}

/* ---- Erkennung: eigene Produkte zuerst ---- */
function myFoodIndex() {
  const m = new Map();
  for (const p of stdFoods()) {
    const keys = [p.name, p.brand ? p.brand + ' ' + p.name : '', ...(p.alias || '').split(/[,;]/)].map(x => norm(String(x || '').replace(/[-–/]/g, ' '))).filter(x => x.length >= 2);
    for (const k of keys) if (!m.has(k)) m.set(k, p);
  }
  return m;
}
function mineF(p) { return { name: p.name, src: p.brand ? `${p.brand}, eigenes Produkt` : 'Eigenes Produkt', v: p.v, portion: p.portion || 100, piece: p.portion || 100 }; }
function findMine(words) {
  if (!stdFoods().length) return null; const m = myFoodIndex(), myFoods = stdFoods();
  for (let n = Math.min(5, words.length); n >= 1; n--) for (let s = 0; s + n <= words.length; s++) {
    const p = m.get(words.slice(s, s + n).join(' '));
    if (p && p.v) return { s, n, f: mineF(p) };
  }
  // Mindestens zwei gesagte Wörter, die alle im Produktnamen stecken („Clear Whey“ → „Clear Whey Pfirsich“)
  for (let n = Math.min(4, words.length); n >= 2; n--) for (let s = 0; s + n <= words.length; s++) {
    const ph = words.slice(s, s + n);
    const hits = myFoods.filter(p => p.v && ph.every(w => norm(`${p.brand || ''} ${p.name}`.replace(/[-–/]/g, ' ')).split(' ').includes(w)));
    if (hits.length) return { s, n, f: mineF(hits.sort((a, b) => a.name.length - b.name.length)[0]) };
  }
  // Ein Wort, das genau ein eigenes Produkt im Namen trägt („Skyr“ → dein Skyr), nicht bei allgemeinen Wörtern
  const GEN = new Set(['protein', 'natur', 'light', 'bio', 'vegan', 'classic', 'original', 'mild', 'fettarm', 'zero', 'plus', 'high', 'mit', 'und', 'ohne']);
  for (let s = 0; s < words.length; s++) {
    const w = words[s]; if (w.length < 4 || GEN.has(w)) continue;
    const hits = myFoods.filter(p => p.v && norm(`${p.brand || ''} ${p.name}`.replace(/[-–/]/g, ' ')).split(' ').includes(w));
    if (hits.length === 1) return { s, n: 1, f: mineF(hits[0]) };
  }
  return null;
}
function myFoodsContext() { const myFoods = stdFoods(); return myFoods.length ? 'Eigene Standard-Produkte (sagt die Person ein Wort aus „Standard für“ oder etwas Passendes, genau dieses Produkt mit diesem Namen nehmen; Portion in g): ' + myFoods.slice(0, 60).map(p => `${p.name}${p.brand ? ' (' + p.brand + ')' : ''}${p.alias ? ' [Standard für: ' + p.alias + ']' : ''}${p.portion ? ' ' + p.portion + ' g' : ''}`).join('; ') : ''; }

/* ---- Einstellungen > Meine Lebensmittel ---- */
function myFoodsPage(note) {
  const list = stdFoods().sort((a, b) => (a.name || '').localeCompare(b.name || '', 'de'));
  const re = () => refreshSet();
  return [note('Sagst du beim Eintragen den Namen oder „Mein Standard für“, nimmt die App genau dieses Produkt.'),
    h('div', { class: 'ln' },
      lrow({ class: 'lr tap', onclick: () => scanFlow(null) }, h('span', { class: 'tx', text: 'Strichcode scannen' }), h('span', { class: 'chev', text: '›' })),
      lrow({ class: 'lr tap', onclick: () => photoFlow(null) }, h('span', { class: 'tx', text: 'Nährwerttabelle fotografieren' }), h('span', { class: 'chev', text: '›' })),
      lrow({ class: 'lr tap', onclick: () => openProductSheet({ name: '', src: 'Eigen' }, null, { edit: true }) }, h('span', { class: 'tx', text: 'Selbst anlegen' }), h('span', { class: 'chev', text: '›' }))),
    list.length ? h('div', { class: 'ln', style: 'margin-top:18px' }, ...list.map(p => lrow({ class: 'lr tap', onclick: () => openProductSheet({ ...p }, null, { allowDelete: true, onDelete: re }) }, h('span', { class: 'tx', text: p.name }), h('span', { class: 'n', text: p.brand || '' }), h('span', { class: 'chev', text: '›' })))) : note('Noch keine eigenen Lebensmittel.')];
}
