'use strict';
/* Live-Diktat über ElevenLabs Scribe Realtime (WebSocket). Der Text erscheint, während man spricht.
   Vorteil gegenüber der Spracherkennung von iOS: nur eine Mikrofon-Abfrage (keine zusätzliche „Spracherkennung“-Abfrage)
   und gleichmäßiger Text. Die App holt sich dafür einen Einmal-Schlüssel über die Funktion "ai" (stt_token, kind realtime).
   Klappt es nicht, schaltet sich das für die Sitzung ab (RT_OFF) und die bisherigen Wege greifen. */
// Dez. 2026 abgeschaltet: lief auf Jakobs iPhone nicht zuverlässig (Text kam nicht, Aufnahme brach ab).
// Stattdessen: aufnehmen, beim zweiten Tippen auf einmal aufschreiben lassen. Wort-für-Wort geht über das Mikrofon der iPhone-Tastatur.
let RT_OFF = true;
const RT_RATE = 16000;
function b64pcm(int16) { const u8 = new Uint8Array(int16.buffer); let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode.apply(null, u8.subarray(i, i + 0x8000)); return btoa(s); }
// Startet Mikrofon und Verbindung. onText(ganzerText) bei jedem Zwischenstand, onLevel(0..1) für die Ringe.
// Ergebnis: { stop(): Promise<Text>, cancel() }. Wirft einen Fehler, wenn keine Verbindung zustande kommt.
async function rtStart({ onText, onLevel }) {
  if (RT_OFF || typeof aiCall !== 'function' || aiState === false || !window.WebSocket) throw new Error('aus');
  // AudioContext gleich beim Tippen anlegen, sonst bleibt er auf iOS stumm
  const AC = window.AudioContext || window.webkitAudioContext; const ac = new AC(); ac.resume && ac.resume();
  let stream, ws, proc, src, closed = false, committed = '', partial = '', sent = 0, buf = [], bufLen = 0, lv = 0, pend = [];
  const finish = () => { if (closed) return; closed = true; try { proc && proc.disconnect(); src && src.disconnect(); } catch (e) { } ac.close && ac.close().catch(() => { }); releaseMic(); if (onLevel) onLevel(0); };
  try {
    const [st, tk] = await Promise.all([getMic(), aiCall('stt_token', { kind: 'realtime' })]);
    stream = st; if (!tk || !tk.token) throw new Error('kein Schlüssel');
    const q = new URLSearchParams({ model_id: 'scribe_v2_realtime', token: tk.token, audio_format: 'pcm_16000', commit_strategy: 'vad', language_code: 'de' });
    ws = new WebSocket('wss://api.elevenlabs.io/v1/speech-to-text/realtime?' + q);
    const full = () => (committed + ' ' + partial).replace(/\s+/g, ' ').trim();
    let onCommit = null;
    ws.onmessage = ev => {
      let m; try { m = JSON.parse(ev.data); } catch (e) { return; }
      const t = m.message_type || '';
      if (t === 'partial_transcript') { partial = m.text || ''; onText(full()); }
      else if (/^committed_transcript/.test(t)) { if (m.text) committed += ' ' + m.text; partial = ''; onText(full()); if (onCommit) onCommit(); }
      else if (/error/i.test(t)) console.warn('Scribe', m);
    };
    // Audio: Mikrofon → 16 kHz, 16 Bit → alle ~250 ms an die Verbindung
    src = ac.createMediaStreamSource(stream); proc = ac.createScriptProcessor(4096, 1, 1);
    const ratio = ac.sampleRate / RT_RATE;
    const send = (commit) => {
      const n = bufLen; const out = new Int16Array(n); let o = 0; for (const b of buf) { out.set(b, o); o += b.length; } buf = []; bufLen = 0;
      const msg = JSON.stringify({ message_type: 'input_audio_chunk', audio_base_64: b64pcm(out), sample_rate: RT_RATE, commit: !!commit });
      if (ws.readyState === 1) { ws.send(msg); sent++; } else pend.push(msg);
    };
    proc.onaudioprocess = ev => {
      if (closed) return;
      const x = ev.inputBuffer.getChannelData(0), n = Math.floor(x.length / ratio), y = new Int16Array(n); let sum = 0;
      for (let i = 0; i < n; i++) { const v = Math.max(-1, Math.min(1, x[Math.floor(i * ratio)])); y[i] = v < 0 ? v * 0x8000 : v * 0x7fff; sum += v * v; }
      buf.push(y); bufLen += n;
      const v = Math.min(1, Math.sqrt(sum / Math.max(1, n)) * 5); lv = v > lv ? v : lv * 0.85 + v * 0.15; if (onLevel) onLevel(lv);
      if (bufLen >= RT_RATE / 4) send(false);
    };
    src.connect(proc); proc.connect(ac.destination);
    await new Promise((res, rej) => {
      const to = setTimeout(() => rej(new Error('Zeitüberschreitung')), 5000);
      ws.onopen = () => { clearTimeout(to); for (const m of pend) ws.send(m); pend = []; res(); };
      ws.onerror = () => { clearTimeout(to); rej(new Error('Verbindung')); };
      ws.onclose = ev => { clearTimeout(to); if (ev.code !== 1000) rej(new Error('geschlossen ' + ev.code)); };
    });
    ws.onclose = () => { };
    return {
      // Beenden: Rest schicken, auf das letzte Ergebnis warten (höchstens 2 s), dann den ganzen Text liefern
      stop: () => new Promise(res => {
        if (closed) return res(full());
        try { proc.onaudioprocess = null; } catch (e) { }
        const done = () => { clearTimeout(to); finish(); try { ws.close(1000); } catch (e) { } res(full()); };
        const to = setTimeout(done, 2000);
        onCommit = () => setTimeout(done, 150);
        try { send(true); } catch (e) { done(); }
      }),
      cancel: () => { finish(); try { ws.close(1000); } catch (e) { } },
    };
  } catch (e) {
    finish(); try { ws && ws.close(); } catch (x) { }
    RT_OFF = true; console.warn('Live-Diktat nicht verfügbar', e); throw e;
  }
}

