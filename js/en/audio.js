// ERZEUGT von tools/sprache.js aus js/audio.js – nicht von Hand ändern
/* Kleine erzeugte Töne (keine Dateien nötig) und Vibration. */
(function () {
  'use strict';
  const LF = window.LF;
  let ctx = null;

  function tone(freq, at, dur, type, vol) {
    const o = ctx.createOscillator();
    const g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.value = freq;
    const t = ctx.currentTime + at;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.12, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination);
    o.start(t);
    o.stop(t + dur + 0.02);
  }

  const SOUNDS = {
    mark: () => tone(520, 0, 0.05, 'triangle', 0.05),
    clear: () => tone(330, 0, 0.06, 'triangle', 0.05),
    light: () => { tone(660, 0, 0.12, 'sine', 0.12); tone(990, 0.06, 0.18, 'sine', 0.1); },
    bad: () => { tone(190, 0, 0.16, 'sawtooth', 0.06); tone(150, 0.08, 0.18, 'sawtooth', 0.05); },
    coin: () => { tone(1320, 0, 0.07, 'square', 0.035); tone(1760, 0.05, 0.1, 'square', 0.03); },
    star: () => { tone(880, 0, 0.1, 'triangle', 0.1); tone(1320, 0.07, 0.2, 'sine', 0.09); },
    buy: () => { [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.07, 0.3, 'sine', 0.1)); },
    win: () => { [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, i * 0.09, 0.35, 'triangle', 0.11)); },
    tap: () => tone(440, 0, 0.04, 'triangle', 0.04),
    night: () => { [659, 587, 523, 440].forEach((f, i) => tone(f, i * 0.2, 0.7, 'sine', 0.045)); }, // leise, fallend (Nacht)
  };

  LF.sound = function (name) {
    if (!LF.save.sound || !SOUNDS[name]) return;
    try {
      if (!ctx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        if (!AC) return;
        ctx = new AC();
      }
      if (ctx.state === 'suspended') ctx.resume();
      SOUNDS[name]();
    } catch (e) { /* Ton ist nie kritisch */ }
  };

  LF.buzz = function (ms) {
    if (!LF.save.sound) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* nicht kritisch */ }
  };
})();
