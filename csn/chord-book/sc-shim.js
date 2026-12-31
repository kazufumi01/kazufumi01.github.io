/* Minimal SC namespace that sc-roll.js (shared CSN note editor, songcraft/sc-roll.js) expects. */
(function () {
  const J = window.__JUCE__ && window.__JUCE__.backend;
  const SHARP = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'], FLAT = ['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'];
  window.SC = {
    T: {
      noteName: (m, flats) => (flats ? FLAT : SHARP)[((m % 12) + 12) % 12] + (Math.floor(m / 12) - 1),   // 60 = C4
      isBlack: m => [1, 3, 6, 8, 10].includes(((m % 12) + 12) % 12)
    },
    A: { note: (m) => { if (J) J.emitEvent('audition', { note: m, dur: 0.3 }); } }
  };
})();