/* Diktat in Abschnitten (Dez. 2026): läuft über die normale Aufnahme, die auf dem iPhone zuverlässig ist.
   Bei jeder kurzen Sprechpause (spätestens nach gut 5 s) wird der Abschnitt abgeschnitten, sofort aufgeschrieben
   (ElevenLabs, sonst Whisper) und im Feld angezeigt, während die Aufnahme weiterläuft. So wächst der Text beim Sprechen.
   Ergebnis: { stop(): Promise<ganzer Text>, cancel() }. onText(text, wartet) bei jedem neuen Stück, onLevel(0..1) für die Anzeige. */
async function dictStart({ onText, onLevel, onHide }) {
  if (!navigator.mediaDevices || !window.MediaRecorder) throw new Error('Aufnahme wird hier nicht unterstützt');
  const stream = await getMic();
  const AC = window.AudioContext || window.webkitAudioContext; let ac = null, an = null, buf = null;
  try { ac = new AC(); ac.resume && ac.resume(); an = ac.createAnalyser(); an.fftSize = 1024; ac.createMediaStreamSource(stream).connect(an); buf = new Float32Array(an.fftSize); } catch (e) { an = null; }
  const parts = [], waits = new Set(); let seg = null, closed = false, lv = 0, noise = 0.01, quietT = 0, timer = 0;
  // Einmal-Schlüssel für die Spracherkennung immer einen im Voraus holen, dann geht jeder Abschnitt ohne Wartezeit los
  const fetchTok = () => (typeof aiCall === 'function' && aiState !== false && cloudStt !== false ? aiCall('stt_token', {}).then(t => t && t.token).catch(() => null) : Promise.resolve(null));
  let tokP = fetchTok();
  const takeTok = () => { const p = tokP; tokP = fetchTok(); return p; };
  const write = async blob => {
    const tk = await takeTok();
    if (tk) {
      try {
        const fd = new FormData(); fd.append('file', blob, 'teil.' + ((blob.type || '').includes('webm') ? 'webm' : 'm4a'));
        fd.append('model_id', 'scribe_v3'); fd.append('language_code', 'de'); fd.append('tag_audio_events', 'false');
        const r = await fetch('https://api.elevenlabs.io/v1/speech-to-text?token=' + encodeURIComponent(tk), { method: 'POST', body: fd });
        if (r.ok) { const j = await r.json(); return (j.text || '').trim(); }
        console.warn('Scribe', r.status);
      } catch (e) { console.warn('Scribe', e); }
    }
    return ((await window.transcribeVideo(blob).catch(() => '')) || '').trim();
  };
  const text = () => parts.map(p => p.t).filter(Boolean).join(' ').replace(/\s+/g, ' ').trim();
  let dead = false; const show = () => { if (!dead) onText(text(), waits.size > 0); };
  const newSeg = () => { const r = new MediaRecorder(stream), ch = []; r.ondataavailable = ev => ev.data.size && ch.push(ev.data); r.start(); return { r, ch, t0: Date.now(), speech: !an }; };
  const endSeg = s => {
    if (!s) return;
    const p = new Promise(res => {
      s.r.onstop = async () => {
        if (!s.speech || !s.ch.length) return res();
        const slot = { t: '' }; parts.push(slot); show();
        slot.t = await write(new Blob(s.ch, { type: s.ch[0].type || s.r.mimeType || 'audio/mp4' })).catch(() => '');
        res();
      };
      try { s.r.stop(); } catch (e) { res(); }
    });
    waits.add(p); p.then(() => { waits.delete(p); show(); });
  };
  const cut = last => { const old = seg; seg = last ? null : newSeg(); endSeg(old); quietT = 0; };
  seg = newSeg();
  // Lautstärke messen: Sprechen erkennen und an Pausen schneiden
  timer = setInterval(() => {
    if (closed || !seg) return;
    let rms = 0;
    if (an) { an.getFloatTimeDomainData(buf); let s = 0; for (const x of buf) s += x * x; rms = Math.sqrt(s / buf.length); }
    noise = rms < noise ? rms : noise + (rms - noise) * 0.004;
    const loud = rms > Math.max(0.02, noise * 3), quiet = rms < Math.max(0.012, noise * 2);
    const v = Math.min(1, rms * 6); lv = v > lv ? v : lv * 0.75 + v * 0.25; if (onLevel) onLevel(lv);
    if (loud) { seg.speech = true; quietT = 0; } else if (quiet) quietT += 60;
    const dur = Date.now() - seg.t0;
    if (seg.speech && ((quietT >= 500 && dur >= 1200) || (dur >= 5500 && quietT >= 120) || dur >= 12000)) cut(false);
    else if (!seg.speech && dur >= 8000) cut(false); // nur Stille: verwerfen und neu anfangen
  }, 60);
  if (onHide) micHide.add(onHide);
  const finish = () => { closed = true; if (onHide) micHide.delete(onHide); clearInterval(timer); try { ac && ac.close(); } catch (e) { } releaseMic(); if (onLevel) onLevel(0); };
  return {
    stop: async () => { if (closed) return text(); if (seg && !seg.speech && Date.now() - seg.t0 > 400) seg.speech = true; cut(true); finish(); while (waits.size) await Promise.all([...waits]); return text(); },
    cancel: () => { dead = true; if (closed) return; finish(); for (const s of [seg]) if (s) { s.speech = false; try { s.r.stop(); } catch (e) { } } seg = null; parts.length = 0; },
  };
}

