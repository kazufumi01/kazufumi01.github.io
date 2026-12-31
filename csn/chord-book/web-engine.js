/* CSN Chord Book — Web engine v2 (multi-track). Provides window.__JUCE__.backend so the page talks to it with events.
 * Port of Source/PianoChordEngine.h (parseChord) and VocalToMidi.h, plus tracks, auto-quantize, scale snap and SMF export.
 * Vocal audio is processed only in this tab (getUserMedia → memory / IndexedDB of this browser). Nothing is uploaded. */
(function () {
  'use strict';
  const COARSE = !!(window.matchMedia && matchMedia('(pointer:coarse)').matches);
  const LOOKAHEAD = COARSE ? 0.5 : 0.15;
  const LS_KEY = 'csn-chordbook-tracks-v1', DB_NAME = 'csn-chordbook', MAX_NOTES = 4096;
  const listeners = {};
  const emitToPage = (name, data) => (listeners[name] || []).forEach(f => { try { f(data); } catch (e) { console.error(e); } });
  const toast = (msg, err) => emitToPage('toast', { msg, err: !!err });

  // ---------- chord parsing (same rules as C++ parseChord) ----------
  const NOTE = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 };
  function noteName(s) {
    if (!s) return null;
    const b = NOTE[s[0].toUpperCase()];
    if (b === undefined) return null;
    let v = b, used = 1;
    if (s[1] === '#') { v++; used = 2; } else if (s[1] === 'b') { v--; used = 2; }
    return { pc: (v + 12) % 12, used };
  }
  function parseChord(raw) {
    const out = { symbol: String(raw).trim(), rootPc: 0, bassPc: 0, intervals: [], valid: false };
    const s = out.symbol; if (!s) return out;
    const sl = s.indexOf('/');
    const main = sl >= 0 ? s.slice(0, sl) : s, bass = sl >= 0 ? s.slice(sl + 1) : '';
    const r = noteName(main); if (!r) return out;
    out.rootPc = out.bassPc = r.pc;
    if (bass) { const b = noteName(bass); if (b) out.bassPc = b.pc; }
    const q = main.slice(r.used), ql = q.toLowerCase();
    const has = t => q.includes(t), hasL = t => ql.includes(t);
    let minor = false, dim = false, aug = false;
    const sus4 = hasL('sus4') || (hasL('sus') && !hasL('sus2')), sus2 = hasL('sus2');
    if (hasL('dim')) dim = true;
    else if (hasL('aug') || has('+')) aug = true;
    else if (q.length && q[0] === 'm' && !q.startsWith('maj')) minor = true;
    else if (q.startsWith('min')) minor = true;
    const flat5 = has('b5') || has('-5') || hasL('m7b5'), sharp5 = has('#5') || aug;
    const iv = [0];
    iv.push(sus4 ? 5 : sus2 ? 2 : (minor || dim) ? 3 : 4);
    iv.push((dim || flat5) ? 6 : sharp5 ? 8 : 7);
    if (has('maj7') || has('maj9') || has('maj13') || has('M7') || has('M9')) iv.push(11);
    else if (dim && (has('7') || has('o7'))) iv.push(9);
    else if (has('6') && !has('7') && !has('9') && !has('13')) iv.push(9);
    else if (has('7') || has('9') || has('11') || has('13')) iv.push(10);
    if (has('add9') || has('9') || has('maj9') || has('11') || has('13')) iv.push(14);
    if (has('b9')) iv.push(13);
    if (has('#9')) iv.push(15);
    if (has('#11')) iv.push(18); else if (has('11')) iv.push(17);
    if (has('13')) iv.push(21);
    out.intervals = [...new Set(iv)].sort((a, b) => a - b);
    out.valid = true;
    return out;
  }
  const chordMidis = ch => ch.intervals.map(i => { let m = 60 + ch.rootPc + i; while (m > 76) m -= 12; while (m < 52) m += 12; return m; });
  const bassMidi = ch => (ch.bassPc <= 4 ? 48 : 36) + ch.bassPc;

  // ---------- state ----------
  const S = { title: 'CSN Chord Book', key: 'F', mode: 'major', bpm: 100, bpc: 2, loop: true, chords: [],
              bars: 'auto', grid: 0.25, autoQuant: true, scaleMode: 'key',
              tracks: [], selId: null, nextId: 1,
              playing: false, midiRec: false, vocalRec: false, recId: null,
              t0: 0, schedBeat: 0, audioCycle: -1, inputLevel: 0, vocalSrcs: [], held: new Map(), voices: new Map(), rec: null };
  let ac = null, master = null, limiter = null, ceil = null, snd = null, timer = null, headTimer = null;

  function ctx() {
    if (ac) { if (ac.state === 'suspended') ac.resume(); return ac; }
    ac = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: COARSE ? 'playback' : 'interactive' });
    limiter = ac.createDynamicsCompressor();
    limiter.threshold.value = -8; limiter.knee.value = 0; limiter.ratio.value = 20; limiter.attack.value = 0.002; limiter.release.value = 0.12;
    master = ac.createGain(); master.gain.value = 1.3;
    // Safety ceiling: tanh never exceeds C, so peaks stay at or below -6.02 dBFS (C = 0.5). WaveShaper maps input -1..1 across the curve.
    ceil = ac.createWaveShaper(); const C = 0.5, N = 2049, curve = new Float32Array(N);
    for (let i = 0; i < N; i++) { const x = (i / (N - 1)) * 2 - 1; curve[i] = C * Math.tanh(x / C); }
    ceil.curve = curve; ceil.oversample = '4x';
    master.connect(limiter); limiter.connect(ceil); ceil.connect(ac.destination);
    snd = window.CSNSound ? CSNSound.create(ac, master, { base: window.CSN_SND_BASE || 'snd/' }) : null;
    if (snd && window.CSN_SND_BASE) snd.use(['piano']);
    return ac;
  }
  function pianoNote(t, dur, m, vel) {
    if (snd) { snd.note(t, dur, m, vel, 'piano'); return; }
    const o = ac.createOscillator(), g = ac.createGain();
    o.type = 'triangle'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.2 * vel, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 0.12);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.15);
  }
  const LEAD_GAIN = 0.09 * 0.55;                     // melody sits ~3 dB under the chords (site rule)
  function leadNote(t, dur, m, vel) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    f.type = 'lowpass'; f.frequency.value = 1400;
    const a = LEAD_GAIN * vel;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(a, t + 0.004);
    g.gain.setValueAtTime(a, t + dur); g.gain.linearRampToValueAtTime(0, t + dur + 0.025);
    o.connect(f); f.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function leadOn(m, vel) {
    ctx(); leadOff(m);
    const t = ac.currentTime, o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'square'; o.frequency.value = 440 * Math.pow(2, (m - 69) / 12);
    f.type = 'lowpass'; f.frequency.value = 1400;
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(LEAD_GAIN * vel, t + 0.004);
    o.connect(f); f.connect(g); g.connect(master); o.start(t);
    S.voices.set(m, { o, g });
  }
  function leadOff(m) {
    const v = S.voices.get(m); if (!v) return; S.voices.delete(m);
    const t = ac.currentTime; v.g.gain.cancelScheduledValues(t); v.g.gain.setValueAtTime(v.g.gain.value, t); v.g.gain.linearRampToValueAtTime(0, t + 0.05);
    try { v.o.stop(t + 0.07); } catch (e) {}
  }
  function playChord(t, ch, dur) {
    if (!ch.valid) return;
    const n = ch.intervals.length + 1, g = 0.48 / Math.sqrt(Math.max(1, n));
    pianoNote(t, dur, bassMidi(ch), Math.min(1, g * 1.05 * 2.2));
    chordMidis(ch).forEach(m => pianoNote(t, dur, m, Math.min(1, g * 0.9 * 2.2)));
  }

  // ---------- tracks ----------
  const selTrack = () => S.tracks.find(t => t.id === S.selId) || null;
  function newTrack(kind) {
    const n = S.tracks.filter(t => t.kind === kind).length + 1;
    const t = { id: S.nextId++, name: (kind === 'midi' ? 'MIDI ' : 'Vocal ') + n, kind, mute: false, notes: [],
                useAudio: kind === 'vox', useMidi: kind === 'midi', audio: null };
    S.tracks.push(t); S.selId = t.id; return t;
  }
  function summary() {
    return { total: total(), sel: S.selId, tracks: S.tracks.map(t => ({ id: t.id, name: t.name, kind: t.kind, mute: t.mute, useAudio: t.useAudio, useMidi: t.useMidi,
      audioSec: t.audio ? t.audio.len / t.audio.sr : 0, notes: t.notes.map(n => ({ m: n.m, t: n.t, d: n.d, v: n.v })) })) };
  }
  let saveT = null;
  function emitTracks(persist) { emitToPage('tracks', summary()); if (persist !== false) { clearTimeout(saveT); saveT = setTimeout(save, 400); } }
  function peaksOf(t, n) {
    const out = new Array(n).fill(0); if (!t || !t.audio) return out; const a = t.audio, st = Math.max(1, Math.floor(a.len / n));
    for (let b = 0; b < n; b++) { let pk = 0; const s0 = b * st, s1 = Math.min(a.len, s0 + st); for (let i = s0; i < s1; i++) pk = Math.max(pk, Math.abs(a.pcm[i])); out[b] = Math.min(1, pk * 2.2); }
    return out;
  }

  // ---------- persistence: notes in localStorage, vocal audio in IndexedDB ----------
  function idb() {
    return new Promise((res, rej) => { try { const r = indexedDB.open(DB_NAME, 1); r.onupgradeneeded = () => r.result.createObjectStore('audio'); r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error); } catch (e) { rej(e); } });
  }
  function idbPut(key, val) { return idb().then(d => new Promise((res, rej) => { const tx = d.transaction('audio', 'readwrite'); tx.objectStore('audio').put(val, key); tx.oncomplete = res; tx.onerror = () => rej(tx.error); })).catch(() => {}); }
  function idbGet(key) { return idb().then(d => new Promise((res, rej) => { const q2 = d.transaction('audio').objectStore('audio').get(key); q2.onsuccess = () => res(q2.result); q2.onerror = () => rej(q2.error); })).catch(() => null); }
  function idbDel(key) { return idb().then(d => new Promise(res => { const tx = d.transaction('audio', 'readwrite'); tx.objectStore('audio').delete(key); tx.oncomplete = res; })).catch(() => {}); }
  function save() {
    try { localStorage.setItem(LS_KEY, JSON.stringify({ nextId: S.nextId, selId: S.selId, tracks: S.tracks.map(t => ({ id: t.id, name: t.name, kind: t.kind, mute: t.mute, useAudio: t.useAudio, useMidi: t.useMidi, sr: t.audio ? t.audio.sr : 0, notes: t.notes })) })); } catch (e) {}
  }
  async function load() {
    try {
      const j = JSON.parse(localStorage.getItem(LS_KEY) || 'null'); if (!j || !Array.isArray(j.tracks)) return;
      S.nextId = j.nextId || 1; S.selId = j.selId;
      for (const t of j.tracks) {
        const tr = { id: t.id, name: t.name, kind: t.kind, mute: !!t.mute, useAudio: !!t.useAudio, useMidi: !!t.useMidi, notes: (t.notes || []).slice(0, MAX_NOTES), audio: null };
        if (tr.kind === 'vox' && t.sr) { const pcm16 = await idbGet('t' + tr.id); if (pcm16) { const f = new Float32Array(pcm16.length); for (let i = 0; i < f.length; i++) f[i] = pcm16[i] / 32767; tr.audio = { pcm: f, sr: t.sr, len: f.length }; } }
        S.tracks.push(tr);
      }
    } catch (e) { console.warn('load failed', e); }
  }
  const saveAudio = t => { if (!t.audio) return; const a = t.audio, p = new Int16Array(a.len); for (let i = 0; i < a.len; i++) p[i] = Math.max(-32767, Math.min(32767, Math.round(a.pcm[i] * 32767))); idbPut('t' + t.id, p); };

  // ---------- timeline ----------
  const total = () => S.bars === 'auto' ? Math.max(2, S.chords.length * S.bpc) : Math.max(2, S.bars * 4);
  const beatNow = () => (ac.currentTime - S.t0) * S.bpm / 60;
  const loopBeat = () => { if (!ac || !S.playing) return 0; const b = beatNow(), T = total(); return S.loop ? ((b % T) + T) % T : Math.max(0, Math.min(b, T)); };
  function cycleEvents(T) {
    const ev = [], n = S.chords.length;
    if (n) for (let b = 0, i = 0; b < T - 1e-6; b += S.bpc, i++) ev.push({ b, chord: S.chords[i % n], dur: Math.min(S.bpc, T - b) });
    S.tracks.forEach(tr => { if (tr.mute || !(tr.kind === 'midi' || tr.useMidi)) return; tr.notes.forEach(nt => { if (nt.t < T) ev.push({ b: nt.t, note: nt }); }); });
    return ev;
  }
  function scheduleAudio(when) {
    S.tracks.forEach(tr => {
      if (tr.mute || !tr.useAudio || !tr.audio || tr.audio.len < 800) return;
      const buf = ac.createBuffer(1, tr.audio.len, tr.audio.sr); buf.copyToChannel(tr.audio.pcm.subarray(0, tr.audio.len), 0);
      const src = ac.createBufferSource(), g = ac.createGain(); src.buffer = buf; g.gain.value = 0.6; src.connect(g); g.connect(master);
      src.start(Math.max(when, ac.currentTime)); S.vocalSrcs.push(src); src.onended = () => { S.vocalSrcs = S.vocalSrcs.filter(x => x !== src); };
    });
  }
  function scheduleAhead() {
    if (!S.playing) return;
    const T = total(), spb = 60 / S.bpm, limit = beatNow() + LOOKAHEAD * S.bpm / 60;
    let guard = 0;
    while (S.schedBeat < limit && guard++ < 8) {
      const cyc = Math.floor(S.schedBeat / T + 1e-9), base = cyc * T;
      if (!S.loop && cyc >= 1) return;
      if (S.audioCycle < cyc && !S.vocalRec) { scheduleAudio(S.t0 + base * spb); S.audioCycle = cyc; }
      const end = Math.min(limit, base + T);
      cycleEvents(T).forEach(e => {
        const ab = base + e.b;
        if (ab >= S.schedBeat - 1e-9 && ab < end - 1e-9) {
          const t = Math.max(S.t0 + ab * spb, ac.currentTime);
          if (e.chord) playChord(t, e.chord, e.dur * spb + 0.09);
          else leadNote(t, Math.max(0.1, e.note.d * spb * 0.94), e.note.m, e.note.v == null ? 0.8 : e.note.v);
        }
      });
      S.schedBeat = end;
    }
  }
  function stopVocalSrcs() { S.vocalSrcs.forEach(s => { try { s.stop(); } catch (e) {} }); S.vocalSrcs = []; }
  function play() {
    ctx(); if (S.playing) return;
    S.playing = true; S.t0 = ac.currentTime + 0.06; S.schedBeat = 0; S.audioCycle = -1;
    clearInterval(timer); timer = setInterval(scheduleAhead, 25); scheduleAhead();
    clearInterval(headTimer); headTimer = setInterval(emitHead, 42);
  }
  function stop() {
    if (S.midiRec) stopMidiRec(true);
    if (S.vocalRec) stopVocalRec(true);
    if (!ac) { S.playing = false; return; }
    S.playing = false; clearInterval(timer);
    // 30 ms fade-out (site rule), then silence everything
    const t = ac.currentTime; master.gain.cancelScheduledValues(t); master.gain.setValueAtTime(master.gain.value, t); master.gain.linearRampToValueAtTime(0, t + 0.03);
    stopVocalSrcs(); S.voices.forEach((_, m) => leadOff(m));
    setTimeout(() => { if (snd) snd.stopAll(); master.gain.setValueAtTime(1.3, ac.currentTime); }, 60);
    emitHead();
  }
  function emitHead() {
    if (S.playing && ac) {
      const T = total();
      if (S.vocalRec && beatNow() >= T) { stop(); return; }             // a vocal take is exactly one pass of the loop
      if (!S.loop && beatNow() >= T) { stop(); return; }
    }
    emitToPage('playhead', { playing: S.playing, loop: S.loop, vocalRec: S.vocalRec, midiRec: S.midiRec, beatsPerChord: S.bpc,
      beat: loopBeat(), totalBeats: total(), bpm: S.bpm, inputLevel: S.inputLevel, recId: S.recId });
    if (S.vocalRec && S.rec) emitToPage('vocalPeaks', { id: S.recId, peaks: livePeaks(128), sec: S.rec.len / S.rec.sr });
  }
  function livePeaks(n) {
    const r = S.rec, out = new Array(n).fill(0); if (!r || r.len < 1) return out;
    const per = Math.max(1, Math.floor(r.sr * (total() * 60 / S.bpm) / n));
    for (let i = 0; i < r.len; i++) { const b = Math.min(n - 1, Math.floor(i / per)); out[b] = Math.max(out[b], Math.min(1, Math.abs(r.buf[i]) * 2.2)); }
    return out;
  }

  // ---------- MIDI recording (held notes → real durations, optional auto-quantize) ----------
  const qz = (x, g) => Math.round(x / g) * g;
  function recNoteOn(m, vel) {
    if (!S.midiRec || !S.playing) return;
    S.held.set(m, { b: beatNow(), vel });
  }
  function recNoteOff(m) {
    const h = S.held.get(m); if (!h) return; S.held.delete(m);
    const tr = S.tracks.find(t => t.id === S.recId); if (!tr || tr.notes.length >= MAX_NOTES) return;
    const T = total(), g = S.grid;
    let start = ((h.b % T) + T) % T, dur = Math.max(0.03, beatNow() - h.b);
    if (S.autoQuant) { start = qz(start, g); if (start >= T - 1e-6) start = 0; dur = Math.max(g, qz(dur, g)); }
    else start = Math.round(start * 1000) / 1000;
    dur = Math.min(dur, T - start);
    tr.notes.push({ m, t: start, d: Math.round(dur * 1000) / 1000, v: h.vel });
    tr.notes.sort((a, b) => a.t - b.t); emitTracks();
  }
  function startMidiRec() {
    ctx(); if (S.vocalRec) stopVocalRec(true);
    const tr = newTrack('midi'); S.recId = tr.id; S.midiRec = true; S.held.clear();
    if (S.playing) { S.playing = false; clearInterval(timer); stopVocalSrcs(); }
    play(); emitTracks(); toast(tr.name + ' — REC');
  }
  function stopMidiRec(fromStop) {
    if (!S.midiRec) return;
    [...S.held.keys()].forEach(recNoteOff); S.held.clear();
    S.midiRec = false; const tr = S.tracks.find(t => t.id === S.recId); S.recId = null;
    if (tr && !tr.notes.length) { S.tracks = S.tracks.filter(t => t !== tr); S.selId = S.tracks.length ? S.tracks[S.tracks.length - 1].id : null; }
    emitTracks();
    if (!fromStop) stop();          // finishing a recording also stops playback
  }

  // ---------- vocal recording (local only) ----------
  let micStream = null, micNode = null, procNode = null;
  async function startVocalRec() {
    ctx(); if (S.midiRec) stopMidiRec(true);
    try { micStream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); }
    catch (e) { toast('Microphone is not available. / マイクを使えませんでした（許可を確認してください）', true); S.vocalRec = false; emitHead(); return; }
    const tr = newTrack('vox'); S.recId = tr.id;
    const sec = total() * 60 / S.bpm + 1;
    S.rec = { buf: new Float32Array(Math.ceil(ac.sampleRate * sec)), len: 0, sr: ac.sampleRate };
    micNode = ac.createMediaStreamSource(micStream);
    procNode = ac.createScriptProcessor(2048, 1, 1);
    procNode.onaudioprocess = e => {
      const x = e.inputBuffer.getChannelData(0), r = S.rec; let ss = 0;
      for (let i = 0; i < x.length; i++) ss += x[i] * x[i];
      S.inputLevel = Math.sqrt(ss / x.length);
      if (!r || !S.vocalRec || !S.playing) return;
      if (ac.currentTime + 0.002 < S.t0 - 0.02) return;                 // wait for the loop start
      for (let i = 0; i < x.length && r.len < r.buf.length; i++) r.buf[r.len++] = x[i];
    };
    const mute = ac.createGain(); mute.gain.value = 0;                    // never monitor the mic (feedback)
    micNode.connect(procNode); procNode.connect(mute); mute.connect(ac.destination);
    S.vocalRec = true;
    if (S.playing) { S.playing = false; clearInterval(timer); stopVocalSrcs(); }
    play(); emitTracks(); toast(tr.name + ' — REC');
  }
  function stopVocalRec(fromStop) {
    if (!S.vocalRec) return;
    S.vocalRec = false;
    try { procNode && procNode.disconnect(); micNode && micNode.disconnect(); micStream && micStream.getTracks().forEach(t => t.stop()); } catch (e) {}
    procNode = micNode = micStream = null; S.inputLevel = 0;
    const tr = S.tracks.find(t => t.id === S.recId), r = S.rec; S.rec = null; S.recId = null;
    if (tr && r && r.len > r.sr * 0.15) { tr.audio = { pcm: r.buf.slice(0, r.len), sr: r.sr, len: r.len }; saveAudio(tr); }
    else if (tr) { S.tracks = S.tracks.filter(t => t !== tr); S.selId = S.tracks.length ? S.tracks[S.tracks.length - 1].id : null; }
    emitTracks();
    if (!fromStop) stop();
  }

  // ---------- vocal → MIDI (port of VocalToMidi.h; shortest-peak lag; selectable scale snap) ----------
  const SCALES = { minor: [0, 2, 3, 5, 7, 8, 10], dorian: [0, 2, 3, 5, 7, 9, 10], lydian: [0, 2, 4, 6, 7, 9, 11], mixolydian: [0, 2, 4, 5, 7, 9, 10], phrygian: [0, 1, 3, 5, 7, 8, 10] };
  function scalePcs(key, mode, scaleMode) {
    if (scaleMode === 'off') return null;
    const r = noteName(key); const root = r ? r.pc : 0;
    let ivs = SCALES[mode] || [0, 2, 4, 5, 7, 9, 11];
    if (scaleMode === 'penta') ivs = ['minor', 'dorian', 'phrygian'].includes(mode) ? [0, 3, 5, 7, 10] : [0, 2, 4, 7, 9];
    return ivs.map(x => (x + root) % 12);
  }
  function snapMidi(f, pcs) {
    const base = Math.max(36, Math.min(96, Math.round(f))); if (!pcs) return base;
    let best = base, bd = 99;
    for (let d = -2; d <= 2; d++) { const c = base + d; if (pcs.includes(((c % 12) + 12) % 12) && Math.abs(d) < bd) { bd = Math.abs(d); best = c; } }
    return best;
  }
  function transcribe(mono, sr, bpm, key, mode, opt) {
    opt = opt || {}; const out = []; if (mono.length < sr * 0.15 || sr < 8000) return out;
    const pcs = scalePcs(key, mode, opt.scaleMode || 'key'), qb = Math.max(0.0625, opt.grid || 0.25), minNote = Math.max(0.125, qb);
    const frame = Math.max(256, Math.floor(sr * 0.04)), hop = Math.max(128, Math.floor(sr * 0.02));
    const minLag = Math.max(16, Math.floor(sr / 660)), maxLag = Math.min(frame >> 1, Math.floor(sr / 82)), fp = [];
    for (let pos = 0; pos + frame <= mono.length; pos += hop) {
      let e = 0; for (let i = 0; i < frame; i++) e += mono[pos + i] * mono[pos + i];
      if (Math.sqrt(e / frame) < 0.018) { fp.push(-1); continue; }
      const ev = frame - maxLag, cr = new Float32Array(maxLag + 2); let bc = 0;
      for (let lag = minLag; lag <= maxLag; lag++) {
        let nu = 0, da = 0, db = 0;
        for (let i = 0; i < ev; i += 2) { const a = mono[pos + i], b = mono[pos + i + lag]; nu += a * b; da += a * a; db += b * b; }
        const c = nu / (Math.sqrt(da * db) + 1e-7); cr[lag] = c; if (c > bc) bc = c;
      }
      if (bc < 0.62) { fp.push(-1); continue; }
      let bl = 0;       // shortest lag that is a local peak within 10% of the best: avoids octave-down errors
      for (let lag = minLag + 1; lag < maxLag; lag++) if (cr[lag] >= 0.9 * bc && cr[lag] >= cr[lag - 1] && cr[lag] >= cr[lag + 1]) { bl = lag; break; }
      if (bl <= 0) { fp.push(-1); continue; }
      const y0 = cr[bl - 1], y1 = cr[bl], y2 = cr[bl + 1], den = y0 - 2 * y1 + y2, fl = bl + (den !== 0 ? 0.5 * (y0 - y2) / den : 0);
      fp.push(snapMidi(69 + 12 * Math.log2((sr / fl) / 440), pcs));
    }
    const sm = fp.map((_, i) => { const w = []; for (let d = -2; d <= 2; d++) { const v = fp[i + d]; if (v > 0) w.push(v); } if (w.length >= 3) { w.sort((a, b) => a - b); return w[w.length >> 1]; } return -1; });
    const spf = hop / sr, bps = Math.max(50, bpm) / 60; let i = 0;
    while (i < sm.length) {
      const p = sm[i]; if (p <= 0) { i++; continue; }
      let j = i + 1; while (j < sm.length && sm[j] === p) j++;
      const sb = i * spf * bps, db = (j - i) * spf * bps;
      if (db >= minNote) {
        const qs = Math.round(sb / qb) * qb, qd = Math.max(minNote, Math.round(db / qb) * qb), last = out[out.length - 1];
        if (last && last.m === p && qs <= last.t + last.d + 0.125) last.d = Math.max(last.d, qs + qd - last.t);
        else out.push({ m: p, t: qs, d: qd, v: 0.82 });
      }
      i = j;
    }
    return out;
  }

  // ---------- MIDI export (Standard MIDI File: tempo/title + Piano Chords + one track per recorded track, 480 tpq) ----------
  function exportMidi() {
    const tpq = 480, T = total(), vlq = v => { const b = [v & 127]; while ((v >>= 7)) b.unshift((v & 127) | 128); return b; };
    const track = evs => { evs.sort((a, b) => a.t - b.t || a.o - b.o); let last = 0, d = [];
      evs.forEach(e => { const t = Math.round(e.t); d.push(...vlq(t - last), ...e.d); last = t; }); d.push(0, 255, 47, 0); return d; };
    const text = (t, s) => { const u = [...unescape(encodeURIComponent(s))].map(c => c.charCodeAt(0)); return { t, o: -1, d: [255, 3, ...vlq(u.length), ...u] }; };
    const on = (t, ch, n, v) => ({ t, o: 1, d: [0x90 | ch, n, v] }), off = (t, ch, n) => ({ t, o: 0, d: [0x80 | ch, n, 0] });
    const us = Math.round(60000000 / S.bpm);
    const trs = [[text(0, S.title), { t: 0, o: -2, d: [255, 81, 3, (us >> 16) & 255, (us >> 8) & 255, us & 255] }]];
    const t1 = [text(0, 'Piano Chords')];
    cycleEvents(T).filter(e => e.chord).forEach(e => {
      const ch = e.chord, a = e.b * tpq, b = (e.b + e.dur - 0.04) * tpq, bm = bassMidi(ch);
      t1.push(on(a, 0, bm, 84), off(b, 0, bm)); chordMidis(ch).forEach(m => { t1.push(on(a, 0, m, 80), off(b, 0, m)); });
    });
    trs.push(t1);
    let chn = 1;
    S.tracks.forEach(tr => {
      if (!tr.notes.length) return; const ch = chn === 9 ? (chn += 2, 10) : chn++; const ev = [text(0, tr.name)];
      tr.notes.forEach(n => { ev.push(on(n.t * tpq, ch & 15, n.m, Math.max(1, Math.min(127, Math.round((n.v == null ? 0.8 : n.v) * 127)))), off((n.t + n.d * 0.94) * tpq, ch & 15, n.m)); });
      trs.push(ev);
    });
    const chunk = (id, data) => [...id].map(c => c.charCodeAt(0)).concat([(data.length >>> 24) & 255, (data.length >> 16) & 255, (data.length >> 8) & 255, data.length & 255], data);
    const bytes = [].concat(chunk('MThd', [0, 1, trs.length >> 8, trs.length & 255, tpq >> 8, tpq & 255]), ...trs.map(t => chunk('MTrk', track(t))));
    const name = (S.title.replace(/[^\w\-]+/g, '_') || 'CSN_Chord_Book') + '.mid';
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([new Uint8Array(bytes)], { type: 'audio/midi' })); a.download = name;
    document.body.appendChild(a); a.click(); setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 1000);
    toast('MIDI: ' + name + ' (' + (trs.length - 1) + ' tracks)');
  }

  // ---------- bridge handlers ----------
  const onEvent = {
    async ready() { if (!S._loaded) { S._loaded = true; await load(); } emitTracks(false); emitHead(); },
    updateState(s) {
      if (!s) return;
      S.title = s.title || S.title; S.key = s.key || S.key; S.mode = s.mode || S.mode; S.loop = s.loop !== false;
      S.bpc = (+s.beatsPerChord === 4) ? 4 : 2;
      const nb = Math.max(55, Math.min(180, +s.bpm || S.bpm));
      if (ac && S.playing && nb !== S.bpm) { const b = beatNow(); S.bpm = nb; S.t0 = ac.currentTime - b * 60 / nb; S.schedBeat = Math.max(S.schedBeat, b); }
      else S.bpm = nb;
      if (Array.isArray(s.chords)) S.chords = s.chords.map(parseChord).filter(c => c.valid);
      emitTracks(false); emitHead();
    },
    settings(s) {
      if (!s) return;
      const was = total();
      if ('bars' in s) S.bars = s.bars === 'auto' ? 'auto' : (+s.bars || 'auto');
      if ('grid' in s) S.grid = +s.grid || 0.25;
      if ('autoQuant' in s) S.autoQuant = !!s.autoQuant;
      if ('scaleMode' in s) S.scaleMode = s.scaleMode || 'key';
      if (total() !== was && S.playing && !S.midiRec && !S.vocalRec) stop();
      emitTracks(false); emitHead();
    },
    transport(t) {
      if (!t) return;
      if ('beatsPerChord' in t) S.bpc = (+t.beatsPerChord === 4) ? 4 : 2;
      if ('loop' in t) S.loop = !!t.loop;
      if ('play' in t) t.play ? play() : stop();
      if ('vocalRec' in t) t.vocalRec ? startVocalRec() : stopVocalRec(false);
      if ('midiRec' in t) t.midiRec ? startMidiRec() : stopMidiRec(false);
      emitTracks(false); emitHead();
    },
    previewChord(p) { ctx(); const c = parseChord(p.symbol || ''); playChord(ac.currentTime + 0.01, c, Math.max(0.2, +p.dur || 1)); },
    noteOn(p) { leadOn(p.note, p.vel == null ? 0.8 : p.vel); recNoteOn(p.note, p.vel == null ? 0.8 : p.vel); },
    noteOff(p) { if (!ac) return; leadOff(p.note); recNoteOff(p.note); },
    audition(p) { ctx(); leadNote(ac.currentTime + 0.005, Math.max(0.1, +p.dur || 0.3), p.note, p.vel == null ? 0.8 : p.vel); },
    selectTrack(p) { if (S.tracks.some(t => t.id === p.id)) { S.selId = p.id; emitTracks(); } },
    deleteTrack(p) { if (S.recId === p.id) return; S.tracks = S.tracks.filter(t => t.id !== p.id); idbDel('t' + p.id); if (S.selId === p.id) S.selId = S.tracks.length ? S.tracks[S.tracks.length - 1].id : null; emitTracks(); },
    muteTrack(p) { const t = S.tracks.find(x => x.id === p.id); if (t) { t.mute = !!p.mute; emitTracks(); } },
    renameTrack(p) { const t = S.tracks.find(x => x.id === p.id); if (t && p.name) { t.name = String(p.name).slice(0, 40); emitTracks(); } },
    trackOpts(p) { const t = S.tracks.find(x => x.id === p.id); if (!t) return; if ('useAudio' in p) t.useAudio = !!p.useAudio; if ('useMidi' in p) t.useMidi = !!p.useMidi; emitTracks(); },
    setNotes(p) {
      const t = S.tracks.find(x => x.id === p.id); if (!t) return;
      t.notes = (p.notes || []).slice(0, MAX_NOTES).map(n => ({ m: n.m, t: n.t, d: n.d, v: n.v == null ? 0.8 : n.v }));
      clearTimeout(saveT); saveT = setTimeout(save, 400);
    },
    clearAll() { S.tracks.forEach(t => idbDel('t' + t.id)); S.tracks = []; S.selId = null; emitTracks(); },
    convertVocal(p) {
      const t = S.tracks.find(x => x.id === (p && p.id)) || selTrack();
      if (!t || t.kind !== 'vox' || !t.audio) { toast('Select a vocal track with a take. / 声のトラックを選んでください', true); return; }
      const notes = transcribe(t.audio.pcm.subarray(0, t.audio.len), t.audio.sr, S.bpm, S.key, S.mode, { scaleMode: S.scaleMode, grid: S.autoQuant ? S.grid : 0.0625 });
      t.notes = notes.slice(0, MAX_NOTES); t.useMidi = true; t.useAudio = false;
      emitTracks(); emitToPage('vocalConverted', { ok: true, count: t.notes.length, id: t.id });
    },
    peaks(p) { const t = S.tracks.find(x => x.id === p.id); emitToPage('vocalPeaks', { id: p.id, peaks: peaksOf(t, 128), sec: t && t.audio ? t.audio.len / t.audio.sr : 0 }); },
    exportMidi() { exportMidi(); }
  };
  window.__JUCE__ = { backend: {
    emitEvent(name, data) { const f = onEvent[name]; if (f) setTimeout(() => f(data), 0); },
    addEventListener(name, fn) { (listeners[name] = listeners[name] || []).push(fn); }
  } };
  window.__CSN_WEB__ = true;
  window.CSN_parseChord = parseChord;
  window.__CSN_TEST__ = { parseChord, transcribe, S, total, tap() { ctx(); const a = ac.createAnalyser(); a.fftSize = 2048; ceil.connect(a); return a; } };
})();
