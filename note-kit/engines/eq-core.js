// EQ Anatomy Lab — DSP core (shared by the page and Node tests)
// Three ways to realise the same EQ curve:
//   iir    : RBJ-cookbook biquads (bilinear transform, prewarped at f0) — zero latency, minimum phase, "cramps" near Nyquist
//   analog : minimum-phase FIR whose magnitude follows the analog prototype exactly (cepstral method) — no cramping
//   linear : linear-phase FIR (frequency sampling + window) — symmetric impulse, constant delay, pre-ringing
const EQCore = (() => {
  const TAU = 2 * Math.PI;
  const SLOPES = { 6: 1, 12: 2, 18: 3, 24: 4, 36: 6, 48: 8 };
  const RES = { low: 2048, mid: 8192, high: 32768 };
  const MIN_LEN = 16384;

  // ---------- FFT (radix-2, in place) ----------
  const tw = {};
  function twid(n) {
    if (tw[n]) return tw[n];
    const c = new Float64Array(n / 2), s = new Float64Array(n / 2);
    for (let i = 0; i < n / 2; i++) { c[i] = Math.cos(TAU * i / n); s[i] = -Math.sin(TAU * i / n); }
    return (tw[n] = { c, s });
  }
  function fft(re, im, inv) {
    const n = re.length;
    for (let i = 1, j = 0; i < n; i++) {
      let b = n >> 1;
      for (; j & b; b >>= 1) j ^= b;
      j ^= b;
      if (i < j) { let t = re[i]; re[i] = re[j]; re[j] = t; t = im[i]; im[i] = im[j]; im[j] = t; }
    }
    const { c, s } = twid(n), sg = inv ? -1 : 1;
    for (let len = 2; len <= n; len <<= 1) {
      const h = len >> 1, st = n / len;
      for (let i = 0; i < n; i += len) {
        for (let k = 0; k < h; k++) {
          const wr = c[k * st], wi = sg * s[k * st];
          const a = i + k, b = a + h;
          const xr = re[b] * wr - im[b] * wi, xi = re[b] * wi + im[b] * wr;
          re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
        }
      }
    }
    if (inv) for (let i = 0; i < n; i++) { re[i] /= n; im[i] /= n; }
  }

  // ---------- band helpers ----------
  // Proportional Q: narrow at large gain, wide at small gain (API / SSL-E style behaviour, simplified)
  function effQ(b, qMode) {
    if (qMode !== 'prop' || !(b.type === 'bell')) return b.q;
    return b.q * Math.max(0.3, Math.min(2.2, (0.35 + Math.abs(b.g) / 9.25)));
  }
  function butterQs(n) { // pole Qs of an order-n Butterworth (biquad sections only)
    const qs = [];
    for (let k = 1; k <= Math.floor(n / 2); k++) qs.push(1 / (2 * Math.sin((2 * k - 1) * Math.PI / (2 * n))));
    return qs;
  }
  // Sections in analog form: {kind, Q, A} evaluated at normalised s = j f/f0
  function sections(b, qMode) {
    const A = Math.pow(10, b.g / 40), Q = Math.max(0.025, effQ(b, qMode));
    switch (b.type) {
      case 'bell': return [{ k: 'bell', A, Q }];
      case 'ls': return [{ k: 'ls', A, Q }];
      case 'hs': return [{ k: 'hs', A, Q }];
      case 'notch': return [{ k: 'notch', Q }];
      case 'ap': return [{ k: 'ap', Q }];
      case 'lc': case 'hc': {
        const n = SLOPES[b.slope] || 2, qs = butterQs(n), out = [];
        const res = b.q / Math.SQRT1_2; // resonance applied to the highest-Q section
        qs.forEach((q, i) => out.push({ k: b.type === 'lc' ? 'hp2' : 'lp2', Q: i === 0 ? q * res : q }));
        if (n % 2) out.push({ k: b.type === 'lc' ? 'hp1' : 'lp1' });
        return out;
      }
    }
    return [];
  }

  // ---------- analog prototype response ----------
  function analogSec(sec, w) { // w = f/f0 ; returns [re, im]
    const s2r = -w * w; // s^2 = -w^2 (real), s = j w
    const div = (nr, ni, dr, di) => { const d = dr * dr + di * di; return [(nr * dr + ni * di) / d, (ni * dr - nr * di) / d]; };
    const { A, Q } = sec;
    switch (sec.k) {
      case 'bell': return div(s2r + 1, w * A / Q, s2r + 1, w / (A * Q));
      case 'ls': { const sa = Math.sqrt(A); const r = div(s2r + A, w * sa / Q, A * s2r + 1, w * sa / Q); return [r[0] * A, r[1] * A]; }
      case 'hs': { const sa = Math.sqrt(A); const r = div(A * s2r + 1, w * sa / Q, s2r + A, w * sa / Q); return [r[0] * A, r[1] * A]; }
      case 'notch': return div(s2r + 1, 0, s2r + 1, w / Q);
      case 'ap': return div(s2r + 1, -w / Q, s2r + 1, w / Q); // flat magnitude, 360° of phase rotation
      case 'hp2': return div(s2r, 0, s2r + 1, w / Q);
      case 'lp2': return div(1, 0, s2r + 1, w / Q);
      case 'hp1': return div(0, w, 1, w);
      case 'lp1': return div(1, 0, 1, w);
    }
    return [1, 0];
  }

  // ---------- digital biquads (bilinear, prewarped at f0) ----------
  function digitalSec(sec, f0, fs) {
    const w0 = TAU * Math.min(f0, fs * 0.4999) / fs, cw = Math.cos(w0), sw = Math.sin(w0);
    const { A, Q } = sec, al = sw / (2 * Q);
    let b0, b1, b2, a0, a1, a2;
    switch (sec.k) {
      case 'bell': b0 = 1 + al * A; b1 = -2 * cw; b2 = 1 - al * A; a0 = 1 + al / A; a1 = -2 * cw; a2 = 1 - al / A; break;
      case 'ls': { const sa = 2 * Math.sqrt(A) * al;
        b0 = A * ((A + 1) - (A - 1) * cw + sa); b1 = 2 * A * ((A - 1) - (A + 1) * cw); b2 = A * ((A + 1) - (A - 1) * cw - sa);
        a0 = (A + 1) + (A - 1) * cw + sa; a1 = -2 * ((A - 1) + (A + 1) * cw); a2 = (A + 1) + (A - 1) * cw - sa; break; }
      case 'hs': { const sa = 2 * Math.sqrt(A) * al;
        b0 = A * ((A + 1) + (A - 1) * cw + sa); b1 = -2 * A * ((A - 1) + (A + 1) * cw); b2 = A * ((A + 1) + (A - 1) * cw - sa);
        a0 = (A + 1) - (A - 1) * cw + sa; a1 = 2 * ((A - 1) - (A + 1) * cw); a2 = (A + 1) - (A - 1) * cw - sa; break; }
      case 'notch': b0 = 1; b1 = -2 * cw; b2 = 1; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      case 'ap': b0 = 1 - al; b1 = -2 * cw; b2 = 1 + al; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      case 'hp2': b0 = (1 + cw) / 2; b1 = -(1 + cw); b2 = (1 + cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      case 'lp2': b0 = (1 - cw) / 2; b1 = 1 - cw; b2 = (1 - cw) / 2; a0 = 1 + al; a1 = -2 * cw; a2 = 1 - al; break;
      case 'hp1': case 'lp1': { const K = Math.tan(w0 / 2), d = 1 + K;
        if (sec.k === 'hp1') { b0 = 1 / d; b1 = -1 / d; } else { b0 = K / d; b1 = K / d; }
        return { b0, b1, b2: 0, a1: (K - 1) / d, a2: 0 }; }
    }
    return { b0: b0 / a0, b1: b1 / a0, b2: b2 / a0, a1: a1 / a0, a2: a2 / a0 };
  }
  function biquadResp(c, f, fs) {
    const w = TAU * f / fs, c1 = Math.cos(w), s1 = Math.sin(w), c2 = Math.cos(2 * w), s2 = Math.sin(2 * w);
    const nr = c.b0 + c.b1 * c1 + c.b2 * c2, ni = -(c.b1 * s1 + c.b2 * s2);
    const dr = 1 + c.a1 * c1 + c.a2 * c2, di = -(c.a1 * s1 + c.a2 * s2);
    const d = dr * dr + di * di;
    return [(nr * dr + ni * di) / d, (ni * dr - nr * di) / d];
  }

  // ---------- whole-EQ model ----------
  function build(state, fs) {
    const active = state.bands.filter(b => b.on);
    const ana = [], dig = [];
    const ap = [];
    for (const b of active) for (const s of sections(b, state.qMode)) { const d = digitalSec(s, b.f, fs); ana.push({ s, f0: b.f }); dig.push(d); if (s.k === 'ap') ap.push(d); }
    return { ana, dig, ap, fs, state };
  }
  function cmul(a, b) { return [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]]; }
  function respAnalog(m, f) { let h = [1, 0]; for (const x of m.ana) h = cmul(h, analogSec(x.s, f / x.f0)); return h; }
  function respIIR(m, f) { let h = [1, 0]; for (const c of m.dig) h = cmul(h, biquadResp(c, f, m.fs)); return h; }

  // Curves for display at frequency array fr. Phase unwrapped, re-centred to the passband.
  function curves(m, fr, mode) {
    const n = fr.length, mag = new Float64Array(n), ph = new Float64Array(n), gd = new Float64Array(n);
    const R = mode === 'iir' ? f => respIIR(m, f) : f => respAnalog(m, f);
    let prev = 0, off = 0, best = -1e9, bestI = 0;
    for (let i = 0; i < n; i++) {
      const h = R(fr[i]); mag[i] = 20 * Math.log10(Math.hypot(h[0], h[1]) + 1e-15);
      let p = Math.atan2(h[1], h[0]);
      if (i) { while (p + off - prev > Math.PI) off -= TAU; while (p + off - prev < -Math.PI) off += TAU; }
      ph[i] = prev = p + off;
      if (mag[i] > best + 0.01) { best = mag[i]; bestI = i; }
    }
    // centre: reference = middle (in log-frequency) of the passband (within 1 dB of the maximum)
    const pass = []; for (let i = 0; i < n; i++) if (mag[i] > best - 1) pass.push(i);
    const k = Math.round(ph[pass[pass.length >> 1] || 0] / TAU);
    for (let i = 0; i < n; i++) ph[i] -= k * TAU;
    for (let i = 0; i < n; i++) {
      const a = Math.max(0, i - 1), b = Math.min(n - 1, i + 1);
      gd[i] = -(ph[b] - ph[a]) / (TAU * (fr[b] - fr[a])) * 1000; // ms
    }
    if (mode === 'linear') { ph.fill(0); gd.fill(0); }
    return { mag, ph, gd };
  }

  // ---------- impulse responses ----------
  function irIIR(m, len, secs, input) {
    const h = input ? Float64Array.from(input) : new Float64Array(len); if (!input) h[0] = 1;
    for (const c of (secs || m.dig)) {
      let x1 = 0, x2 = 0, y1 = 0, y2 = 0;
      for (let i = 0; i < len; i++) {
        const x = h[i], y = c.b0 * x + c.b1 * x1 + c.b2 * x2 - c.a1 * y1 - c.a2 * y2;
        x2 = x1; x1 = x; y2 = y1; y1 = y; h[i] = y;
      }
    }
    return h;
  }
  function magGrid(m, M) { // analog magnitude on the FFT grid 0..M/2
    const g = new Float64Array(M / 2 + 1);
    for (let k = 0; k <= M / 2; k++) { const f = Math.max(k * m.fs / M, 1e-3); const h = respAnalog(m, f); g[k] = Math.hypot(h[0], h[1]); }
    return g;
  }
  function irLinear(m, N) {
    const M = Math.max(65536, N * 2), g = magGrid(m, M);
    const re = new Float64Array(M), im = new Float64Array(M);
    for (let k = 0; k <= M / 2; k++) { re[k] = g[k]; if (k && k < M / 2) re[M - k] = g[k]; }
    fft(re, im, true);
    const h = new Float64Array(N), c = N / 2;
    for (let n = 0; n < N; n++) {
      const w = 0.42 - 0.5 * Math.cos(TAU * n / N) + 0.08 * Math.cos(2 * TAU * n / N); // Blackman, symmetric about N/2
      h[n] = re[((n - c) % M + M) % M] * w;
    }
    return h;
  }
  function irAnalogMin(m, N) {
    const M = 65536, g = magGrid(m, M);
    const re = new Float64Array(M), im = new Float64Array(M);
    for (let k = 0; k <= M / 2; k++) { const v = Math.log(Math.max(g[k], 1e-12)); re[k] = v; if (k && k < M / 2) re[M - k] = v; }
    fft(re, im, true); // real cepstrum
    for (let n = 1; n < M / 2; n++) { re[n] *= 2; re[M - n] = 0; im[n] = 0; im[M - n] = 0; }
    im[0] = 0; im[M / 2] = 0;
    fft(re, im, false);
    for (let k = 0; k < M; k++) { const e = Math.exp(re[k]); const p = im[k]; re[k] = e * Math.cos(p); im[k] = e * Math.sin(p); }
    fft(re, im, true);
    const h = new Float64Array(N), fade = N >> 2;
    for (let n = 0; n < N; n++) h[n] = re[n] * (n < N - fade ? 1 : 0.5 + 0.5 * Math.cos(Math.PI * (n - (N - fade)) / fade));
    return h;
  }
  // Full IR for a mode, aligned so the "main moment" sits at `lat` samples (same delay for every mode, like DAW PDC)
  function impulse(m, mode, res) {
    const N = RES[res] || RES.mid, lat = N / 2;
    if (mode === 'linear') return { h: irLinear(m, N), lat };
    // An all-pass has a flat magnitude, so the magnitude-only designs cannot recreate it:
    // 'analog' runs its min-phase FIR through the all-pass sections; 'linear' leaves them out (zero phase by design).
    let core = mode === 'iir' ? irIIR(m, MIN_LEN) : irAnalogMin(m, MIN_LEN);
    if (mode === 'analog' && m.ap.length) core = irIIR(m, MIN_LEN, m.ap, core);
    if (mode === 'iir') { const fade = MIN_LEN >> 2; for (let n = MIN_LEN - fade; n < MIN_LEN; n++) core[n] *= 0.5 + 0.5 * Math.cos(Math.PI * (n - (MIN_LEN - fade)) / fade); } // no truncation click
    const h = new Float64Array(lat + MIN_LEN); h.set(core, lat);
    return { h, lat };
  }
  // Actual magnitude of an IR, sampled at frequencies fr (dB)
  function irMag(h, fs, fr) {
    let M = 1; while (M < h.length * 2) M <<= 1; M = Math.max(M, 65536);
    const re = new Float64Array(M), im = new Float64Array(M); re.set(h); fft(re, im, false);
    const out = new Float64Array(fr.length);
    for (let i = 0; i < fr.length; i++) {
      const x = fr[i] * M / fs, k = Math.floor(x), t = x - k;
      const a = Math.hypot(re[k], im[k]), b = Math.hypot(re[k + 1], im[k + 1]);
      out[i] = 20 * Math.log10(a + (b - a) * t + 1e-15);
    }
    return out;
  }
  // Pre-ringing: energy before the main moment (excluding a 0.25 ms guard) and how early it starts (-60 dB)
  function preRing(h, lat, fs) {
    const guard = Math.round(fs * 0.00025);
    let tot = 0, pre = 0, rk = 0;
    for (let i = 0; i < h.length; i++) {
      const v = h[i] * h[i]; tot += v; if (i < lat - guard) pre += v;
      if (Math.abs(i - lat) > guard) rk = Math.max(rk, Math.abs(h[i]));
    }
    let first = lat;
    for (let i = 0; i < lat - guard; i++) if (Math.abs(h[i]) > rk * 0.01) { first = i; break; } // 40 dB below the strongest ringing
    return { db: pre > 0 ? 10 * Math.log10(pre / tot) : -Infinity, ms: pre > 0 ? (lat - first) / fs * 1000 : 0 };
  }
  // Loudness-matching gain: mean power over log frequency, 30 Hz – 16 kHz (pink-weighted)
  function matchGain(m, mode) {
    let s = 0, n = 0;
    for (let i = 0; i <= 120; i++) {
      const f = 30 * Math.pow(16000 / 30, i / 120), h = mode === 'iir' ? respIIR(m, f) : respAnalog(m, f);
      s += h[0] * h[0] + h[1] * h[1]; n++;
    }
    return 1 / Math.sqrt(s / n);
  }
  function convolve(x, h) { // FFT convolution, returns length x+h-1
    const L = x.length + h.length - 1; let M = 1; while (M < L) M <<= 1;
    const ar = new Float64Array(M), ai = new Float64Array(M), br = new Float64Array(M), bi = new Float64Array(M);
    ar.set(x); br.set(h); fft(ar, ai, false); fft(br, bi, false);
    for (let k = 0; k < M; k++) { const r = ar[k] * br[k] - ai[k] * bi[k], i = ar[k] * bi[k] + ai[k] * br[k]; ar[k] = r; ai[k] = i; }
    fft(ar, ai, true);
    return ar.subarray(0, L);
  }
  return { SLOPES, RES, MIN_LEN, fft, effQ, sections, digitalSec, build, curves, respAnalog, respIIR, impulse, irMag, preRing, matchGain, convolve };
})();
if(typeof self!=='undefined')self.EQCore=EQCore;
