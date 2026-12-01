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
