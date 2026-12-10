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

  function ensureCtx() {
    if (!ctx) {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === 'suspended') ctx.resume();
    return ctx;
  }

  // ---------- Musik (10.12.2026, Suno, Premier-Plan) ----------
  // Drei Endlosschleifen in ton/ (gebaut aus musik/roh/ mit ffmpeg, Ende weich in den Anfang geblendet).
  // Tag = Lager am Morgen, Abend = Abend und Nacht, Rätsel = während der Schicht. Eigener Schalter „Musik“.
  // Zwei Audio-Elemente, beide beim ersten Tippen freigeschaltet (iOS spielt sonst später nichts ab),
  // Lautstärke über Web Audio (iOS erlaubt kein audio.volume). Die Datei kommt als Blob, damit der
  // Offline-Speicher keine Teil-Anfragen (Range) beantworten muss.
  const TRACKS = { tag: 'ton/tag.m4a', abend: 'ton/abend.m4a', raetsel: 'ton/raetsel.m4a' };
  const VOL = 0.3;
  const FADE = 1.6;
  const urls = {};
  const players = [];
  let want = null, cur = null, unlocked = false, flip = 0;

  function silentUrl() {
    const n = 400, b = new ArrayBuffer(44 + n * 2), v = new DataView(b);
    const w = (o, s) => { for (let i = 0; i < s.length; i++) v.setUint8(o + i, s.charCodeAt(i)); };
    w(0, 'RIFF'); v.setUint32(4, 36 + n * 2, true); w(8, 'WAVE'); w(12, 'fmt ');
    v.setUint32(16, 16, true); v.setUint16(20, 1, true); v.setUint16(22, 1, true);
    v.setUint32(24, 8000, true); v.setUint32(28, 16000, true); v.setUint16(32, 2, true); v.setUint16(34, 16, true);
    w(36, 'data'); v.setUint32(40, n * 2, true);
    return URL.createObjectURL(new Blob([b], { type: 'audio/wav' }));
  }

  function trackUrl(name) {
    if (!urls[name]) {
      urls[name] = fetch(TRACKS[name])
        .then((r) => { if (!r.ok) throw new Error('Musik fehlt'); return r.blob(); })
        .then((b) => URL.createObjectURL(b));
      urls[name].catch(() => { delete urls[name]; });
    }
    return urls[name];
  }

  function unlock() {
    if (unlocked) return;
    unlocked = true;
    const c = ensureCtx();
    const silent = silentUrl();
    for (let i = 0; i < 2; i++) {
      const el = new Audio();
      el.loop = true;
      el.preload = 'auto';
      el.setAttribute('playsinline', '');
      const p = { el, g: null };
      if (c) {
        try {
          p.g = c.createGain();
          p.g.gain.value = 0.0001;
          c.createMediaElementSource(el).connect(p.g).connect(c.destination);
        } catch (e) { p.g = null; }
      }
      if (!p.g) el.volume = 0;
      el.src = silent;
      const pr = el.play();
      if (pr && pr.then) pr.then(() => { if (el.src === silent) el.pause(); }, () => {});
      players.push(p);
    }
  }

  function fade(p, to, sec) {
    if (p.g && ctx) {
      const t = ctx.currentTime;
      p.g.gain.cancelScheduledValues(t);
      p.g.gain.setValueAtTime(Math.max(p.g.gain.value, 0.0001), t);
      p.g.gain.linearRampToValueAtTime(Math.max(to, 0.0001), t + sec);
    } else {
      p.el.volume = Math.max(0, Math.min(1, to));
    }
  }

  function stop(token) {
    if (!token) return;
    token.dead = true;
    const p = token.p;
    if (!p) return;
    fade(p, 0, FADE * 0.7);
    setTimeout(() => { if (!p.busy || p.busy === token) { p.el.pause(); p.busy = null; } }, FADE * 700 + 80);
  }

  function start(name) {
    const token = { name, p: null, dead: false };
    trackUrl(name).then((url) => {
      if (token.dead || cur !== token) return;
      const p = players[flip];
      flip = 1 - flip;
      p.busy = token;
      token.p = p;
      if (p.el.src !== url) p.el.src = url;
      fade(p, 0, 0.01);
      if (!document.hidden) play(token);
    }).catch(() => {});
    return token;
  }

  function play(token) {
    const p = token.p;
    if (!p || token.dead) return;
    ensureCtx();
    const pr = p.el.play();
    const up = () => { if (!token.dead) fade(p, VOL, FADE); };
    if (pr && pr.then) pr.then(up, () => {}); else up();
  }

  function sync() {
    const target = (unlocked && LF.save && LF.save.music !== false) ? want : null;
    if (cur && cur.name !== target) { stop(cur); cur = null; }
    if (!target) return;
    if (!cur) { cur = start(target); return; }
    if (!cur.p) return;
    if (document.hidden) cur.p.el.pause();
    else if (cur.p.el.paused) play(cur);
  }

  LF.music = {
    // Szene setzen: 'tag', 'abend', 'raetsel' oder null (still)
    scene(name) { want = TRACKS[name] ? name : null; sync(); },
    sync,
    // für Tests: welche Musik soll laufen und welche läuft
    state: () => ({ want, cur: cur && cur.name, playing: !!(cur && cur.p && !cur.p.el.paused), unlocked }),
  };
  // Erstes Tippen schaltet den Ton frei; jedes weitere Tippen holt eine vom Handy angehaltene Musik zurück.
  document.addEventListener('pointerdown', () => { unlock(); sync(); }, true);
  document.addEventListener('visibilitychange', sync);
  window.addEventListener('pageshow', sync);

  LF.buzz = function (ms) {
    if (!LF.save.sound) return;
    try { if (navigator.vibrate) navigator.vibrate(ms); } catch (e) { /* nicht kritisch */ }
  };
})();
