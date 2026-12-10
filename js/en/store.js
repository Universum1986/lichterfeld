// ERZEUGT von tools/sprache.js aus js/store.js – nicht von Hand ändern
/* Spielstand und gemeinsame Helfer. Alles hängt am globalen Objekt LF. */
(function () {
  'use strict';

  const KEY = 'lichterfeld-v3';
  const defaults = {
    created: false,   // Figur angelegt?
    name: 'Mika',
    look: 0,          // Figur 0..8 (img/figur_<n>_alt|sauber|fein.webp)
    dog: 0,           // Hund 0..2 (img/hund_<n>.webp), kommt über das Ereignis „hund“
    day: 1,
    phase: 'morgen',  // 'morgen' (vor der Arbeit) oder 'abend' (nach der Arbeit)
    coins: 0,
    satt: 60,         // 0..100
    kraft: 60,        // 0..100
    owned: {},        // besitz-id -> true
    flags: {},        // Entscheidungen aus der Geschichte
    seen: {},         // ereignis-id -> true
    shifts: {},       // job-id -> Zahl geschaffter Schichten
    xpBonus: {},      // job-id -> zusätzliche Erfahrung (Stehlampe: Erfahrung zählt doppelt)
    up: {},           // Aufwertungen (09.12.2026): besitz-id -> Stufe 2 oder 3 (fehlt = Stufe 1); alte Spielstände ohne dieses Feld laufen weiter
    looks: {},        // gekaufte Looks (09.12.2026): look-id -> true (Strickmütze, Regenmantel, …); alte Spielstände ohne dieses Feld laufen weiter
    wear: null,       // was die Figur trägt: null = die höchste gekaufte Stufe, sonst eine Stufe (alt, sauber, fein, tasche, schirm) oder ein gekaufter Look
    chapter: 1,       // Kapitel 1..5 (Brücke, Bruchbude, Wohnung, Haus, Villa)
    chapterDay: 1,    // Tag, an dem das laufende Kapitel begann
    outside: false,   // ab Kapitel 2: Szene zeigt das Haus von außen statt den Raum
    board: null,      // angefangene Schicht
    stats: { earned: 0, shifts: 0, perfect: 0, collapses: 0 },
    autoMarks: false,  // Punkte der Brille erst nach eigenem Einschalten (08.12.2026)
    // 08.12.2026 (Wünsche „mehr Inhalt in Kapitel 1“, „Investition“, „eigene Firma“); alte Spielstände ohne diese Felder laufen weiter.
    daily: null,      // Tagesaufgabe von heute: { day, id, done, … } (D.daily)
    finds: {},        // Fundstücke am Fluss: id -> true
    bank: null,       // Sparbuch und Anteile (D.bank legt es beim ersten Gebrauch an)
    firma: null,      // eigene Firma: { id, level, since, ev, once }
    eventDay: 0,      // Tag, an dem schon ein Erlebnis am Morgen beantwortet wurde
    sound: true,
    music: true,      // Hintergrundmusik (10.12.2026), eigener Schalter neben Ton und Vibration
    seenHelp: false,
    coach: 0,         // Anleitung im Rätsel: Schritt 0..3, 4 = fertig (game.js COACH)
  };

  let stored = null;
  try {
    stored = JSON.parse(localStorage.getItem(KEY));
  } catch (e) { /* kein oder kaputter Speicherstand */ }
  const save = Object.assign({}, defaults, stored && typeof stored === 'object' ? stored : {});
  save.stats = Object.assign({}, defaults.stats, save.stats);
  save.xpBonus = Object.assign({}, save.xpBonus);
  save.up = Object.assign({}, save.up);
  save.looks = Object.assign({}, save.looks);
  if (typeof save.wear !== 'string') save.wear = null;
  save.finds = Object.assign({}, save.finds);
  // Spielstände von vor Kapitel 2 kennen kein Kapitel: mit Zimmer geht es in Kapitel 2 weiter.
  if (!stored || typeof stored !== 'object' || !(stored.chapter >= 1 && stored.chapter <= 5)) {
    save.chapter = save.owned && save.owned.zimmer ? 2 : 1;
    save.chapterDay = save.chapter === 1 ? 1 : save.day;
  }

  const LF = (window.LF = { save: save });

  LF.persist = function () {
    try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) { /* Speicher voll oder gesperrt */ }
  };

  LF.clamp = function () {
    save.satt = Math.max(0, Math.min(100, Math.round(save.satt)));
    save.kraft = Math.max(0, Math.min(100, Math.round(save.kraft)));
    save.coins = Math.max(0, Math.round(save.coins));
  };

  LF.fmtTime = (s) => Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0');

  // ---------- Münz-Anzeige ----------
  LF.showCoins = function (value) {
    const v = value === undefined ? save.coins : value;
    document.querySelectorAll('[data-coins]').forEach((el) => { el.textContent = v; });
  };
  LF.bump = function (el) {
    if (!el) return;
    el.classList.remove('bump');
    void el.offsetWidth;
    el.classList.add('bump');
  };

  // Münzen fliegen von `fromEl` zur sichtbaren Münz-Anzeige, die dabei von `start` auf den aktuellen Kontostand hochzählt.
  LF.flyCoins = function (fromEl, start, host) {
    const end = save.coins;
    const pill = Array.from(document.querySelectorAll('.coins')).find((el) => el.offsetParent !== null);
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!pill || !fromEl || calm || end <= start) {
      LF.showCoins();
      return;
    }
    const a = fromEl.getBoundingClientRect();
    const b = pill.getBoundingClientRect();
    const count = Math.min(8, Math.max(3, Math.round((end - start) / 4)));
    let landed = 0;
    for (let i = 0; i < count; i++) {
      const c = document.createElement('i');
      c.className = 'coin fly';
      c.style.left = a.left + a.width / 2 - 10 + (Math.random() * 30 - 15) + 'px';
      c.style.top = a.top + a.height / 2 - 10 + (Math.random() * 16 - 8) + 'px';
      (host || document.body).appendChild(c);
      const dx = b.left + 14 - parseFloat(c.style.left);
      const dy = b.top + b.height / 2 - 10 - parseFloat(c.style.top);
      const anim = c.animate(
        [
          { transform: 'translate(0,0) scale(1)', opacity: 1 },
          { transform: 'translate(' + dx * 0.3 + 'px,' + (dy * 0.3 - 40) + 'px) scale(1.15)', opacity: 1, offset: 0.35 },
          { transform: 'translate(' + dx + 'px,' + dy + 'px) scale(0.7)', opacity: 0.9 },
        ],
        { duration: 650, delay: i * 80, easing: 'ease-in-out', fill: 'both' }
      );
      anim.onfinish = function () {
        c.remove();
        landed++;
        LF.showCoins(Math.round(start + ((end - start) * landed) / count));
        LF.bump(pill);
        LF.sound('coin');
      };
    }
    setTimeout(() => LF.showCoins(), 650 + count * 80 + 200);
  };

  let toastTimer = 0;
  LF.toast = function (text, ms) {
    const t = document.getElementById('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), ms || 3200);
  };
})();