/* Notizfeld mit Mikrofon in einer Leiste (Wellbeing, 25. Dez. 2026): tippen = sprechen, nochmal tippen = fertig; Text erscheint beim Sprechen. */
// keep: Wird das Fenster beim Sprechen geschlossen, das Gesagte fertig aufschreiben und speichern statt verwerfen.
function dictBar(ta, onDone, keep) {
  let c = null, base = '', busy = false;
  const grow = () => { ta.style.height = 'auto'; ta.style.height = Math.min(120, ta.scrollHeight) + 'px'; };
  ta.addEventListener('input', grow); requestAnimationFrame(grow);
  const b = h('button', { class: 'dbmic', type: 'button', 'aria-label': 'Einsprechen' }, ic('microphone'));
  const bar = h('div', { class: 'dbar' }, ta, b);
  const stop = async () => { const x = c; if (!x || busy) return; busy = true; b.classList.remove('rec'); b.classList.add('wait'); try { const t = x.stop ? await x.stop() : ''; if (t) { ta.value = [base, t].filter(Boolean).join(' '); grow(); } } finally { c = null; busy = false; b.classList.remove('wait'); b.style.removeProperty('--lv'); } onDone(); };
  // Vor dem Antippen des Mikrofons das Feld nicht verlassen lassen, sonst speichert es und zeichnet das Fenster neu
  b.addEventListener('pointerdown', e => e.preventDefault());
  b.addEventListener('click', async () => {
    if (busy) return; if (c) return stop();
    base = ta.value.trim(); c = {}; b.classList.add('rec');
    try { const x = await dictStart({ onText: t => { if (t) { ta.value = [base, t].filter(Boolean).join(' '); grow(); } }, onLevel: v => { if (busy) return; if (keep && (!bar.isConnected || !$('#ov').classList.contains('on'))) return void stop(); if (!bar.isConnected) { const y = c; c = null; if (y && y.cancel) y.cancel(); return; } b.style.setProperty('--lv', v.toFixed(3)); }, onHide: () => stop() }); if (!c || !bar.isConnected) { x.cancel(); c = null; b.classList.remove('rec'); return; } c = x; }
    catch (e) { c = null; b.classList.remove('rec'); toast('Kein Zugriff aufs Mikrofon'); }
  });
  bar.finish = () => { if (c && c.stop) stop(); else onDone(); };
  return bar;
}
