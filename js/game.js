/* Rätsel-Bildschirm: Brett, Eingabe, Tipp, Sterne, Sieg. */
(function () {
  'use strict';

  const LF = window.LF;
  const Gen = window.LichtGen;
  const save = LF.save;
  const EMPTY = 0;
  const MARK = 1;
  const LIGHT = 2;

  // Gut unterscheidbare Feldfarben, bewusst ohne Gelb (das gehört den Lichtern).
  // Fassung 06.12.2026 (helles Brett): klare, weiche Töne – Aprikose, Himmelblau, Blattgrün, Veilchen, Orchidee, Petrol, Nebelblau, Ziegel, Kobalt, Senf.
  // Kräftiger seit 08.12.2026 (Spieler: „Die Farben vom Spielfeld muss etwas kräftiger sein.“), Reihenfolge wie vorher.
  const COLORS = ['#f78a4e', '#4aa8ec', '#74c860', '#9474e6', '#f07aae', '#2fb5a6', '#93a7d8', '#d9534c', '#5a78e6', '#e0cd45'];

  const $ = (id) => document.getElementById(id);
  const board = $('board');
  const els = {
    level: $('levelLabel'), size: $('sizeLabel'), count: $('lightCount'), timer: $('timer'), msg: $('message'), stars: $('liveStars'),
    undo: $('undoBtn'), hint: $('hintBtn'), reset: $('resetBtn'), auto: $('autoBtn'),
    help: $('helpDialog'), win: $('winDialog'),
  };

  let job = null;
  let puzzle = null;   // { n, regions, solution }
  let n = 0;
  let cells = [];
  let cellEls = [];
  let undoStack = [];  // jeder Schritt = [[index, alterWert], ...]
  let elapsed = 0;
  let running = false;
  let won = false;
  let hints = 0;
  let mistake = false; // gab es je ein rotes Licht? (seit den Leben nur noch für alte Spielstände)
  // Leben (Spieler 07.12.2026: „Wenn ich mal was falsches doppel anklicke dann soll es als falsch angestrichen werden mit Leben Abzug“):
  // Ein Licht auf einem Feld, das nicht zur Lösung gehört, wird sofort zum roten Kreuz (bleibt fest) und kostet ein Leben.
  // 3 Leben je Schicht; Sterne = übrige Leben (Tipp: höchstens 1). Kein Leben mehr: Schicht verloren, kein Lohn, Tag vorbei.
  const LIVES = 3;
  let lives = LIVES;
  let wrong = new Set(); // Felder, die als falsch angestrichen sind
  let lost = false;
  let hadBad = false;
  let msgTimer = 0;

  const dotsOn = () => !!(save.owned && save.owned.punkte && save.autoMarks);
  // Kapitel 2 (08.12.2026): mit Stufe 2 „zu schwer“, mit Stufe 1 „Jetzt ist Level 2 zu einfach.“ Darum Zwischenstufe:
  // Stufe 2, aber nur 1 bis 2 Schritte, die Stufe 2 brauchen (vorher meist 2 bis 6). ml = Kennung fürs gespeicherte Brett.
  // Spieler 08.12.2026: „Level 2 noch eine Spur schwerer“ → 2 bis 3 Schritte (gemessen 7×7: meist 3, sonst 2; vorher meist 2, sonst 1).
  const PUZZLE_OPTS = { 1: { maxLevel: 1 }, 2: { maxLevel: 2, minL2: 2, maxL2: 3 }, 3: { maxLevel: 2 }, 4: { maxLevel: 3 }, 5: { maxLevel: 3 } };
  const ML = { 1: 1, 2: '2m3', 3: 2, 4: 3, 5: 3 };
  const GEN_VERSION = 2;

  LF.startShift = function (jobId) {
    job = LF.job(jobId);
    const stored = save.board && save.board.job === jobId ? save.board : null;
    n = job.size;
    // Brett und Himmel passen sich der Lebensstufe an (style.css „je Lebensstufe“).
    $('play').dataset.stufe = Math.max(1, Math.min(5, save.chapter || 1));
    // Spielstein ist ein gemaltes Ding, das zum Job passt (Spieler 06.12.2026: „nicht überall sein Gesicht
    // sondern was auch zum Job passt“; Bilder img/job_<id>.webp aus tools/job_dinge_schneiden.js).
    // Die Brustbilder img/brust_*.webp (frühere Fassung) bleiben liegen, werden aber nicht mehr gezeigt.
    // Auf #play gesetzt, damit auch die Anleitung unter dem Brett das Ding zeigen kann.
    $('play').style.setProperty('--kopf', 'url(img/job_' + job.id + '.webp)');
    // Grund: die Szene, die das Lager gerade zeigt (09.12.2026), weich gezeichnet.
    $('play').style.setProperty('--bg', 'url(' + LF.puzzleBg() + ')');
    const seed = stored ? stored.seed : LF.jobSeed(job);
    // Schwierigkeit je Kapitel (Spieler 07.12.2026 bei Level 1 Tag 5: „noch viel zu schwer … viel einfacher“):
    // Stufen aus LichtGen.rate – Kapitel 1 nur „hier ist nur noch ein Feld frei“, später langsam mehr Denken.
    const ch = Math.max(1, Math.min(5, save.chapter || 1));
    const maxLevel = ML[ch];
    puzzle = Gen.generate(n, seed, PUZZLE_OPTS[ch]);
    puzzle.seed = seed;
    // Ältere Spielstände hatten ein anderes (schwereres) Rätsel zum selben Startwert: dann leer beginnen.
    // ml = Schwierigkeit, mit der das gespeicherte Brett entstand (ältere Stände ohne ml: Kapitel 2 hatte Stufe 2).
    const storedLevel = stored ? stored.ml || (ch === 2 ? 2 : maxLevel) : 0;
    const usable = stored && stored.gv === GEN_VERSION && storedLevel === maxLevel && Array.isArray(stored.cells) && stored.cells.length === n * n;
    cells = usable ? stored.cells.slice() : new Array(n * n).fill(EMPTY);
    elapsed = usable ? stored.elapsed || 0 : 0;
    hints = usable ? stored.hints || 0 : 0;
    mistake = usable ? !!stored.mistake : false;
    lives = usable && typeof stored.lives === 'number' ? Math.max(1, Math.min(LIVES, stored.lives)) : LIVES;
    wrong = new Set(usable && Array.isArray(stored.wrong) ? stored.wrong : []);
    wrong.forEach((i) => { cells[i] = MARK; });
    lost = false;
    hadBad = false;
    undoStack = [];
    won = false;
    running = false;
    buildBoard();
    setupCrew();
    els.level.textContent = job.name;
    els.size.textContent = "Tag " + save.day + " · " + n + " × " + n;
    say("");
    render(true);
    storeBoard();
  };

  // ---------- Arbeitsplatz unter dem Brett (09.12.2026) ----------
  // Figur (und Hund) wie im Lager; sie freuen sich über ein richtiges Licht, zucken bei einem Fehler, jubeln beim Sieg.
  // Daneben der Lohn, wie er jetzt stünde (sinkt mit jedem Fehler); Ding und Lohn kommen aus dem Job.
  const crew = $('wbCrew');
  let payShown = -1;
  const imgTag = (cls, src, ersatz, style) => '<img class="' + cls + '" src="' + src + '" alt="" draggable="false"' +
    (ersatz ? ' onerror="this.onerror=null;this.src=\'' + ersatz + '\'"' : '') + (style ? ' style="' + style + '"' : '') + '>';
  function setupCrew() {
    const w = LF.workFigure();
    crew.className = 'wb-crew';
    crew.style.setProperty('--s', w.scale.toFixed(3));
    crew.style.setProperty('--dr', w.dogRatio.toFixed(3));
    crew.style.setProperty('--ov', (w.over || 0).toFixed(4));   // Hutkrempe rechts: Hund rückt nicht weg
    crew.innerHTML = imgTag('wb-fig', w.fig, w.figErsatz) + (w.dog ? imgTag('wb-dog', w.dog, w.dogErsatz) : '') + '<i class="wb-pop" id="wbPop"></i>';
    $('wbThing').src = 'img/job_' + job.id + '.webp';
    payShown = -1;
  }
  // kind: happy (kurz), hurt (kurz), cheer (bleibt), sad (bleibt)
  const POP = { happy: '★', hurt: '!', cheer: '★', sad: '…' };
  function react(kind) {
    if (!crew) return;
    crew.classList.remove('happy', 'hurt', 'cheer', 'sad');
    void crew.offsetWidth;
    crew.classList.add(kind);
    const pop = $('wbPop');
    if (pop) pop.textContent = POP[kind] || '';
    if (kind === 'happy' || kind === 'hurt') {
      const c = crew;
      setTimeout(() => { if (c === crew) c.classList.remove(kind); }, 900);
    }
  }
  function showPay() {
    const el = $('wbAmount');
    if (!el || !job) return;
    if (lost) return;
    const v = LF.payFor(job, Math.max(1, starsNow()));
    if (v === payShown) return;
    const down = payShown >= 0 && v < payShown;
    payShown = v;
    el.textContent = v;
    if (down) {
      const box = $('wbPay');
      box.classList.remove('drop'); void box.offsetWidth; box.classList.add('drop');
    }
  }

  // Abnutzung des Bretts je Lebensstufe (Spieler 06.12.2026: „am Anfang ist das Brett noch abgefuckt und brüchig
  // und wird dann immer besser“): 1 Straße, 2 Bruchbude stark bzw. etwas abgenutzt, ab 3 Wohnung heil.
  const WEAR = { 1: 1, 2: 0.5, 3: 0, 4: 0, 5: 0 };
  // Feste Zufallszahlen je Rätsel und Feld, damit die Risse beim Weiterspielen gleich bleiben.
  function rand(seed) {
    let t = (seed >>> 0) + 0x6d2b79f5;
    return function () {
      t = (t + 0x6d2b79f5) >>> 0;
      let x = Math.imul(t ^ (t >>> 15), 1 | t);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };
  }
  // Abgeplatzte Ecke: ein Vieleck, das eine Ecke der Kachel schräg abschneidet.
  const CHIPS = [
    (a, b) => 'polygon(' + a + '% 0, 100% 0, 100% 100%, 0 100%, 0 ' + b + '%)',
    (a, b) => 'polygon(0 0, ' + (100 - a) + '% 0, 100% ' + b + '%, 100% 100%, 0 100%)',
    (a, b) => 'polygon(0 0, 100% 0, 100% ' + (100 - b) + '%, ' + (100 - a) + '% 100%, 0 100%)',
    (a, b) => 'polygon(0 0, 100% 0, 100% 100%, ' + a + '% 100%, 0 ' + (100 - b) + '%)',
  ];

  function buildBoard() {
    board.style.setProperty('--n', n);
    board.classList.remove('won', 'lost');
    board.textContent = '';
    cellEls = [];
    const reg = puzzle.regions;
    const stufe = Number($('play').dataset.stufe) || 1;
    const w = WEAR[stufe] || 0;
    const rnd = rand((puzzle.seed || 1) * 7919 + n);
    for (let i = 0; i < n * n; i++) {
      const r = Math.floor(i / n);
      const el = document.createElement('button');
      el.className = 'cell';
      el.dataset.i = i;
      el.style.setProperty('--row', r);
      const tile = document.createElement('span');
      tile.className = 'tile';
      const ts = tile.style;
      ts.setProperty('--c', COLORS[reg[i] % COLORS.length]);
      const q = [rnd(), rnd(), rnd(), rnd(), rnd(), rnd(), rnd()];
      // Kacheln desselben Farbfelds wachsen zu einer Fläche zusammen (Spieler 06.12.2026 am Handy: man erkennt nicht,
      // welche Farben wohin gehören). Verbundene Seiten ohne Fuge, ohne Rundung und ohne Licht-/Schattenkante.
      const c = i % n;
      const same = (rr, cc) => rr >= 0 && cc >= 0 && rr < n && cc < n && reg[rr * n + cc] === reg[i];
      const jt = same(r - 1, c), jb = same(r + 1, c), jl = same(r, c - 1), jr = same(r, c + 1);
      const G = '2.5px', J = '-0.5px';
      ts.top = jt ? J : G; ts.bottom = jb ? J : G; ts.left = jl ? J : G; ts.right = jr ? J : G;
      const R = '22%';
      ts.borderRadius = (jt || jl ? '0' : R) + ' ' + (jt || jr ? '0' : R) + ' ' + (jb || jr ? '0' : R) + ' ' + (jb || jl ? '0' : R);
      if (jt) tile.classList.add('jt');
      if (jb) tile.classList.add('jb');
      if (jr) tile.classList.add('jr');
      const outer = [!jt && !jl, !jt && !jr, !jb && !jr, !jb && !jl]; // Ecken oben links, oben rechts, unten rechts, unten links
      if (w) {
        // Abnutzung: ganze Farbfelder leicht verblasst (gleich für alle Kacheln eines Felds, damit es eine Farbe bleibt),
        // allein stehende Kacheln schief, abgeplatzte Außenecken, Sprünge.
        ts.setProperty('--fade', (1 - (((reg[i] * 0.618 + (puzzle.seed || 1) * 0.37) % 1) * 0.08 * w)).toFixed(3));
        if (!jt && !jb && !jl && !jr) ts.transform = 'translate(' + ((q[0] - 0.5) * 2.4 * w).toFixed(2) + 'px,' + ((q[1] - 0.5) * 2.4 * w).toFixed(2) + 'px) rotate(' + ((q[2] - 0.5) * 5 * w).toFixed(2) + 'deg)';
        const k = Math.floor(q[5] * 4);
        if (q[4] < 0.28 * w && outer[k]) ts.clipPath = CHIPS[k](Math.round(18 + q[6] * 22), Math.round(14 + q[0] * 24));
        if (q[5] < 0.16 * w) { // 09.12.2026: weniger Sprünge in den Kacheln (vorher 0,3), sie wirkten wie Kratzer
          const k = document.createElement('span');
          k.className = 'crack k' + (1 + Math.floor(q[6] * 3));
          k.style.transform = 'rotate(' + Math.floor(q[1] * 4) * 90 + 'deg)';
          tile.appendChild(k);
        }
      }
      el.appendChild(tile);
      el.insertAdjacentHTML('beforeend', '<span class="x"></span><span class="light"></span>');
      board.appendChild(el);
      cellEls.push(el);
    }
    // Farbleiste über dem Brett: je Farbfeld eine kleine Lampe, die angeht, sobald dort ein Licht steht.
    const track = $('regionTrack');
    if (track) {
      track.innerHTML = Array.from({ length: n }, (_, k) => '<i style="--c:' + COLORS[k % COLORS.length] + '"></i>').join('');
    }
  }

  // ---------- Regeln ----------
  function related(a, b) {
    const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
    return ra === rb || ca === cb || puzzle.regions[a] === puzzle.regions[b] || (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1);
  }

  function analyse() {
    const lights = [];
    for (let i = 0; i < cells.length; i++) if (cells[i] === LIGHT) lights.push(i);
    const excluded = new Array(cells.length).fill(false);
    const bad = new Set();
    for (const a of lights) {
      for (let j = 0; j < cells.length; j++) {
        if (j === a || !related(a, j)) continue;
        excluded[j] = true;
        if (cells[j] === LIGHT) bad.add(a);
      }
    }
    return { lights: lights, excluded: excluded, bad: bad };
  }

  const starsNow = () => (lost ? 0 : hints ? 1 : Math.max(1, lives));
  const isSol = (i) => puzzle.solution[Math.floor(i / n)] === i % n;

  function render(quiet) {
    const a = analyse();
    for (let i = 0; i < cells.length; i++) {
      const el = cellEls[i];
      const v = cells[i];
      el.classList.toggle('is-mark', v === MARK);
      el.classList.toggle('is-light', v === LIGHT);
      el.classList.toggle('is-auto', v === EMPTY && a.excluded[i]);
      el.classList.toggle('is-bad', a.bad.has(i));
      el.classList.toggle('is-wrong', wrong.has(i));
      el.setAttribute('aria-label', 'Zeile ' + (Math.floor(i / n) + 1) + ', Spalte ' + (i % n + 1) + ': ' + (v === LIGHT ? 'Licht' : v === MARK ? 'Kreuz' : 'leer'));
    }
    const isBad = a.bad.size > 0;
    if (isBad && !hadBad && !quiet) {
      mistake = true;
      LF.sound('bad');
      LF.buzz(40);
    }
    if (isBad && quiet) mistake = true;
    hadBad = isBad;

    const track = $('regionTrack');
    if (track) {
      const lit = new Set(a.lights.map((i) => puzzle.regions[i]));
      Array.prototype.forEach.call(track.children, (dot, k) => dot.classList.toggle('on', lit.has(k)));
    }
    board.classList.toggle('show-auto', dotsOn());
    // Punkte gibt es nur nach dem Kauf der Brille (Spieler 07.12.2026: „Punkte an Option entfernen … bzw es kaufen können aber mit viel Geld“).
    els.auto.hidden = !(save.owned && save.owned.punkte);
    els.count.textContent = 'Lichter ' + a.lights.length + ' / ' + n;
    els.timer.textContent = LF.fmtTime(elapsed);
    const s = starsNow();
    els.stars.innerHTML = '★'.repeat(s) + '<i>' + '★'.repeat(3 - s) + '</i>';
    els.stars.setAttribute('aria-label', s + ' von 3 Sternen möglich');
    showPay();
    const lv = $('lives');
    if (lv) {
      lv.innerHTML = '<b>' + '♥'.repeat(Math.max(0, lives)) + '</b><i>' + '♥'.repeat(LIVES - Math.max(0, lives)) + '</i>';
      lv.setAttribute('aria-label', 'Noch ' + Math.max(0, lives) + ' von ' + LIVES + ' Leben');
    }
    els.undo.disabled = !undoStack.length || won;
    els.hint.disabled = won;
    els.reset.disabled = won || cells.every((v) => v === EMPTY);
    (els.auto.querySelector('.lbl') || els.auto).textContent = save.autoMarks ? 'Punkte an' : 'Punkte aus';
    els.auto.setAttribute('aria-pressed', String(!!save.autoMarks));
    if (!won && a.lights.length === n && !isBad) win();
  }

  function say(text, ms) {
    clearTimeout(msgTimer);
    els.msg.classList.remove('coach');
    els.msg.textContent = text;
    if (text && ms) msgTimer = setTimeout(showCoach, ms);
    if (!text) showCoach();
  }

  // ---------- Anleitung im Rätsel (Spieler 06.12.2026 am Handy: „auch keine Tipps was man alles tippen kann“) ----------
  // Schritt für Schritt in einer Sprechblase unter dem Brett; jeder Schritt endet, sobald man es einmal getan hat.
  // Stand in save.coach (0..3, 4 = fertig), gilt über alle Schichten. „Kenne ich“ überspringt alles.
  const COACH_DONE = 4;
  function coachText(step) {
    const skip = ' <button class="coach-ok" data-coach="skip">Kenne ich</button>';
    if (step === 0) return '<span class="ci ci-x"></span> <b>Tippe auf ein Feld.</b> Ein Kreuz heißt: Hier kommt sicher kein Licht hin.' + skip;
    if (step === 1) return '<span class="ci ci-l"></span> <b>Tippe zweimal schnell</b> auf ein Feld: Dann steht dort dein Licht. Liegt es falsch, wird das Feld rot und du verlierst ein Leben. Einmal tippen setzt oder löscht nur ein Kreuz.' + skip;
    if (step === 2) return (dotsOn() ? '<span class="ci ci-d"></span> <b>Punkte:</b> Hier darf kein Licht mehr hin. ' : '') +
      '<b>Wisch mit dem Finger</b> über mehrere Felder: viele Kreuze auf einmal.' + skip;
    if (step === 3) return '<b>Unten:</b> „Zurück“ nimmt den letzten Zug zurück, „Tipp“ zeigt ein richtiges Feld (dann nur noch ★). Alles noch einmal: <b>?</b> oben.' +
      ' <button class="coach-ok" data-coach="skip">Verstanden</button>';
    return '';
  }
  function showCoach() {
    clearTimeout(msgTimer);
    const step = save.coach || 0;
    // Wer die Anleitung kennt, bekommt ein größeres Brett ohne Regel-Kärtchen (Spieler 08.12.2026:
    // „Das Spielfeld noch größer. Es soll sehr nahe an den spielrand sein.“; Regeln bleiben unter „?“).
    $('play').classList.toggle('kenner', step >= COACH_DONE);
    const html = won || step >= COACH_DONE ? '' : coachText(step);
    els.msg.classList.toggle('coach', !!html);
    els.msg.innerHTML = html;
  }
  function coachDone(step) {
    if ((save.coach || 0) !== step) return;
    save.coach = step + 1;
    LF.persist();
    if (els.msg.classList.contains('coach') || !els.msg.textContent) showCoach();
  }
  els.msg.addEventListener('click', (e) => {
    if (!e.target.closest('[data-coach]')) return;
    save.coach = COACH_DONE;
    LF.persist();
    LF.sound('tap');
    showCoach();
  });

  // ---------- Züge ----------
  function storeBoard() {
    if (won) return;
    save.board = { job: job.id, seed: puzzle.seed, gv: GEN_VERSION, ml: ML[Math.max(1, Math.min(5, save.chapter || 1))], cells: cells.slice(), elapsed: elapsed, hints: hints, mistake: mistake, lives: lives, wrong: Array.from(wrong) };
    LF.persist();
  }

  function commit(step) {
    if (!step.length) return;
    undoStack.push(step);
    running = true;
    render();
    storeBoard();
  }

  // Tippen (Spieler 08.12.2026: „Manchmal komme ich nur an und wird als falscher Treffer gewertet. Nur wenn man doppelt
  // draufklickt ist es ein aufdecken.“): einmal tippen = Kreuz an/aus (ein Licht wird wieder leer), nur ein schneller
  // Doppeltipp auf dasselbe Feld setzt ein Licht. Das erste Tippen des Doppeltipps wird dabei zurückgenommen.
  const DOUBLE_MS = 380;
  let lastTap = { i: -1, t: 0, prev: EMPTY, pushed: false };
  function popCell(i, cls, ms) {
    const el = cellEls[i];
    if (!el) return;
    el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls);
    setTimeout(() => el.classList.remove(cls), ms);
  }
  function tapCell(i) {
    const now = performance.now();
    if (lastTap.i === i && now - lastTap.t < DOUBLE_MS) {
      const first = lastTap;
      lastTap = { i: -1, t: 0, prev: EMPTY, pushed: false };
      if (first.pushed && undoStack.length) undoStack.pop();
      if (!wrong.has(i)) cells[i] = first.prev;
      placeLight(i);
      return;
    }
    const prev = cells[i];
    lastTap = { i: i, t: now, prev: prev, pushed: false };
    if (wrong.has(i)) { say('Hier steht schon fest: kein Licht.', 2500); return; }
    cells[i] = prev === EMPTY ? MARK : EMPTY;
    LF.sound(cells[i] === MARK ? 'mark' : 'clear');
    if (cells[i] === MARK) { popCell(i, 'pop', 400); LF.buzz(6); }
    lastTap.pushed = true;
    commit([[i, prev]]);
    if (cells[i] === MARK) coachDone(0);
  }
  function placeLight(i) {
    if (wrong.has(i)) { say('Hier steht schon fest: kein Licht.', 2500); return; }
    if (cells[i] === LIGHT) { render(); return; }
    const prev = cells[i];
    if (!isSol(i)) { wrongLight(i); return; }
    cells[i] = LIGHT;
    LF.sound('light');
    LF.buzz([10, 30, 14]);
    popCell(i, 'yay', 800);
    react('happy'); // vor commit: ist es das letzte Licht, ersetzt der Jubel in win() es gleich
    commit([[i, prev]]);
    coachDone(0); coachDone(1);
  }

  // Tastatur: Enter/Leertaste wechselt wie früher leer → Kreuz → Licht.
  function cycle(i) {
    if (wrong.has(i)) { say('Hier steht schon fest: kein Licht.', 2500); return; }
    const prev = cells[i];
    if ((prev + 1) % 3 === LIGHT && !isSol(i)) { wrongLight(i); return; }
    cells[i] = (prev + 1) % 3;
    LF.sound(cells[i] === LIGHT ? 'light' : cells[i] === MARK ? 'mark' : 'clear');
    if (cells[i] === LIGHT) { LF.buzz(10); react('happy'); }
    commit([[i, prev]]);
    if (cells[i] === MARK) coachDone(0);
    if (cells[i] === LIGHT) { coachDone(0); coachDone(1); }
  }

  // Falsches Licht: Feld wird rotes Kreuz (fest, nicht rückgängig zu machen), ein Leben weg.
  function wrongLight(i) {
    cells[i] = MARK;
    wrong.add(i);
    lives--;
    running = true;
    react('hurt');
    LF.sound('bad');
    LF.buzz([30, 40, 30]);
    flash(i);
    coachDone(0); coachDone(1);
    if (lives <= 0) { render(); lose(); return; }
    say('Falsch! Ein Leben weniger (noch ' + lives + ').', 3500);
    render();
    storeBoard();
    const lv = $('lives');
    if (lv) { lv.classList.remove('hit'); void lv.offsetWidth; lv.classList.add('hit'); }
  }

  // Kein Leben mehr: Schicht verloren wie „Schicht abbrechen“ (kein Lohn, der Tag ist vorbei).
  function lose() {
    won = true; // sperrt alle Eingaben
    lost = true;
    running = false;
    board.classList.add('lost');
    els.undo.disabled = els.hint.disabled = els.reset.disabled = true;
    say('Keine Leben mehr.');
    react('sad');
    save.board = null;
    save.phase = 'abend';
    LF.persist();
    const j = job;
    setTimeout(() => {
      if (job !== j || $('play').hidden) return;
      winClear();
      els.win.classList.add('lost');
      $('winTitle').textContent = 'Schicht verloren';
      $('winText').textContent = 'Drei falsche Lichter. Heute gibt es keinen Lohn, der Tag ist vorbei.';
      $('winStars').innerHTML = starsHtml(0);
      $('winAmount').textContent = '+0';
      $('winProg').hidden = true;
      winStage(j, true);
      winNotes([{ kind: 'plain', text: 'Morgen ist ein neuer Tag. Zeit, etwas zu essen.' }]);
      els.win.showModal();
    }, 1200);
  }

  function undo() {
    const step = undoStack.pop();
    if (!step) return;
    for (const [i, prev] of step) if (!wrong.has(i)) cells[i] = prev;
    LF.sound('clear');
    render();
    storeBoard();
  }

  function reset() {
    const step = [];
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] !== EMPTY && !wrong.has(i)) {
        step.push([i, cells[i]]);
        cells[i] = EMPTY;
      }
    }
    LF.sound('clear');
    commit(step);
    say('Brett geleert. „Zurück“ holt alles wieder.', 3000);
  }

  function flash(i) {
    const el = cellEls[i];
    el.classList.remove('flash');
    void el.offsetWidth;
    el.classList.add('flash');
    setTimeout(() => el.classList.remove('flash'), 1500);
  }

  function hint() {
    hints++;
    LF.sound('tap');
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === LIGHT && !isSol(i)) {
        flash(i);
        say('Dieses Licht steht falsch.', 4000);
        render();
        storeBoard();
        return;
      }
    }
    for (let i = 0; i < cells.length; i++) {
      if (cells[i] === MARK && isSol(i)) {
        flash(i);
        say('Falsches Kreuz: hier kann ein Licht stehen.', 4000);
        render();
        storeBoard();
        return;
      }
    }
    // Sonst: das Licht des Farbfelds verraten, in dem am wenigsten Platz übrig ist.
    const a = analyse();
    const free = new Array(n).fill(0);
    const done = new Array(n).fill(false);
    for (let i = 0; i < cells.length; i++) {
      const g = puzzle.regions[i];
      if (cells[i] === LIGHT) done[g] = true;
      else if (cells[i] === EMPTY && !a.excluded[i]) free[g]++;
    }
    let target = -1;
    for (let g = 0; g < n; g++) {
      if (!done[g] && (target === -1 || free[g] < free[target])) target = g;
    }
    if (target === -1) return;
    // 08.12.2026 behoben: `sol` gab es nicht (Tipp brach hier ab). Das Licht des Farbfelds steht in der Lösung auf dem Feld dieses Farbfelds.
    let i = -1;
    for (let k = 0; k < cells.length; k++) if (isSol(k) && puzzle.regions[k] === target) i = k;
    if (i < 0) return;
    const prev = cells[i];
    cells[i] = LIGHT;
    LF.sound('light');
    say('Hier gehört ein Licht hin.', 4000);
    commit([[i, prev]]);
    flash(i);
  }

  // ---------- Siegfenster (09.12.2026): Bühne mit Figur, Hund und Job-Ding, Sterne, Lohn, Weg zum Ziel ----------
  // Der Hintergrund der Bühne ist dieselbe weiche Szene wie hinter dem Rätsel; Figur und Hund sind die aus dem Lager.
  const STAR = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.6l2.9 6.2 6.8.8-5 4.7 1.3 6.7L12 17.6l-6 3.4 1.3-6.7-5-4.7 6.8-.8z"/></svg>';
  const starsHtml = (k) => [1, 2, 3].map((i) => '<span class="' + (i <= k ? 'on' : '') + '" style="--k:' + i + '">' + STAR + '</span>').join('');
  let winFx = []; // Zeitgeber des Siegfensters; beim Schließen alle löschen, damit nichts nachläuft
  const later = (fn, ms) => winFx.push(setTimeout(fn, ms));
  function winClear() {
    winFx.forEach(clearTimeout);
    winFx = [];
    document.querySelectorAll('#winStage .rain').forEach((e) => e.remove());
  }
  function winStage(j, sad) {
    const w = LF.workFigure();
    const stage = $('winStage');
    stage.style.setProperty('--bg', 'url(' + LF.puzzleBg() + ')');
    stage.style.setProperty('--s', w.scale.toFixed(3));
    stage.style.setProperty('--dr', w.dogRatio.toFixed(3));
    stage.className = 'win-stage' + (sad ? ' sad' : '');
    stage.innerHTML = '<i class="win-rays"></i><span class="win-ground"></span>' +
      imgTag('win-thing', 'img/job_' + j.id + '.webp') +
      imgTag('win-fig', w.fig, w.figErsatz) + (w.dog ? imgTag('win-dog', w.dog, w.dogErsatz) : '') +
      (sad ? '' : '<i class="sp s1"></i><i class="sp s2"></i><i class="sp s3"></i><i class="sp s4"></i><i class="sp s5"></i>');
  }
  function winNotes(list) {
    const ul = $('winNotes');
    ul.textContent = '';
    list.forEach((n) => {
      const li = document.createElement('li');
      li.className = 'n-' + n.kind; // eigene Namen, damit .daily (Tagesaufgabe im Lager) nicht auf die Hinweise wirkt
      if (n.img) {
        const im = document.createElement('img');
        im.src = n.img; im.alt = ''; im.draggable = false;
        im.onerror = () => im.remove();
        li.appendChild(im);
      }
      const sp = document.createElement('span');
      sp.textContent = n.text;
      li.appendChild(sp);
      ul.appendChild(li);
    });
  }
  // Weg zum Kapitelziel: Balken startet beim alten Stand und füllt sich beim Öffnen bis zum neuen. Gibt den neuen Stand in % zurück.
  function winProgress(before) {
    const g = LF.goalInfo();
    const box = $('winProg');
    box.hidden = !g;
    if (!g) return null;
    const pct = (v) => Math.max(0, Math.min(100, Math.round(v / g.price * 100)));
    $('winProgName').textContent = g.name;
    $('winProgNum').textContent = Math.min(g.have, g.price) + ' / ' + g.price;
    $('winProgFill').style.width = pct(before) + '%';
    $('winProgLeft').textContent = g.have >= g.price ? 'Genug für das Ziel! Im Lager kannst du es kaufen.' : 'Noch ' + (g.price - g.have) + ' Münzen';
    box.classList.toggle('ready', g.have >= g.price);
    return pct(g.have);
  }
  function countUp(el, to, prefix, ms) {
    const t0 = performance.now();
    const step = (t) => {
      const k = Math.min(1, (t - t0) / ms);
      el.textContent = prefix + Math.round(to * (1 - Math.pow(1 - k, 3)));
      if (k < 1 && els.win.open) requestAnimationFrame(step); else el.textContent = prefix + to;
    };
    requestAnimationFrame(step);
  }
  function coinRain() {
    const stage = $('winStage');
    if (!stage || !els.win.open) return;
    for (let i = 0; i < 12; i++) {
      const c = document.createElement('i');
      c.className = 'coin rain';
      c.style.left = (6 + Math.random() * 88).toFixed(1) + '%';
      c.style.animationDelay = (Math.random() * 0.7).toFixed(2) + 's';
      c.style.animationDuration = (1.1 + Math.random() * 0.7).toFixed(2) + 's';
      stage.appendChild(c);
    }
    later(() => stage.querySelectorAll('.rain').forEach((e) => e.remove()), 2600);
  }

  // ---------- Sieg ----------
  function win() {
    won = true;
    running = false;
    const j = job;
    const stars = starsNow();
    const tired = save.kraft < 30;
    const pay = LF.payFor(j, stars);
    const full = LF.payFor(j, 3);
    const before = save.coins;
    const levelBefore = LF.jobLevel(j);
    const kraftCost = LF.shiftKraft(j);
    save.coins += pay;
    // 08.12.2026 (Wunsch „mehr Inhalt“): Tagesaufgabe und Fundstück prüfen; Kreuze am Ende zählen für „ohne ein einziges Kreuz“.
    const extra = LF.shiftDone(j, stars, pay, { elapsed: elapsed, crosses: cells.filter((c) => c === MARK).length }) || {};

    board.classList.add("won");
    els.undo.disabled = els.hint.disabled = els.reset.disabled = true;
    say("");
    react('cheer');
    LF.sound("win");
    LF.buzz([20, 60, 20]);
    winClear();
    els.win.classList.remove('lost');

    $("winTitle").textContent = stars === 3 ? "Saubere Arbeit!" : "Schicht geschafft!";
    let text = j.name + ", fertig in " + LF.fmtTime(elapsed) + ".";
    if (stars === 1) text += (hints ? " Mit Tipp" : " Mit zwei Fehlern") + " gibt es nur 60 % vom Lohn (voll wären " + full + ").";
    else if (stars === 2) text += " Mit einem Fehler gibt es 80 % vom Lohn (voll wären " + full + ").";
    if (tired) text += " Du warst erschöpft, das hat ein Viertel gekostet.";
    if (j.perkSatt) text += " Dazu gab es Brot: Satt +" + j.perkSatt + ".";
    if (kraftCost) text += " Die Schicht hat Kraft gekostet: −" + kraftCost + ".";
    $("winText").textContent = text;
    $("winStars").innerHTML = starsHtml(stars);
    $("winAmount").textContent = "+0"; // zählt beim Öffnen hoch
    const lvl = LF.jobLevel(j);
    // Hinweise unter dem Lohn (früher ein Textblock „winGoal“): Erfahrung, Tagesaufgabe, Fundstück mit Bild, Tagesende.
    const notes = [];
    if (lvl > levelBefore) notes.push({ kind: "up", text: "Mehr Erfahrung: Diese Arbeit bringt ab jetzt 10 % mehr." });
    if (extra.daily) notes.push({ kind: "daily", text: "Tagesaufgabe geschafft: +" + extra.daily });
    if (extra.find) {
      notes.push({ kind: "find", img: "img/iso/fund_" + extra.find.id + ".webp", text: "Gefunden: " + extra.find.name + " (" + extra.count + " von 6)" });
      if (extra.album) {
        notes.push({ kind: "daily", text: "Album voll! +" + LF.data.ALBUM_BONUS + " Münzen" });
        LF.pendingStory = { title: "Das Album ist voll", text: "Du legst die sechs Fundstücke nebeneinander auf den Karton: Murmel, Schlüssel, Münze, Muschel, Zinnsoldat, Postkarte. Pavel pfeift durch die Zähne. „Da kenne ich jemanden am Markt, der sammelt so was. Der freut sich.“\n\nDer Sammler legt dir " + LF.data.ALBUM_BONUS + " Münzen hin und lässt dich alles behalten." };
      }
    }

    notes.push({ kind: "plain", text: "Der Tag ist vorbei. Zeit, etwas zu essen." });
    winNotes(notes);
    winStage(j, false);
    const pctAfter = winProgress(before);

    LF.showCoins(before);
    setTimeout(() => {
      if (!won || job !== j || $("play").hidden) { LF.showCoins(); return; }
      els.win.showModal();
      [1, 2, 3].forEach((k) => { if (k <= stars) setTimeout(() => LF.sound("star"), 150 + k * 220); });
      // Nacheinander: Münzregen, Lohn zählt hoch, Balken zum Ziel füllt sich, Münzen fliegen zur Anzeige.
      later(coinRain, 450);
      later(() => countUp($("winAmount"), pay, "+", 700), 700);
      later(() => { if (pctAfter !== null) $("winProgFill").style.width = pctAfter + "%"; }, 900);
      later(() => LF.flyCoins($("winCoins"), before, els.win), 1000);
    }, 1000);
  }

  $("winPrimary").addEventListener("click", () => {
    els.win.close();
    LF.showCoins();
    LF.showHome();
  });
  els.win.addEventListener("close", () => { LF.showCoins(); winClear(); });

  // ---------- Eingabe: einmal tippen = Kreuz an/aus, zweimal schnell = Licht, Wischen setzt oder löscht Kreuze ----------
  let drag = null;

  function cellAtPoint(x, y) {
    const el = document.elementFromPoint(x, y);
    const cell = el && el.closest ? el.closest('.cell') : null;
    return cell && board.contains(cell) ? Number(cell.dataset.i) : -1;
  }

  function paint(i) {
    if (cells[i] === drag.from && !wrong.has(i)) {
      drag.step.push([i, cells[i]]);
      cells[i] = drag.to;
      LF.sound(drag.to === MARK ? 'mark' : 'clear');
      render();
    }
  }

  board.addEventListener('pointerdown', (e) => {
    if (won || drag || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const i = cellAtPoint(e.clientX, e.clientY);
    if (i < 0) return;
    e.preventDefault();
    const erase = cells[i] === MARK;
    drag = { id: e.pointerId, start: i, last: i, moved: false, step: [], from: erase ? MARK : EMPTY, to: erase ? EMPTY : MARK, canPaint: cells[i] !== LIGHT && !wrong.has(i) };
    try { board.setPointerCapture(e.pointerId); } catch (err) { /* nicht kritisch */ }
  });

  board.addEventListener('pointermove', (e) => {
    if (!drag || e.pointerId !== drag.id) return;
    const i = cellAtPoint(e.clientX, e.clientY);
    if (i < 0 || i === drag.last) return;
    drag.last = i;
    if (!drag.canPaint) return;
    if (!drag.moved) {
      drag.moved = true;
      paint(drag.start);
    }
    paint(i);
  });

  function endDrag(e, cancelled) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag;
    drag = null;
    if (d.moved) { commit(d.step); if (d.step.length > 1 && d.to === MARK) coachDone(2); }
    else if (!cancelled && d.last === d.start) tapCell(d.start);
  }
  board.addEventListener('pointerup', (e) => endDrag(e, false));
  board.addEventListener('pointercancel', (e) => endDrag(e, true));

  board.addEventListener('keydown', (e) => {
    if (won || (e.key !== 'Enter' && e.key !== ' ')) return;
    const cell = e.target.closest('.cell');
    if (!cell) return;
    e.preventDefault();
    cycle(Number(cell.dataset.i));
  });
  board.addEventListener('contextmenu', (e) => e.preventDefault());

  // ---------- Knöpfe ----------
  els.undo.addEventListener('click', undo);
  els.hint.addEventListener('click', hint);
  els.reset.addEventListener('click', reset);
  els.auto.addEventListener('click', () => {
    save.autoMarks = !save.autoMarks;
    LF.persist();
    LF.sound('tap');
    render(true);
  });

  LF.pauseGame = function () {
    running = false;
    if (puzzle && !won) storeBoard();
  };

  // ---------- Uhr ----------
  setInterval(() => {
    if (!running || won || document.hidden || els.help.open || $('play').hidden) return;
    elapsed++;
    els.timer.textContent = LF.fmtTime(elapsed);
    if (elapsed % 5 === 0) storeBoard();
  }, 1000);
})();
