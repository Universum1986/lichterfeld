/* Das Leben der Figur: Anzeige, Essen, Kaufen, Arbeit, Nacht, Geschichte, Szene. Daten und Rechenregeln stehen in js/data.js. */
(function () {
  'use strict';
  const LF = window.LF;
  const D = window.LFData;
  const save = LF.save;
  const $ = (id) => document.getElementById(id);

  LF.data = D;
  LF.job = D.job;
  LF.jobLevel = (job) => D.jobLevel(save, job);
  LF.payFor = (job, stars) => D.payFor(save, job, stars);
  LF.shiftKraft = (job) => D.shiftKraft(save, job);
  LF.jobSeed = (job) => (D.JOBS.indexOf(job) + 1) * 100003 + (save.shifts[job.id] || 0) * 7919 + 17;

  const TIRED_BELOW = D.TIRED_BELOW;
  const hungerPerNight = () => D.hungerPerNight(save);
  const chapterNo = () => save.chapter || 1;

  // ---------- Tageszeit (09.12.2026) ----------
  // Der Himmel hinter dem Lager folgt Morgen, Tag (beim Rätsel), Abend und Nacht; die Statusleiste im Handy zieht mit.
  // Die Farben des Himmels stehen in design_iso.css (body[data-zeit]); hier nur die Leistenfarbe.
  const ZEIT_FARBE = { morgen: '#f6c7a4', tag: '#a9d2e6', abend: '#e7a56e', nacht: '#0b0e2c' };
  LF.setZeit = function (z) {
    document.body.dataset.zeit = z;
    // Musik folgt der Tageszeit: Morgen = Tag, Tag = Rätsel (nur bei der Arbeit gesetzt), Abend und Nacht = Abend.
    if (LF.music) LF.music.scene(z === 'morgen' ? 'tag' : z === 'tag' ? 'raetsel' : 'abend');
    const m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', ZEIT_FARBE[z] || ZEIT_FARBE.tag);
  };

  // ---------- Geschichte ----------
  const story = $('storyDialog');
  story.addEventListener('cancel', (e) => e.preventDefault());

  // kicker: kleine Zeile über der Überschrift (Kapitelstart: „Kapitel 3“).
  function tell(title, text, options, pic, kicker) {
    const img = $('storyPic');
    img.hidden = !pic;
    if (pic) img.src = pic; else img.removeAttribute('src');
    img.classList.toggle('camp', !!pic && pic.indexOf('/lager_') !== -1); // Lagerbild: Bogen, Decke und Kerze liegen weiter unten als ein Haus
    story.classList.toggle('has-pic', !!pic);
    const kick = $('storyKicker');
    kick.hidden = !kicker;
    kick.textContent = kicker || '';
    $('storyTitle').textContent = title;
    $('storyText').textContent = text;
    const box = $('storyOptions');
    box.textContent = '';
    options.forEach((o) => {
      const b = document.createElement('button');
      // Eine einzige Antwort („Los geht’s“, „Weiter“) ist der grüne Hauptknopf; echte Entscheidungen bleiben Auswahlknöpfe.
      b.className = (o.primary || options.length === 1) ? 'primary' : 'choice';
      b.textContent = o.disabled ? o.label + ' (' + o.note + ')' : o.label;
      b.disabled = !!o.disabled;
      b.addEventListener('click', () => { LF.sound('tap'); o.pick(); });
      box.appendChild(b);
    });
    if (!story.open) story.showModal();
  }

  // Mehrere Bilder einer Geschichte nacheinander (Finale).
  function tellSteps(steps, i, done) {
    const st = steps[i];
    tell(st.title, st.text, [{ label: st.button, primary: true, pick: () => {
      if (i + 1 < steps.length) tellSteps(steps, i + 1, done);
      else { story.close(); if (done) done(); }
    } }], i === 0 ? isoAussenSrc(AUSSEN[D.LAST_CHAPTER]) : null);
  }

  function runEvent(ev, done) {
    // Kapitelstart (09.12.2026): Außenansicht des neuen Zuhauses als Bild, „Kapitel n“ als kleine Zeile darüber.
    // Das Bild zeigt das Zuhause des neuen Kapitels, also das Ziel des vorigen (Kapitel 3 „Die Wohnung“ = aussen_wohnung).
    const mi = /^k(\d)_intro$/.exec(ev.id || '');
    const pic = mi ? isoAussenSrc(AUSSEN[Number(mi[1]) - 1]) : null;
    const kicker = mi ? 'Kapitel ' + mi[1] : '';
    const title = mi ? ev.title.replace(/^Kapitel \d: /, '') : ev.title;
    tell(title, D.eventText(save, ev.text), D.eventOptions(save, ev).map((o) => ({
      label: o.label,
      disabled: o.need && !o.need(save),
      note: o.needText,
      pick: () => {
        D.pick(save, ev, o); // run, gesehen merken und eventDay setzen (08.12.2026)
        LF.clamp();
        LF.persist();
        render();
        tell(title, D.eventText(save, o.result), [{ label: 'Weiter', primary: true, pick: () => { story.close(); if (done) done(); } }], pic, kicker);
      },
    })), pic, kicker);
  }

  // Seit 08.12.2026: Geschichte, dann Firmen-Erlebnis, dann kleines Erlebnis (nur Kapitel 1).
  const dueEvent = () => D.morningEvent(save);

  // ---------- Szene: gemalte Ebenen (Bildwelt „Ein Licht mehr“, Bilder aus Higgsfield in img/) ----------
  // Maße in Pixeln der gemalten Bilder (1536 × 2752); im Spiel als Prozent gesetzt.
  const ART_W = 1536, ART_H = 2752;
  const FIGURES = 9;
  const DOGS = D.DOGS;
  // Look „Isometrisch“ (07.12.2026): Kapitel 1 ist umgestellt. Bilder in img/iso/, Lagerbilder 1744 × 2336 (3:4, ganz sichtbar).
  // Kapitel 2–5 nutzen bis zu ihrer Umstellung die alten Bilder; nie beide Looks im selben Bildschirm.
  const ISO_W = 1744, ISO_H = 2336;
  let AW = ART_W, AH = ART_H; // Maße des Bilds, an dem die Szene gerade gebaut wird
  const pctX = (x) => (x / AW * 100).toFixed(2) + '%';
  const pctY = (y) => (y / AH * 100).toFixed(2) + '%';
  const isoFigSrc = (look, level) => 'img/iso/figur_' + (look + 1) + '_' + level + '.webp';
  const isoDogSrc = (dog) => 'img/iso/hund_' + (dog + 1) + '.webp';
  const isoDogStandSrc = (dog) => 'img/iso/hund_' + (dog + 1) + '_steht.webp';
  // Kleidung in Stufen: 'alt' → 'sauber' (Kapitel 1) → 'fein' (Kapitel 3).
  const figSrc = (look, level) => 'img/figur_' + (look + 1) + '_' + level + '.webp';
  // Ab Kapitel 2 steht die Figur: sauber → fein → tasche → schirm (das höchste, das man besitzt).
  const standSrc = (look, level) => 'img/figur_' + (look + 1) + '_stehend_' + level + '.webp';
  // Echte Körpergröße der Figuren 1-9 in cm (aus ihren Prompts): stehend wird jede Figur danach skaliert, 170 cm = 1.
  const FIG_CM = [180, 168, 175, 165, 185, 160, 172, 170, 170];
  const standScale = () => (FIG_CM[save.look] || 170) / 170;
  const standLevel = () => (save.owned.schirm ? 'schirm' : save.owned.tasche ? 'tasche' : save.owned.fein ? 'fein' : 'sauber');
  const figLevel = () => (save.owned.fein ? 'fein' : save.owned.kleidung ? 'sauber' : 'alt');
  const dogSrc = (dog) => 'img/hund_' + (dog + 1) + '.webp';
  const lookIndex = () => Math.max(0, Math.min(FIGURES - 1, save.look | 0));
  const dogIndex = () => Math.max(0, Math.min(DOGS.length - 1, save.dog | 0));
  // Fehlt ein Bild, wird einmal still auf ein vorhandenes umgeschaltet.
  const fallback = (src) => ' onerror="this.onerror=null;this.src=\'' + src + '\'"';

  // Ein Licht, das per CSS flackert: Mitte und Durchmesser in Bildpixeln.
  const glow = (x, y, d, kind) =>
    '<i class="glow ' + kind + '" style="left:' + pctX(x) + ';top:' + pctY(y) + ';width:' + pctX(d) + '"></i>';

  function figImg(right, bottom, h, standing) {
    const look = lookIndex();
    const lvl = standing ? standLevel() : figLevel();
    const alt = standing ? figSrc(look, save.owned.fein ? 'fein' : 'sauber') : lvl === 'fein' ? figSrc(look, 'sauber') : figSrc(look, 'alt');
    return '<img class="fig" src="' + (standing ? standSrc(look, lvl) : figSrc(look, lvl)) + '" alt="" draggable="false"' + fallback(alt) +
      ' style="right:' + pctX(right) + ';bottom:' + pctY(bottom) + ';height:' + pctY(h) + '">';
  }
  function dogImg(left, bottom) {
    return '<img class="dog" src="' + dogSrc(dogIndex()) + '" alt="" draggable="false" style="left:' + pctX(left) + ';bottom:' + pctY(bottom) + ';height:' + pctY(DOGS[dogIndex()].h) + '">';
  }
  // Kapitel 1 im Look „Isometrisch“: Figur steht (alt, nach dem Kleiderkauf sauber), Hund liegt; Höhen nach echten Maßen.
  // Kleidungsstufe im Look „Isometrisch“: Kapitel 3 nach dem Kauf „Feine Kleidung“ die feine Fassung; Kapitel 4 mit Ledertasche; Kapitel 5 dazu der Stockschirm.
  // Eigene Funktionen, damit auch das Rätsel (LF.workFigure, 09.12.2026) dieselbe Figur zeigt wie das Lager.
  // Seit 09.12.2026 frei wählbar: die Figur trägt, was in save.wear steht (eine Stufe oder ein gekaufter Look), sonst die höchste gekaufte Stufe (D.worn).
  const isoLevel = () => D.worn(save);
  // Fehlt das Bild: bei einem Look die höchste gekaufte Stufe, bei einer Stufe die darunter.
  const isoLevelErsatz = (lvl) => (D.look(lvl) ? D.topStage(save) : lvl === 'schirm' ? 'tasche' : lvl === 'tasche' ? 'fein' : lvl === 'alt' ? 'alt' : 'sauber');
  // Looks haben eine höhere Leinwand (Mützen, Hüte) und manchmal eine breitere (Hutkrempe rechts), der Körper bleibt gleich groß:
  // [Faktor s, Überstand e] aus D.LOOK_S (tools/kleider_bauen.js), Stufen: [1, 0]. Höhe = Höhe des Standbilds × s; e (in Standbildhöhen)
  // wird mit negativem margin-right ausgeglichen, weil die Bilder mit „right“ hängen.
  const lookScale = (look, id) => { const t = D.LOOK_S[look + 1]; return (t && t[id]) || [1, 0]; };
  function isoFigImg(right, bottom, h) {
    const look = lookIndex();
    const lvl = isoLevel();
    const ersatz = isoLevelErsatz(lvl);
    const [s, e] = lookScale(look, lvl);
    const base = Math.round(h * standScale());
    return '<img class="fig" src="' + isoFigSrc(look, lvl) + '" alt="" draggable="false"' + fallback(isoFigSrc(look, ersatz)) +
      ' style="right:' + pctX(right) + ';bottom:' + pctY(bottom) + ';height:' + pctY(Math.round(base * s)) + (e ? ';margin-right:-' + pctX(e * base) : '') + '">';
  }
  // k: Maßstab des Bilds gegenüber dem Lager (Zimmer sind näher gezeigt).
  function isoDogImg(left, bottom, k) {
    const d = dogIndex();
    return '<img class="dog" src="' + isoDogSrc(d) + '" alt="" draggable="false"' + fallback(dogSrc(d)) +
      ' style="left:' + pctX(left) + ';bottom:' + pctY(bottom) + ';height:' + pctY(Math.round(DOGS[d].isoH * (k || 1))) + '">';
  }

  // ---------- Bewegung ohne KI (07.12.2026): Ebenen über dem Bild, nur CSS ----------
  // Wasser: Glitzern, nur innerhalb des Umrisses (Punkte in % des Bilds), fließt in Richtung dx/dy.
  const waterFx = (poly) => '<i class="water" style="clip-path:polygon(' + poly.map((p) => p[0] + '% ' + p[1] + '%').join(',') + ')"></i>';
  // Funken über einem Feuer: Mitte des Feuers in Bildpixeln.
  const sparksFx = (x, y) => '<i class="sparks" style="left:' + pctX(x) + ';top:' + pctY(y) + '"><b></b><b></b><b></b><b></b><b></b></i>';
  // Tagsüber ein Schmetterling, abends Glühwürmchen; Flugbahn im Bereich [links %, oben %, Breite %, Höhe %].
  const BUTTERFLY = '<svg viewBox="0 0 40 32" aria-hidden="true"><g class="w"><path d="M20 16C15 4 4 2 3 9s7 9 17 7z"/><path d="M20 16C14 22 6 28 9 30s9-5 11-14z"/></g>' +
    '<g class="w r"><path d="M20 16C25 4 36 2 37 9s-7 9-17 7z"/><path d="M20 16C26 22 34 28 31 30s-9-5-11-14z"/></g><path class="b" d="M20 9v15"/></svg>';
  const lifeFx = (area, eve) => {
    const box = 'left:' + area[0] + '%;top:' + area[1] + '%;width:' + area[2] + '%;height:' + area[3] + '%';
    return eve
      ? '<i class="flies" style="' + box + '"><b></b><b></b><b></b><b></b><b></b><b></b></i>'
      : '<i class="flight" style="' + box + '"><i class="butterfly">' + BUTTERFLY + '</i></i>';
  };

  // Lager unter der Brücke (Kapitel 1). Werte in Pixeln der Iso-Lagerbilder 1744 × 2336, gemessen am 07.12.2026 an lager_3.
  // water: Umriss des Flusses rechts in % (gemessen am Raster 10 %); life: Fläche über der Wiese für Schmetterling und Glühwürmchen.
  LF.ISO_BRIDGE = { candle: [296, 1250, 240], fire: [1190, 1270, 300], tent: [636, 1820, 300], phone: [1000, 1450, 100],
    sparks: [1190, 1235],
    water: [[97, 6], [100, 4], [100, 100], [43, 100], [52, 95], [62, 89], [70, 83], [78, 76], [85, 68], [91, 61], [95, 55], [97, 45], [98, 33], [92, 28], [88, 22], [91, 14]],
    life: [8, 52, 70, 38],
    fig: { right: 730, bottom: 600, h: 600 }, dog: { left: 1040, bottom: 636 },
    // Orte, zu denen die Figur geht (Fußpunkt in Bildpixeln, gemessen am Raster von lager_3), und was sie dort tut.
    // ripple: Kreise im Wasser, wo der Stein landet; steam: Dampf über dem Becher.
    spots: { feuer: [1020, 1560], kiste: [660, 1530], zelt: [727, 1940], fluss: [1360, 1595] },
    // Wo sich der Hund an jedem Ort hinlegt (Fußpunkt-Mitte in Bildpixeln).
    dogSpots: { feuer: [1190, 1610], kiste: [840, 1580], zelt: [900, 1830], fluss: [1230, 1660] },
    ripple: [1560, 1680], steam: [508, 1300] };
  function bridgeScene() {
    const o = save.owned;
    const eve = save.phase === 'abend';
    const stage = o.zelt ? 3 : o.schlafsack ? 2 : 1;
    const B = LF.ISO_BRIDGE;
    AW = ISO_W; AH = ISO_H;
    let s = '<div class="stage iso">' +
      '<img class="bg" src="img/iso/lager_' + stage + '.jpg" alt="" draggable="false">';
    s += waterFx(B.water);
    s += glow(B.candle[0], B.candle[1], B.candle[2], 'candle');
    if (stage >= 2) s += glow(B.fire[0], B.fire[1], B.fire[2], 'fire') + sparksFx(B.sparks[0], B.sparks[1]);
    if (stage === 3) s += glow(B.tent[0], B.tent[1], B.tent[2], 'tent');
    // Figur steht auf der Wiese vor dem Lager; der Hund liegt rechts neben ihr vor der Feuertonne.
    s += isoFigImg(B.fig.right, B.fig.bottom, B.fig.h);
    if (save.flags.hund) s += isoDogImg(B.dog.left, B.dog.bottom);
    if (o.handy) s += glow(B.phone[0], B.phone[1], B.phone[2], 'phone');
    // Ebenen für das, was die Figur tut: Kreise im Wasser, Dampf über dem Becher, Herz über dem Hund.
    s += '<i class="ripple" style="left:' + pctX(B.ripple[0]) + ';top:' + pctY(B.ripple[1]) + '"></i>' +
      '<i class="steam" style="left:' + pctX(B.steam[0]) + ';top:' + pctY(B.steam[1]) + '"><b></b><b></b><b></b></i>';
    if (save.flags.hund) s += '<i class="heart" style="left:' + pctX(B.dog.left + 90) + ';top:' + pctY(ISO_H - B.dog.bottom - 260) + '">♥</i>';
    s += lifeFx(B.life, eve);
    s += '</div><div class="tint ' + (eve ? 'eve' : 'morn') + '"></div>';
    AW = ART_W; AH = ART_H;
    return s;
  }

  // ---------- Figur geht im Lager umher (07.12.2026, Spieler: „figur und hund sollen herumgehen und … mit den gegenständen interagieren“) ----------
  // Die Figur geht zu einem Ort, tut dort etwas und kommt zurück. Bewegung über die CSS-Eigenschaft translate,
  // damit das Atmen (transform) weiterläuft. Bei jedem Neuzeichnen der Szene beginnt alles von vorn.
  let wanderRun = 0;
  // Figur und Kleidung mit Schrittbildern ("<Nummer>_<Stufe>").
  // Seit 07.12.2026 alle 9 Figuren in alt und sauber (Spieler „Ja, übertragen“); fehlt ein Bild, geht die Figur wie früher ohne Schritte.
  // Seit 10.12.2026 auch Strickmütze und Regenmantel (die einzigen Looks, die es in Kapitel 1 und 2 gibt, wo gegangen wird).
  const STEP_FRAMES = [1, 2, 3, 4, 5, 6, 7, 8, 9].flatMap((n) => [n + '_alt', n + '_sauber', n + '_muetze', n + '_regen']);
  function startWander(scene, cfg) {
    const run = ++wanderRun;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const stage = scene.querySelector('.stage.iso');
    const fig = stage && stage.querySelector('.fig');
    if (!fig) return;
    const B = cfg || LF.ISO_BRIDGE;
    const alive = () => run === wanderRun && fig.isConnected;
    const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
    let pos = [0, 0]; // Versatz in Bildpixeln gegenüber dem Platz zu Hause
    // Fußpunkt zu Hause in Bildpixeln, aus der Lage im Bild gemessen.
    const home = () => {
      const k = ISO_W / stage.clientWidth;
      return [(fig.offsetLeft + fig.offsetWidth / 2) * k, (fig.offsetTop + fig.offsetHeight) * k];
    };
    const flash = (sel, ms) => {
      const el = stage.querySelector(sel);
      if (!el) return;
      el.classList.remove('on'); void el.offsetWidth; el.classList.add('on');
      setTimeout(() => el.classList.remove('on'), ms);
    };
    const px = (p) => { const k = stage.clientWidth / ISO_W; return (p[0] * k).toFixed(1) + 'px ' + (p[1] * k).toFixed(1) + 'px'; };
    // Echte Schritte (Test 07.12.2026, Spieler „b als test“): gibt es Schrittbilder zur Figur und Kleidung
    // (img/iso/figur_<n>_<stufe>_geht_a|b.webp, gleiche Größe und Fußpunkt wie das Standbild), wechselt das Bild beim Gehen
    // Stand → Schritt A → Stand → Schritt B. Das Bild schaut nach links; nach rechts gehend wird es gespiegelt.
    const standSrcNow = fig.getAttribute('src');
    const mr0 = fig.style.marginRight; // Looks: negativer Rand für den Überstand (isoFigImg), beim Gehen erhalten
    const stepKey = (standSrcNow.match(/figur_(\d+)_(\w+)\.webp$/) || []).slice(1).join('_');
    const steps = STEP_FRAMES.indexOf(stepKey) >= 0 ? ['a', 'b'].map((k) => { const im = new Image(); im.src = standSrcNow.replace('.webp', '_geht_' + k + '.webp'); return im; }) : null;
    async function walkTo(target) {
      const h = home();
      const to = target ? [target[0] - h[0], target[1] - h[1]] : [0, 0];
      const dist = Math.hypot(to[0] - pos[0], to[1] - pos[1]);
      if (dist < 5) return;
      fig.classList.add('walking');
      let stepTimer = 0;
      if (steps && steps.every((im) => im.complete && im.naturalWidth)) {
        fig.classList.add('stepping');
        fig.style.scale = to[0] > pos[0] + 5 ? '-1 1' : '';
        // Schrittbilder sind breiter als das Standbild (gleiche Höhe): die Figur hängt rechts an „right“,
        // darum den Breitenunterschied halb als Rand ausgleichen, damit die Mitte der Füße bleibt.
        const w0 = fig.offsetWidth, hgt = fig.offsetHeight;
        const frames = [steps[0], null, steps[1], null].map((im) => ({
          src: im ? im.src : standSrcNow,
          mr: im ? 'calc(' + (mr0 || '0px') + ' + ' + ((w0 - hgt * im.naturalWidth / im.naturalHeight) / 2).toFixed(1) + 'px)' : mr0,
        }));
        let n = 0;
        const show = () => { fig.src = frames[n].src; fig.style.marginRight = frames[n].mr; };
        show();
        stepTimer = setInterval(() => { n = (n + 1) % 4; show(); }, 170);
      }
      const anim = fig.animate([{ translate: px(pos) }, { translate: px(to) }],
        { duration: dist / 0.26, easing: 'linear', fill: 'forwards' });
      await anim.finished.catch(() => {});
      if (stepTimer) { clearInterval(stepTimer); fig.src = standSrcNow; fig.style.marginRight = mr0; fig.classList.remove('stepping'); if (!target) fig.style.scale = ''; }
      fig.classList.remove('walking');
      pos = to;
    }
    // Der Hund folgt: steht auf (stehendes Bild), geht zu seinem Platz neben dem Ziel und legt sich dort hin.
    // Das Bild schaut nach links; nach rechts gehend wird es gespiegelt. Fehlt das stehende Bild, bleibt er liegen.
    const dog = stage.querySelector('.dog');
    const dogLie = dog && { src: dog.getAttribute('src'), h: dog.style.height };
    const dogStand = dog && new Image();
    // Schrittbilder img/iso/hund_<n>_geht_a|b.webp (gleiche Höhe und Fußlinie wie das stehende Bild); fehlen sie, gleitet der Hund wie früher.
    const dogSteps = dog ? ['a', 'b'].map((k) => { const im = new Image(); im.src = isoDogStandSrc(dogIndex()).replace('_steht.webp', '_geht_' + k + '.webp'); return im; }) : [];
    let dogReady = false, dogPos = [0, 0], dogHome = null, dogBusy = Promise.resolve();
    if (dog) {
      const d = dogIndex();
      dogStand.onload = () => { dogReady = true; };
      dogStand.src = isoDogStandSrc(d);
      dogLie.standH = ((DOGS[d].isoStandH || DOGS[d].isoH * 1.3) / ISO_H * 100).toFixed(2) + '%';
    }
    const setDog = (standing) => {
      const w0 = dog.offsetWidth;
      dog.src = standing ? dogStand.src : dogLie.src;
      dog.style.height = standing ? dogLie.standH : dogLie.h;
      // Mitte der Füße bleibt, wo sie war.
      const w1 = standing ? dog.offsetHeight * dogStand.naturalWidth / dogStand.naturalHeight : w0;
      dog.style.marginLeft = standing ? ((w0 - w1) / 2).toFixed(1) + 'px' : '';
    };
    function dogTo(target, delay) {
      if (!dog || !dogReady) return Promise.resolve();
      dogBusy = dogBusy.then(async () => {
        await wait(delay);
        if (!alive()) return;
        if (!dogHome) { const k = ISO_W / stage.clientWidth; dogHome = [(dog.offsetLeft + dog.offsetWidth / 2) * k, (dog.offsetTop + dog.offsetHeight) * k]; }
        const to = target ? [target[0] - dogHome[0], target[1] - dogHome[1]] : [0, 0];
        const dist = Math.hypot(to[0] - dogPos[0], to[1] - dogPos[1]);
        if (dist < 5) return;
        setDog(true);
        dog.style.scale = to[0] > dogPos[0] ? '-1 1' : '';
        dog.classList.add('walking');
        // Trab (seit 07.12.2026): gibt es Schrittbilder, wechselt das Bild Stehen → A → Stehen → B, etwas schneller als bei der Figur.
        let dogTimer = 0;
        const m0 = dog.style.marginLeft;
        if (dogSteps.every((im) => im.complete && im.naturalWidth)) {
          dog.classList.add('stepping');
          const ws = dog.offsetWidth, hs = dog.offsetHeight, ml = parseFloat(m0) || 0;
          const frames = [dogSteps[0], null, dogSteps[1], null].map((im) => ({
            src: im ? im.src : dogStand.src,
            ml: im ? (ml + (ws - hs * im.naturalWidth / im.naturalHeight) / 2).toFixed(1) + 'px' : m0,
          }));
          let n = 0;
          const show = () => { dog.src = frames[n].src; dog.style.marginLeft = frames[n].ml; };
          show();
          dogTimer = setInterval(() => { n = (n + 1) % 4; show(); }, 130);
        }
        await dog.animate([{ translate: px(dogPos) }, { translate: px(to) }],
          { duration: dist / 0.3, easing: 'linear', fill: 'forwards' }).finished.catch(() => {});
        if (dogTimer) { clearInterval(dogTimer); dog.src = dogStand.src; dog.style.marginLeft = m0; dog.classList.remove('stepping'); }
        dog.classList.remove('walking');
        dogPos = to;
        await wait(400);
        if (!alive()) return;
        setDog(false);
        if (!target) dog.style.scale = '';
      });
      return dogBusy;
    }
    // Was die Figur an jedem Ort tut.
    const acts = {
      feuer: async () => { fig.classList.add('warm'); flash('.sparks', 3500); await wait(4200); fig.classList.remove('warm'); },
      kiste: async () => { flash('.steam', 4500); await wait(4500); },
      fluss: async () => { fig.classList.add('throw'); await wait(500); fig.classList.remove('throw'); await wait(700); flash('.ripple', 2600); await wait(3000); },
      // Zuhause ab Kapitel 2 (08.12.2026): am Fenster hinausschauen, am Bett ausruhen, an der Kochplatte kochen, an der Lampe lesen, kurz zur Tür hinaus.
      fenster: async () => { await wait(3800); },
      bett: async () => { await wait(4200); },
      kochen: async () => { flash('.steam', 4500); await wait(4500); },
      lampe: async () => { flash('.glow.lamp', 3500); await wait(3500); },
      tuer: async () => {
        await fig.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
        await wait(4000);
        if (alive()) await fig.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
      },
      zelt: async () => {
        await fig.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
        await wait(5000);
        if (alive()) await fig.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 600, fill: 'forwards' }).finished.catch(() => {});
      },
    };
    let places;
    if (cfg) places = cfg.places.slice();
    else {
      places = Object.keys(B.spots).filter((p) => p !== 'zelt' || stage.querySelector('.glow.tent'));
      if (!stage.querySelector('.sparks')) places.splice(places.indexOf('feuer'), 1);
    }
    (async () => {
      await wait(2500);
      let last = '';
      while (alive()) {
        // Nur wenn die Szene zu sehen ist, sonst kurz warten.
        if (document.hidden || !scene.offsetParent || !LF.sceneSeen()) { await wait(2000); continue; }
        const choice = places.filter((p) => p !== last);
        const p = choice[Math.floor(Math.random() * choice.length)];
        last = p;
        dogTo(B.dogSpots[p], 700);
        await walkTo(B.spots[p]);
        if (!alive()) return;
        await acts[p]();
        if (!alive()) return;
        dogTo(null, 500);
        await walkTo(null);
        await dogBusy;
        if (!alive()) return;
        // Zu Hause: manchmal den Hund streicheln.
        if (stage.querySelector('.heart') && Math.random() < 0.5) { await wait(800); flash('.heart', 2200); stage.querySelector('.dog').classList.add('wag'); await wait(2200); stage.querySelector('.dog') && stage.querySelector('.dog').classList.remove('wag'); }
        await wait(3000 + Math.random() * 4000);
      }
    })();
  }

  // ---------- Zuhause ab Kapitel 2: eine Szene je Kapitel und Einrichtungsstufe ----------
  // Stufe = Zahl der gekauften Einrichtungsdinge des Kapitels (0 = leer). Alle Werte in Pixeln des Bilds 1536 × 2752.
  // glows: [x, y, Durchmesser, Art], Art 'candle' | 'fire' | 'tent' | 'lamp' | 'phone'.
  //   'phone' erscheint nur mit Handy und liegt über Figur und Hund; alle anderen Lichter liegen hinter der Figur.
  // fig: Abstand rechts, Abstand unten, Höhe der sitzenden Figur (Kapitel 1). stand: dasselbe für die stehende Figur (ab Kapitel 2),
  //   vorläufig: gleiche Lage, 1,6-fache Höhe; am Bild abstimmen. dog: Abstand links, Abstand unten (Höhe je Hund steht in DOGS).
  // Alle 21 Bilder sind echt (05.12.2026); Lichter und Plätze von Figur und Hund am Handy (375×812) geprüft.
  // Quellen und Prompts: higgsfield/bilder/spiel/, higgsfield/prompts/ (Katalog in der Akte).
  const HOME_SCENES = {
    2: [ // Bruchbude: zimmer_1 leer … zimmer_6 mit Bett, Tisch, Stehlampe, Vorhängen, Lichterkette
      { bg: 'img/zimmer_1.jpg', glows: [[609, 1462, 340, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/zimmer_2.jpg', glows: [[609, 1462, 340, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/zimmer_3.jpg', glows: [[609, 1462, 340, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 90, bottom: 400, h: 640 }, stand: { right: 90, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/zimmer_4.jpg', glows: [[609, 1462, 340, 'candle'], [170, 1290, 420, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 90, bottom: 400, h: 640 }, stand: { right: 90, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/zimmer_5.jpg', glows: [[609, 1462, 340, 'candle'], [170, 1290, 420, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 90, bottom: 400, h: 640 }, stand: { right: 90, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/zimmer_6.jpg', glows: [[609, 1462, 340, 'candle'], [170, 1290, 420, 'lamp'], [1150, 760, 320, 'lamp'], [1420, 960, 280, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 90, bottom: 400, h: 640 }, stand: { right: 90, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
    ],
    3: [ // Wohnung: wohnung_1 leer … wohnung_5 mit Sofa, Bücherregal, Esstisch mit Lampe, Pflanzen und Bildern
      { bg: 'img/wohnung_1.jpg', glows: [[615, 1440, 320, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/wohnung_2.jpg', glows: [[615, 1440, 320, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/wohnung_3.jpg', glows: [[615, 1440, 320, 'candle'], [282, 1840, 260, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/wohnung_4.jpg', glows: [[615, 1440, 320, 'candle'], [282, 1840, 260, 'lamp'], [784, 1146, 380, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 60, bottom: 380, h: 640 }, stand: { right: 60, bottom: 380, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/wohnung_5.jpg', glows: [[615, 1440, 320, 'candle'], [282, 1840, 260, 'lamp'], [784, 1146, 380, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 60, bottom: 380, h: 640 }, stand: { right: 60, bottom: 380, h: 1150 }, dog: { left: 380, bottom: 250 } },
    ],
    4: [ // Haus: haus_1 leer … haus_5 mit Kaminfeuer, Ohrensessel und Teppich, Bücherwand, Laternen im Garten
      { bg: 'img/haus_1.jpg', glows: [[463, 1520, 320, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/haus_2.jpg', glows: [[463, 1520, 320, 'candle'], [1170, 1625, 460, 'fire'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/haus_3.jpg', glows: [[463, 1520, 320, 'candle'], [1170, 1625, 460, 'fire'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/haus_4.jpg', glows: [[463, 1520, 320, 'candle'], [1170, 1625, 460, 'fire'], [965, 1028, 220, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
      { bg: 'img/haus_5.jpg', glows: [[463, 1520, 320, 'candle'], [1170, 1625, 460, 'fire'], [965, 1028, 220, 'lamp'], [121, 1236, 130, 'candle'], [283, 1157, 130, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 150, bottom: 400, h: 640 }, stand: { right: 150, bottom: 400, h: 1150 }, dog: { left: 380, bottom: 250 } },
    ],
    5: [ // Villa: villa_1 leer … villa_5 mit Kronleuchter, Flügel, Lichtern auf der Terrasse, Fest mit Kerzen
      { bg: 'img/villa_1.jpg', glows: [[432, 1797, 300, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 170, bottom: 380, h: 580 }, stand: { right: 170, bottom: 380, h: 1040 }, dog: { left: 420, bottom: 240 } },
      { bg: 'img/villa_2.jpg', glows: [[432, 1797, 300, 'candle'], [1271, 717, 520, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 170, bottom: 380, h: 580 }, stand: { right: 170, bottom: 380, h: 1040 }, dog: { left: 420, bottom: 240 } },
      { bg: 'img/villa_3.jpg', glows: [[432, 1797, 300, 'candle'], [1271, 717, 520, 'lamp'], [1060, 2050, 110, 'phone']], fig: { right: 170, bottom: 380, h: 580 }, stand: { right: 170, bottom: 380, h: 1040 }, dog: { left: 420, bottom: 240 } },
      { bg: 'img/villa_4.jpg', glows: [[432, 1797, 300, 'candle'], [1271, 717, 520, 'lamp'], [770, 1720, 300, 'candle'], [300, 1860, 260, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 170, bottom: 380, h: 580 }, stand: { right: 170, bottom: 380, h: 1040 }, dog: { left: 420, bottom: 240 } },
      { bg: 'img/villa_5.jpg', glows: [[432, 1797, 300, 'candle'], [1271, 717, 520, 'lamp'], [770, 1720, 300, 'candle'], [300, 1860, 260, 'candle'], [1200, 1000, 520, 'lamp'], [1276, 1600, 320, 'candle'], [1060, 2050, 110, 'phone']], fig: { right: 170, bottom: 380, h: 580 }, stand: { right: 170, bottom: 380, h: 1040 }, dog: { left: 420, bottom: 240 } },
    ],
  };
  LF.HOME_SCENES = HOME_SCENES;

  // ---------- Außenansicht ab Kapitel 2 ----------
  // Häuser von außen: Ort je Zuhause (Kapitel 2 bis 5); Ziel von Kapitel c ist das Zuhause von Kapitel c + 1.
  const AUSSEN = { 1: 'bruchbude', 2: 'wohnung', 3: 'haus', 4: 'villa', 5: 'lichthaus' };
  const aussenSrc = (ort) => 'img/aussen_' + ort + '.jpg';
  // Seit Kapitel 5 (07.12.2026) gibt es alle Außenbilder im Look „Isometrisch“; Geschichten und Finale zeigen diese.
  const isoAussenSrc = (ort) => 'img/iso/aussen_' + ort + '.jpg';
  // Je Zuhause: bg, top (erste sichtbare Bildzeile; sichtbar sind 2048 Zeilen), glows (Licht am Fenster) und car: Abstand links, Abstand unten, Höhe des Fahrzeugs.
  // Werte in Pixeln des Bilds 1536 × 2752, am 06.12.2026 an den echten Außenbildern gemessen (Lichthaus und Fahrzeughöhe noch offen).
  const OUTSIDE_SCENES = {
    2: { bg: aussenSrc('bruchbude'), top: 480, glows: [[883, 922, 300, 'candle']], car: { left: 120, bottom: 242, h: 380 } },
    3: { bg: aussenSrc('wohnung'), top: 480, glows: [[993, 1236, 240, 'candle']], car: { left: 120, bottom: 242, h: 380 } },
    4: { bg: aussenSrc('haus'), top: 600, glows: [[824, 1859, 260, 'candle'], [746, 1697, 360, 'lamp']], car: { left: 120, bottom: 160, h: 380 } },
    5: { bg: aussenSrc('villa'), top: 500, glows: [[1037, 1510, 280, 'candle'], [1088, 1318, 380, 'lamp']], car: { left: 120, bottom: 250, h: 380 } },
  };
  LF.OUTSIDE_SCENES = OUTSIDE_SCENES;
  // Höhe je Fahrzeug im Verhältnis zum alten Auto (h oben), nach echten Maßen: Fahrrad etwa 1,05 m, altes Auto 1,5 m hoch; das schöne Auto ist flacher und länger (06.12.2026).
  const VEH_SCALE = { fahrrad: 0.7, auto_alt: 1, auto_neu: 0.91 };

  function outsideScene() {
    const ch = Math.max(2, Math.min(5, chapterNo()));
    if (ISO_OUTSIDE[ch]) return isoOutsideScene(ISO_OUTSIDE[ch]);
    const sc = OUTSIDE_SCENES[ch];
    const eve = save.phase === 'abend';
    let s = '<div class="stage" style="transform:translateY(-' + ((sc.top || 624) / ART_H * 100).toFixed(2) + '%)">' +
      '<img class="bg" src="' + sc.bg + '" alt="" draggable="false"' + fallback('img/zimmer_1.jpg') + '>';
    sc.glows.forEach((g) => { s += glow(g[0], g[1], g[2], g[3]); });
    const car = D.vehicle(save);
    if (car) {
      s += '<img class="car" src="img/fahrzeug_' + car.id + '.webp" alt="" draggable="false" onerror="this.remove()"' +
        ' style="left:' + pctX(sc.car.left) + ';bottom:' + pctY(sc.car.bottom) + ';height:' + pctY(sc.car.h * (VEH_SCALE[car.id] || 1)) + '">';
    }
    s += '</div><div class="tint ' + (eve ? 'eve' : 'morn') + '"></div>';
    return s;
  }

  // Umschalter Drinnen / Draußen (nur ab Kapitel 2).
  function sceneToggle() {
    const out = !!save.outside;
    return '<div class="scene-toggle" role="group" aria-label="Ansicht">' +
      '<button data-view="in" class="' + (out ? '' : 'on') + '" aria-pressed="' + !out + '">Drinnen</button>' +
      '<button data-view="out" class="' + (out ? 'on' : '') + '" aria-pressed="' + out + '">Draußen</button></div>';
  }
  // Szene aus dem Bild gescrollt: alle Bewegungen anhalten, damit das Scrollen flüssig bleibt (CSS .scene.off).
  let sceneSeen = true;
  if ('IntersectionObserver' in window) {
    new IntersectionObserver((es) => {
      sceneSeen = es[es.length - 1].isIntersecting;
      $('scene').classList.toggle('off', !sceneSeen);
    }).observe($('scene'));
  }
  LF.sceneSeen = () => sceneSeen;
  $('scene').addEventListener('click', (e) => {
    const b = e.target.closest('[data-view]');
    if (!b) return;
    const out = b.dataset.view === 'out';
    if (!!save.outside === out) return;
    save.outside = out;
    LF.persist();
    LF.sound('tap');
    render();
  });

  // Kapitel im Look „Isometrisch“ (Kapitel 2 und 3 seit 07.12.2026): Bild 1744 × 2336 ganz, Werte in dessen Pixeln.
  // glows wie oben; fig: Abstand rechts, Abstand unten, Höhe für 170 cm (wird mit standScale skaliert); dog: Abstand links, unten.
  const ISO_HOME = {
    // Bruchbude: Kerzenglas auf dem Fenstersims oben links; Figur und Hund auf dem Flickenteppich (gemessen an zimmer_1).
    // Ab Stufe 4 leuchtet die Stehlampe unten links (Schirm bei 131/1541).
    2: [1, 2, 3, 4, 5, 6].map((n) => ({ bg: 'img/iso/zimmer_' + n + '.jpg',
      glows: [[252, 804, 220, 'candle']].concat(n >= 4 ? [[131, 1541, 280, 'lamp']] : [],
           // Stufe 6: Lichterkette hoch an Rück- und Seitenwand (Lämpchen von 590/95 bis 1660/410).
           n >= 6 ? [[760, 140, 240, 'lamp'], [1110, 250, 260, 'lamp'], [1480, 370, 260, 'lamp']] : [], [[890, 1480, 110, 'phone']]),
      fig: { right: 840, bottom: 494, h: 760 }, dog: { left: 930, bottom: 470, k: 1.27 } })),
    // Wohnung (07.12.2026): Kerzenglas auf dem Fenstersims (560/790); ab Stufe 3 Tischlampe auf dem Regal (854/300),
    // ab Stufe 4 Bogenlampe über dem Esstisch (260/1530). Figur auf dem runden Teppich; Sofa unten rechts, Esstisch unten links.
    3: [1, 2, 3, 4, 5].map((n) => ({ bg: 'img/iso/wohnung_' + n + '.jpg',
      glows: [[560, 790, 220, 'candle']].concat(n >= 3 ? [[854, 300, 260, 'lamp']] : [], n >= 4 ? [[260, 1530, 280, 'lamp']] : [], [[890, 1480, 110, 'phone']]),
      fig: { right: 840, bottom: 494, h: 760 }, dog: { left: 930, bottom: 470, k: 1.27 } })),
    // Haus (07.12.2026): Kerzenglas auf dem Fenstersims (229/946); ab Stufe 2 Kaminfeuer (1440/880), ab Stufe 4 Leselampe (1003/523), ab Stufe 5 drei Laternen im Garten hinter dem Fenster.
    // Sessel und Teppich (Stufe 3) stehen zur Mitte hin; Figur darum auf dem Teppich rechts neben dem Sessel, Hund davor.
    4: [1, 2, 3, 4, 5].map((n) => ({ bg: 'img/iso/haus_' + n + '.jpg',
      glows: [[229, 946, 220, 'candle']].concat(n >= 2 ? [[1440, 880, 300, 'fire']] : [], n >= 4 ? [[1003, 523, 260, 'lamp']] : [], n >= 5 ? [[147, 673, 110, 'candle'], [357, 545, 110, 'candle'], [503, 520, 110, 'candle']] : [], [[1450, 1530, 110, 'phone']]),
      fig: { right: 280, bottom: 440, h: 760 }, dog: { left: 860, bottom: 300, k: 1.27 } })),
    // Villa (07.12.2026): Kerzenglas auf dem linken Fenstersims (197/846); ab Stufe 2 Kronleuchter (1119/450);
    // ab Stufe 4 zwei Laternen auf der Terrasse hinter der Glastür (1495/762, 1615/820).
    // Die Halle ist größer gezeigt (Teppich 300 cm ≈ 1100 px): Figur 640 statt 760 hoch, rechts auf dem runden Teppich, Hund davor.
    5: [1, 2, 3, 4, 5].map((n) => ({ bg: 'img/iso/villa_' + n + '.jpg',
      glows: [[197, 846, 220, 'candle']].concat(n >= 2 ? [[1119, 450, 340, 'lamp']] : [],
           n >= 4 ? [[1495, 762, 110, 'candle'], [1615, 820, 110, 'candle']] : [],
           // Stufe 5: Lichterkette unter den Simsen an der Rückwand (Birnen von 20/1065 bis 1000/675) und drei Kerzengläser auf dem Flügel.
           n >= 5 ? [[170, 1030, 220, 'lamp'], [480, 890, 220, 'lamp'], [800, 770, 220, 'lamp'], [725, 875, 120, 'candle'], [810, 895, 120, 'candle'], [897, 915, 120, 'candle']] : [], [[1250, 1443, 110, 'phone']]),
      fig: { right: 484, bottom: 586, h: 640 }, dog: { left: 700, bottom: 420, k: 1.07 } })),
  };
  LF.ISO_HOME = ISO_HOME;
  // Figur geht auch zu Hause umher (Spieler 08.12.2026: „Level 2 bewegt sich die Figur nicht.“).
  // Fußpunkte in Bildpixeln (1744 × 2336), gemessen an iso/zimmer_6; jeder Ort erst ab der Einrichtungsstufe, die ihn zeigt
  // (from = Zahl der gekauften Dinge: 1 Bett, 2 Tisch und Kochplatte, 3 Stehlampe). steam: Dampf über dem Topf.
  const ISO_WANDER = {
    2: {
      spots: { fenster: [620, 1380], bett: [1010, 1440], tuer: [1470, 1540], kochen: [600, 1380], lampe: [300, 1790] },
      dogSpots: { fenster: [820, 1470], bett: [1200, 1500], tuer: [1290, 1640], kochen: [820, 1470], lampe: [470, 1900] },
      from: { fenster: 0, tuer: 0, bett: 1, kochen: 2, lampe: 3 },
      steam: [350, 930],
    },
  };
  function wanderCfg(ch) {
    const W = ISO_WANDER[ch];
    if (!W) return null;
    const stage = D.homeStage(save);
    const places = Object.keys(W.from).filter((p) => stage >= W.from[p] && !(p === 'fenster' && stage >= W.from.kochen));
    return { spots: W.spots, dogSpots: W.dogSpots, places: places };
  }
  const ISO_OUTSIDE = {
    2: { bg: 'img/iso/aussen_bruchbude.jpg', glows: [[775, 577, 200, 'candle']], car: { left: 170, bottom: 220, h: 360 } },
    3: { bg: 'img/iso/aussen_wohnung.jpg', glows: [[1216, 1134, 200, 'candle']], car: { left: 170, bottom: 220, h: 360 } },
    // Haus (07.12.2026): Kerzenglas im rechten Erdgeschossfenster; Fahrzeug auf der Kiesauffahrt unten links.
    4: { bg: 'img/iso/aussen_haus.jpg', glows: [[1089, 1256, 200, 'candle']], car: { left: 120, bottom: 300, h: 360, k: { auto_alt: 1.25 } } },
    // Villa (07.12.2026): Kerzenglas im rechten Erdgeschossfenster (902/1242); Fahrzeug auf der Kiesauffahrt unten links.
    5: { bg: 'img/iso/aussen_villa.jpg', glows: [[902, 1242, 200, 'candle']], car: { left: 100, bottom: 420, h: 360, k: { auto_alt: 1.25, auto_neu: 1.4 } } },
  };
  LF.ISO_OUTSIDE = ISO_OUTSIDE;

  function isoHomeScene(sc) {
    const eve = save.phase === 'abend';
    AW = ISO_W; AH = ISO_H;
    let s = '<div class="stage iso"><img class="bg" src="' + sc.bg + '" alt="" draggable="false">';
    const front = [];
    sc.glows.forEach((g) => {
      if (g[3] === 'phone') { if (save.owned.handy) front.push(g); return; }
      s += glow(g[0], g[1], g[2], g[3]);
    });
    const W = ISO_WANDER[chapterNo()];
    if (W && W.steam && D.homeStage(save) >= W.from.kochen) s += '<i class="steam" style="left:' + pctX(W.steam[0]) + ';top:' + pctY(W.steam[1]) + '"><b></b><b></b><b></b></i>';
    s += isoFigImg(sc.fig.right, sc.fig.bottom, sc.fig.h);
    if (save.flags.hund) s += isoDogImg(sc.dog.left, sc.dog.bottom, sc.dog.k);
    front.forEach((g) => { s += glow(g[0], g[1], g[2], g[3]); });
    s += '</div><div class="tint ' + (eve ? 'eve' : 'morn') + '"></div>';
    AW = ART_W; AH = ART_H;
    return s;
  }
  function isoOutsideScene(sc) {
    const eve = save.phase === 'abend';
    AW = ISO_W; AH = ISO_H;
    let s = '<div class="stage iso"><img class="bg" src="' + sc.bg + '" alt="" draggable="false">';
    sc.glows.forEach((g) => { s += glow(g[0], g[1], g[2], g[3]); });
    const car = D.vehicle(save);
    if (car) {
      s += '<img class="car" src="img/iso/fahrzeug_' + car.id + '.webp" alt="" draggable="false" onerror="this.remove()"' +
        ' style="left:' + pctX(sc.car.left) + ';bottom:' + pctY(sc.car.bottom) + ';height:' + pctY(sc.car.h * ((sc.car.k || {})[car.id] || 1)) + '">';
    }
    s += '</div><div class="tint ' + (eve ? 'eve' : 'morn') + '"></div>';
    AW = ART_W; AH = ART_H;
    return s;
  }

  function homeScene() {
    const ch = Math.max(2, Math.min(5, chapterNo()));
    if (ISO_HOME[ch]) return isoHomeScene(ISO_HOME[ch][Math.min(ISO_HOME[ch].length - 1, D.homeStage(save))]);
    const list = HOME_SCENES[ch];
    const sc = list[Math.min(list.length - 1, D.homeStage(save))];
    const eve = save.phase === 'abend';
    let s = '<div class="stage">' +
      '<img class="bg" src="' + sc.bg + '" alt="" draggable="false"' + fallback('img/zimmer_1.jpg') + '>';
    const front = [];
    sc.glows.forEach((g) => {
      if (g[3] === 'phone') { if (save.owned.handy) front.push(g); return; }
      s += glow(g[0], g[1], g[2], g[3]);
    });
    s += figImg(sc.stand.right, sc.stand.bottom, Math.round(sc.stand.h * standScale()), true);
    if (save.flags.hund) s += dogImg(sc.dog.left, sc.dog.bottom);
    front.forEach((g) => { s += glow(g[0], g[1], g[2], g[3]); });
    s += '</div><div class="tint ' + (eve ? 'eve' : 'morn') + '"></div>';
    return s;
  }

  // ---------- Für das Rätsel und das Siegfenster (09.12.2026: „Rätsel-Bildschirm in die Welt holen“) ----------
  // Hintergrund: die Szene, die das Lager gerade zeigt, als winziges weiches Bild (tools/hintergruende_bauen.js).
  LF.puzzleBg = function () {
    const ch = chapterNo();
    let name = 'lager_' + (save.owned.zelt ? 3 : save.owned.schlafsack ? 2 : 1);
    if (ch >= 2) {
      const list = ISO_HOME[Math.max(2, Math.min(5, ch))];
      name = list[Math.min(list.length - 1, D.homeStage(save))].bg.replace(/^img\/iso\//, '').replace(/\.jpg$/, '');
    }
    return 'img/iso/bg_' + name + '.jpg';
  };
  // Figur und Hund wie im Lager (gleiche Kleidung, Hund erst nach dem Hund-Ereignis). dogRatio: Hundehöhe im Verhältnis zur Figur,
  // wie im Lager (Figur 600 px = 170 cm, Hund isoStandH px); scale: Körpergröße der Figur im Verhältnis zu 170 cm.
  LF.workFigure = function () {
    const look = lookIndex();
    const lvl = isoLevel();
    const d = dogIndex();
    const [s, e] = lookScale(look, lvl);   // Looks haben eine höhere Leinwand: Körper bleibt gleich groß, der Hund auch
    return {
      fig: isoFigSrc(look, lvl), figErsatz: isoFigSrc(look, isoLevelErsatz(lvl)), scale: standScale() * s, over: e * standScale(),
      dog: save.flags.hund ? isoDogStandSrc(d) : null, dogErsatz: dogSrc(d),
      dogRatio: (DOGS[d].isoStandH || DOGS[d].isoH * 1.3) / (600 * standScale() * s),
    };
  };
  // Ziel des laufenden Kapitels: Name, Preis, bisheriger Stand (null nach dem Finale).
  LF.goalInfo = function () {
    if (chapterNo() === 1) {
      const g = D.GOODS.find((x) => x.id === 'zimmer');
      return { name: g.name, price: g.price, have: save.coins };
    }
    if (save.flags.finale) return null;
    const g = D.chapter(save).goal;
    return { name: g.name, price: g.price, have: save.coins };
  };

  // Kurzes Aufleuchten der Figur, wenn sie neue Kleidung bekommt.
  function shineFigure() {
    const f = document.querySelector('#scene .fig');
    if (!f) return;
    f.classList.remove('shine');
    void f.offsetWidth;
    f.classList.add('shine');
  }

  // ---------- Startbildschirm ----------
  // Satt und Kraft als Ringe im Bild (09.12.2026): --p füllt den Ring, die Zahl steht in der Mitte.
  function setNeed(id, value, warn) {
    const el = $(id);
    el.classList.toggle('warn', warn);
    el.style.setProperty('--p', value);
    el.querySelector('b').textContent = value;
    el.setAttribute('aria-label', (id === 'needSatt' ? 'Satt ' : 'Kraft ') + value + ' von 100');
  }

  // Zielkarte (09.12.2026, „Lager ordnen“): Hauptkarte unter dem Bild mit Bild des Ziels, dickem Balken und Marken.
  // Ein Tipp öffnet das Kauf-Fenster des Ziels (wie die Karte in der Reihe „Vorankommen“ / „Zuhause“).
  function renderGoal() {
    const goal = $('goal');
    const ch = chapterNo();
    goal.classList.remove('ready', 'static');
    delete goal.dataset.good;
    if (ch > 1 && save.flags.finale) {
      goal.classList.add('static');
      goal.disabled = true;
      goal.innerHTML = '<span class="goal-main"><b class="goal-title">Lichterfeld ist hell</b><small>Du hast das Licht weitergegeben. Unter der Brücke brennt eine Kerze, und am Markt steht eine Tür offen. Arbeite, wohne, lebe, so lange du magst.</small></span>';
      return;
    }
    goal.disabled = false;
    const C = D.chapter(save);
    const g = ch === 1 ? D.good('zimmer') : C.goal;
    const price = D.price(save, g);
    const st = D.goodState(save, g);
    const ready = st === 'open' && save.coins >= price;
    const left = price - save.coins;
    const pct = Math.max(0, Math.min(100, Math.round((save.coins / price) * 100)));
    let sub;
    if (ready) sub = 'Genug Münzen! Tippe zum Kaufen.';
    else if (st === 'later') sub = (left > 0 ? 'Noch ' + left + ' Münzen und erst „' : 'Erst „') + D.prevOf(g).name + '“ kaufen';
    else sub = 'Noch ' + left + ' Münzen';
    goal.dataset.good = g.id;
    goal.classList.toggle('ready', ready);
    goal.innerHTML = '<span class="goal-pic"><img src="' + isoAussenSrc(AUSSEN[ch]) + '" alt="" draggable="false" onerror="this.remove()"></span>' +
      '<span class="goal-main"><span class="goal-kicker">Kapitel ' + ch + ' · ' + (ch === 1 ? 'Raus von der Straße' : C.title) + '</span>' +
      '<b class="goal-title">' + g.name + '</b>' +
      '<span class="goal-meter" role="img" aria-label="' + Math.min(save.coins, price) + ' von ' + price + ' Münzen"><i style="width:' + pct + '%"></i></span>' +
      '<span class="goal-foot"><small>' + sub + '</small>' + (ready ? '' : '<b class="goal-num">' + Math.min(save.coins, price) + ' / ' + price + '</b>') + '</span></span>';
  }

  // ---------- Bilder auf den Ladenkarten ----------
  // Eigene Dingbilder: img/ding_<id>.webp (Essen: ding_broetchen, ding_suppe, ding_essen).
  const DING = ['schuhe', 'schlafsack', 'kleidung', 'handy', 'zelt', 'fein', 'tasche', 'schirm', 'broetchen', 'suppe', 'essen'];
  // Kapitel 1 zeigt die Ladenbilder im Look „Isometrisch“ (img/iso/), die übrigen Kapitel bis zu ihrer Umstellung die alten.
  const isoChapter = () => chapterNo() <= 5;
  const dingSrc = (id) => (isoChapter() ? 'img/iso/ding_' : 'img/ding_') + id + '.webp';
  // Einrichtungskarten im Look „Isometrisch“: Ausschnitt aus dem Iso-Zimmerbild, gemessen am 07.12.2026 am Unterschied zur Stufe davor.
  const ISO_CROP = {
    k2_bett: [64, 41, 178], k2_tisch: [5, 51, 325], k2_lampe: [0, 79, 339], k2_vorhang: [0, 12, 239], k2_kette: [55, 0, 300],
    // Kapitel 3 gemessen mit dem Unterschied Stufe n → n+1; Pflanzen von Hand auf große Pflanze und Bilder gestellt.
    k3_sofa: [98, 94, 348], k3_regal: [48, 20, 214], k3_esstisch: [0, 90, 208], k3_pflanzen: [93, 8, 171],
    // Kapitel 4 gemessen wie Kapitel 3; Kamin auf 300 % zurückgenommen (Feuer mit Steinen), Laternen von Hand aufs Fenster.
    k4_kamin: [98, 34, 300], k4_sessel: [82, 50, 178], k4_buecher: [49, 3, 163], k4_laternen: [0, 19, 250],
    // Kapitel 5 gemessen wie Kapitel 4; Leuchter von Hand mittig gesetzt (Messung schnitt ihn unten an).
    k5_leuchter: [72, 8, 280], k5_fluegel: [44, 41, 313], k5_terrasse: [100, 32, 450], k5_fest: [44, 33, 250],
  };
  LF.ISO_CROP = ISO_CROP;
  // Einrichtung: Ausschnitt aus dem Raumbild der Stufe, in der das Ding dazukam. [x %, y %, Zoom %] für background-position / -size.
  // Vorläufig überall Bildmitte; am Bild abstimmen.
  // Kartenbild je Einrichtung: [Position x %, Position y %, Bildbreite in % der Karte]; gemessen am 06.12.2026 mit tools/crop_messen.js (Bett von Hand).
  const CROP = {
    k2_bett: [100, 70, 181], k2_tisch: [26, 82, 163], k2_lampe: [0, 72, 110], k2_vorhang: [0, 35, 110], k2_kette: [100, 7, 150],
    k3_sofa: [100, 64, 191], k3_regal: [1, 75, 191], k3_esstisch: [19, 78, 110], k3_pflanzen: [100, 36, 319],
    k4_kamin: [100, 62, 184], k4_sessel: [63, 66, 188], k4_buecher: [100, 25, 166], k4_laternen: [0, 44, 245],
    k5_leuchter: [100, 0, 172], k5_fluegel: [100, 68, 239], k5_terrasse: [9, 74, 137], k5_fest: [100, 46, 188],
  };
  LF.CROP = CROP;
  const thumbImg = (src) => '<span class="card-thumb"><img src="' + src + '" alt="" draggable="false" onerror="this.closest(\'.card-thumb\').remove()"></span>';
  // Aufwertbare Dinge (09.12.2026): dieselbe Zeichnung in drei Stufen, img/iso/up_<id>_<Stufe>.webp (tools/inventar_schneiden.js).
  const upSrc = (id, lvl) => 'img/iso/up_' + id + '_' + lvl + '.webp';
  function cardThumb(g, lvl) {
    if (D.UPS[g.id]) return thumbImg(upSrc(g.id, lvl || 1));
    // Brille (Rätselhilfe): noch kein gemaltes Bild, darum die Punkte selbst als Zeichen.
    if (g.kind === 'help') return '<span class="card-thumb help-thumb"><svg viewBox="0 0 24 24" aria-hidden="true">' + [6, 12, 18].map((y) => [6, 12, 18].map((x) => '<circle cx="' + x + '" cy="' + y + '" r="' + (x === 12 && y === 12 ? 2.6 : 1.6) + '"/>').join('')).join('') + '</svg></span>';
    if (DING.indexOf(g.id) >= 0) return thumbImg(dingSrc(g.id));
    // Kapitel 1 und 2 sind im Look „Isometrisch“: Zielbild nur, wenn das Außenbild schon neu ist (nie zwei Looks auf einem Bildschirm).
    if (g.kind === 'goal') {
      if (isoChapter()) return thumbImg(isoAussenSrc(AUSSEN[g.ch]));
      return thumbImg(aussenSrc(AUSSEN[g.ch]));
    }
    if (g.fx && g.fx.weg) return thumbImg((isoChapter() ? 'img/iso/fahrzeug_' : 'img/fahrzeug_') + g.id + '.webp');
    if (g.kind === 'furnish' && ISO_HOME[g.ch]) {
      const sc = ISO_HOME[g.ch][Math.min(ISO_HOME[g.ch].length - 1, g.index + 1)];
      const c = ISO_CROP[g.id] || [50, 50, 200];
      return '<span class="card-thumb" style="background-image:url(' + sc.bg + ');background-size:' + c[2] + '% auto;background-position:' + c[0] + '% ' + c[1] + '%"></span>';
    }
    if (g.kind === 'furnish') {
      const sc = HOME_SCENES[g.ch][Math.min(HOME_SCENES[g.ch].length - 1, g.index + 1)];
      const c = CROP[g.id] || [50, 50, 300];
      return '<span class="card-thumb" style="background-image:url(' + sc.bg + ');background-size:' + c[2] + '% auto;background-position:' + c[0] + '% ' + c[1] + '%"></span>';
    }
    return '';
  }

  // Karte eines Dings. Seit 09.12.2026 mit Stufe: gekaufte aufwertbare Dinge zeigen Name, Wirkung und Bild ihrer Stufe, drei Punkte oben rechts
  // und in der Preiszeile die nächste Stufe (leuchtet, wenn das Geld reicht).
  const pips = (lvl) => '<span class="lv-pips" role="img" aria-label="Stufe ' + lvl + ' von 3">' + [1, 2, 3].map((n) => '<i' + (n <= lvl ? ' class="on"' : '') + '></i>').join('') + '</span>';
  function goodCard(g) {
    const st = D.goodState(save, g);
    const lv = D.upLevel(save, g);
    const gl = D.atLevel(save, g);
    const pic = cardThumb(gl, lv);
    const fx = D.fxText(gl);
    const up = !!D.UPS[g.id] && st === 'owned';
    const nx = up ? D.upNext(save, g) : null;
    const canUp = !!nx && save.coins >= nx.price;
    const cls = st === 'owned' ? ' owned' + (up ? ' lv' + lv : '') + (canUp ? ' can-up' : '') : st === 'later' ? ' later' : save.coins >= D.price(save, g) ? ' can' : '';
    return '<button class="card small' + (pic ? ' pic' : '') + cls + '" data-good="' + g.id + '">' + (up ? pic.replace(/<\/span>$/, pips(lv) + '</span>') : pic) +
      '<span class="card-body"><span class="card-name">' + gl.name + '</span>' +
      (fx ? '<span class="card-fx">' + fx + '</span>' : '') +
      (st === 'owned' ? (nx ? '<span class="card-price up' + (canUp ? ' can' : '') + '"><i class="up-arrow" aria-hidden="true"></i>Stufe ' + nx.level + ' · <i class="coin sm"></i>' + nx.price + '</span>'
          : up ? '<span class="card-price done">Höchste Stufe</span>' : '<span class="card-price done">hast du</span>')
        : st === 'later' ? '<span class="card-price later-note">danach</span>'
        : '<span class="card-price"><i class="coin sm"></i>' + D.price(save, g) + '</span>') + '</span></button>';
  }
  // Inventar: gekaufte aufwertbare Dinge aus früheren Kapiteln, die in der Reihe des laufenden Kapitels nicht mehr stehen.
  function invGoods() {
    const inShop = D.shop(save);
    return D.ALL_GOODS.filter((g) => D.UPS[g.id] && save.owned[g.id] && inShop.indexOf(g) < 0);
  }

  function render() {
    LF.clamp();
    const eve = save.phase === 'abend';
    const ch = chapterNo();
    $('dayLabel').textContent = 'Tag ' + save.day + ' · ' + (eve ? 'Abend' : 'Morgen');
    $('who').textContent = save.name;
    const scene = $('scene');
    scene.classList.add('bridge');
    scene.classList.toggle('evening', eve); // Kerzen und Lampen leuchten abends stärker (design_iso.css)
    if (!$('home').hidden && !$('night').classList.contains('show')) LF.setZeit(eve ? 'abend' : 'morgen');
    scene.innerHTML = ch >= 2 ? (save.outside ? outsideScene() : homeScene()) + sceneToggle() : bridgeScene();
    if (ch < 2) startWander(scene);
    else if (!save.outside && wanderCfg(ch)) startWander(scene, wanderCfg(ch));
    else wanderRun++;
    LF.showCoins();
    setNeed('needSatt', save.satt, save.satt < hungerPerNight());
    setNeed('needKraft', save.kraft, save.kraft < TIRED_BELOW);

    const rent = D.rentDue(save);
    const hungry = save.satt < hungerPerNight();
    $('mood').textContent = hungry
      ? 'Du hast Hunger. Iss etwas, bevor du schlafen gehst, sonst brichst du morgen zusammen.'
      : save.kraft < TIRED_BELOW ? 'Du bist erschöpft: nur drei Viertel vom Lohn, bis du besser schläfst. Unter „Energie“ kannst du Kraft kaufen.'
      : eve && rent && save.coins < rent ? 'Für die Nacht fehlen dir ' + (rent - save.coins) + ' Münzen (' + D.chapter(save).rentName + ' ' + rent + '). Ohne sie schläfst du vor Sorgen schlecht.'
      : eve ? 'Feierabend. Überleg, was du mit dem Lohn machst, dann leg dich schlafen.'
      : 'Ein neuer Tag. Such dir eine Arbeit aus.';

    renderGoal();

    $('foodRow').innerHTML = D.foods(save).map((f) =>
      '<button class="card small pic' + (save.coins >= f.price ? ' can' : '') + '" data-food="' + f.id + '"' + (save.coins >= f.price ? '' : ' disabled') + '>' + thumbImg(dingSrc(f.pic || f.id)) +
      '<span class="card-body"><span class="card-name">' + f.name + '</span><span class="card-fx">Satt +' + f.satt + (f.kraft ? ' · Kraft +' + f.kraft : '') + '</span>' +
      '<span class="card-price"><i class="coin sm"></i>' + f.price + '</span></span></button>').join('');

    // Energie (09.12.2026): nur Kraft kaufen, ohne Essen. Bild: Thermoskanne mit blauem Blitz (wie der Kraft-Ring).
    $('energyRow').innerHTML = D.energies(save).map((e) =>
      '<button class="card small pic energy' + (save.coins >= e.price && save.kraft < 100 ? ' can' : '') + '" data-energy="' + e.id + '"' + (save.coins >= e.price ? '' : ' disabled') + '>' +
      '<span class="card-thumb energy-thumb"><img src="img/iso/ding_thermos.webp" alt="" draggable="false" onerror="this.remove()"><i class="energy-bolt" aria-hidden="true">' + ENERGY_BOLT + '</i></span>' +
      '<span class="card-body"><span class="card-name">' + e.name + '</span><span class="card-fx">Kraft +' + e.kraft + '</span>' +
      '<span class="card-price"><i class="coin sm"></i>' + e.price + '</span></span></button>').join('');

    // Ab Kapitel 2 steht der Stand der Einrichtung in der Überschrift der Reihe (früher in der Zielkarte).
    $('goodsTitle').textContent = ch === 1 ? 'Vorankommen' : 'Zuhause · ' + D.homeStage(save) + ' von ' + D.chapter(save).furnish.length + ' eingerichtet';
    $('goodsRow').innerHTML = D.shop(save).map(goodCard).join('');
    // Inventar (09.12.2026): was du aus früheren Kapiteln noch hast und aufwerten kannst.
    const inv = invGoods();
    $('invTitle').hidden = $('invRow').hidden = !inv.length;
    $('invTitle').textContent = 'Inventar · aus früheren Kapiteln';
    $('invRow').innerHTML = inv.map(goodCard).join('');

    const d = D.sleepDelta(save);
    if (eve) {
      $('mainTitle').textContent = 'Schlafen gehen';
      $('mainSub').textContent = 'Über Nacht: Satt −' + hungerPerNight() + ' · Kraft ' + (d >= 0 ? '+' : '−') + Math.abs(d) +
        (rent ? ' · ' + D.chapter(save).rentName + ' −' + rent : '');
    } else if (save.board) {
      $('mainTitle').textContent = 'Schicht fortsetzen';
      $('mainSub').textContent = LF.job(save.board.job).name;
    } else {
      $('mainTitle').textContent = 'Arbeiten gehen';
      $('mainSub').textContent = 'Such dir eine Arbeit aus';
    }
    $('mainBtn').classList.toggle('sleep', eve);
    renderExtras();
  }
  // Nach dem Rätsel: Geschichte zum vollen Album, einmal (08.12.2026).
  LF.renderHome = function () {
    render();
    if (LF.pendingStory) {
      const st = LF.pendingStory;
      LF.pendingStory = null;
      setTimeout(() => tell(st.title, st.text, [{ label: 'Weiter', primary: true, pick: () => story.close() }]), 300);
    }
  };

  // ---------- Tagesaufgabe, Fundstücke, Bank, Firma (08.12.2026, Plan_Wirtschaft_und_Kapitel1.md) ----------
  // Bilder (img/iso/fund_*, anteil_*, firma_*, geld_bank) kommen später; fehlt eins, fällt es sauber weg (onerror) oder ein Ersatzzeichen bleibt.
  const fmt1 = (v) => (window.LF_LANG === 'en' ? v.toFixed(1) : v.toFixed(1).replace('.', ','));
  const imgOpt = (src, cls) => '<img class="' + (cls || '') + '" src="' + src + '" alt="" draggable="false" onerror="this.remove()">';
  // Einkleiden (09.12.2026, Wunsch Spieler: „man soll auch seinen Charakter einkleiden können mit Geld“): Kleiderschrank mit Anprobe.
  // Die Figur zeigt sich in jeder Stufe (alt, sauber, fein, mit Ledertasche, mit Stockschirm); gekauft wird mit denselben Gütern und Preisen
  // wie in den Reihen (D.buy), also bleibt das Spielgleichgewicht gleich. Bilder: die vorhandenen Figurenbilder img/iso/figur_<n>_<stufe>.webp.
  // `wear` steht auf der Karte im Lager („Du trägst: …“), `text` unter dem Namen im Kleiderschrank.
  const KLEIDER = [
    { id: 'alt', name: 'Alte Sachen', wear: 'Alte Sachen', good: null, text: 'Warm genug, aber fleckig, und an den Ellbogen sind sie dünn.' },
    { id: 'sauber', name: 'Saubere Kleidung', wear: 'Saubere Kleidung', good: 'kleidung', text: 'Frisch gewaschen, kein Fleck mehr.' },
    { id: 'fein', name: 'Feine Kleidung', wear: 'Feine Kleidung', good: 'fein', text: 'Gut geschnitten, wie für dich gemacht.' },
    { id: 'tasche', name: 'Ledertasche', wear: 'Fein mit Ledertasche', good: 'tasche', text: 'Dunkles Leder, Platz fürs Notizbuch.' },
    { id: 'schirm', name: 'Stockschirm', wear: 'Fein mit Tasche und Schirm', good: 'schirm', text: 'Schwarz mit Holzgriff, für jedes Wetter.' },
  ];
  let kleiderSel = null; // Anprobe: welche Stufe gerade auf der Bühne steht
  // Blitz wie im Kraft-Ring, klein als Marke auf dem Bild der Energie-Karten (Reihe „Energie“).
  const ENERGY_BOLT = '<svg viewBox="0 0 24 24"><path d="M13.5 2 4.5 13.5h6.5L10 22l9.5-12h-7z"/></svg>';

  function renderExtras() {
    // Heute
    const d = D.daily(save);
    // Schmales Band (09.12.2026): Marke, Aufgabe, Belohnung als Münzchip.
    $('dailyCard').innerHTML = '<span class="daily-mark' + (d.done ? ' done' : '') + '">' + (d.done ? '✓' : '★') + '</span>' +
      '<span class="daily-body"><small>Tagesaufgabe</small><b>' + D.dailyText(save) + '</b></span>' +
      '<span class="daily-pay">' + (d.done ? 'geschafft' : '<i class="coin sm"></i>+' + D.dailyReward(save)) + '</span>';
    $('dailyCard').classList.toggle('done', d.done);
    // Fundstücke (nur Kapitel 1)
    const fc = $('findsCard');
    const n = D.findCount(save);
    fc.hidden = chapterNo() !== 1;
    if (!fc.hidden) {
      // Eine Zeile (09.12.2026): Titel mit Zahl und die sechs Plätze; der Hinweis „Nach einer Schicht liegt manchmal etwas am Ufer“ kommt beim Antippen.
      fc.classList.toggle('full', n >= D.FINDS.length);
      fc.innerHTML = '<span class="finds-title"><b>' + (n >= D.FINDS.length ? 'Album voll' : 'Fundstücke') + '</b><small>' + n + ' von ' + D.FINDS.length + '</small></span><span class="finds-row">' +
        D.FINDS.map((f) => save.finds[f.id]
          ? '<button class="slot on" data-find="' + f.id + '" style="--c:' + f.color + '" aria-label="' + f.name + '"><b>' + f.letter + '</b><img src="img/iso/fund_' + f.id + '.webp" alt="" draggable="false" onload="this.parentNode.classList.add(\'has-img\')" onerror="this.remove()"></button>'
          : '<span class="slot" aria-label="noch nicht gefunden"><b>?</b></span>').join('') + '</span>';
    }
    // Geld und Firma
    const ch = chapterNo();
    $('moneyTitle').hidden = $('moneyRow').hidden = ch < 2;
    if (ch >= 2) {
      const b = D.bank(save);
      let h = '<button class="card small pic' + (b.spar > 0 || save.coins >= 10 ? ' can' : '') + '" data-open="bank">' + thumbImg('img/iso/geld_bank.webp') +
        '<span class="card-body"><span class="card-name">Geld anlegen</span><span class="card-fx">Sparbuch: ' + b.spar + (D.canShares(save) ? ' · Anteile: ' + D.sharesValue(save) : '') + '</span><span class="card-price">Bank</span></span></button>';
      if (D.canFirma(save)) {
        const art = D.firmaArt(save);
        h += art
          ? '<button class="card small pic owned" data-open="firma">' + thumbImg('img/iso/firma_' + art.id + '.webp') + '<span class="card-body"><span class="card-name">' + art.name + '</span><span class="card-fx">Stufe ' + save.firma.level + ' · +' + D.firmaIncome(save) + ' je Morgen</span><span class="card-price done">deine Firma</span></span></button>'
          : '<button class="card small pic' + (save.coins >= D.FIRMA_FOUND ? ' can' : '') + '" data-open="firma"><span class="card-thumb help-thumb firm-thumb" aria-hidden="true">🏪</span><span class="card-body"><span class="card-name">Eigene Firma</span><span class="card-fx">Gründen und ausbauen</span><span class="card-price"><i class="coin sm"></i>' + D.FIRMA_FOUND + '</span></span></button>';
      }
      $('moneyRow').innerHTML = h;
    }
    $('kleiderRow').innerHTML = kleiderCard();
  }
  $('findsCard').addEventListener('click', (e) => {
    const b = e.target.closest('[data-find]');
    const f = b && D.FINDS.find((x) => x.id === b.dataset.find);
    LF.sound('tap');
    if (f) LF.toast(f.name + ': ' + f.text);
    else LF.toast('Nach einer Schicht liegt manchmal etwas am Ufer. Sechs Fundstücke füllen das Album.');
  });
  // Ringe: Zahl und Erklärung zum Antippen (die Wörter „Satt“ und „Kraft“ stehen nicht mehr im Bild).
  $('needSatt').addEventListener('click', () => {
    LF.sound('tap');
    LF.toast('Satt: ' + save.satt + ' von 100. Über Nacht sinkt es um ' + hungerPerNight() + ', mit Essen steigt es wieder.');
  });
  $('needKraft').addEventListener('click', () => {
    LF.sound('tap');
    LF.toast('Kraft: ' + save.kraft + ' von 100. Schlafen füllt sie auf, Kaffee unter „Energie“ auch; unter ' + TIRED_BELOW + ' gibt es nur drei Viertel vom Lohn.');
  });
  $('moneyRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-open]');
    if (!b) return;
    LF.sound('tap');
    if (b.dataset.open === 'bank') { renderBank(); $('bankDialog').showModal(); }
    else { firmArmed = ''; renderFirma(); $('firmaDialog').showModal(); }
  });

  // Bank: Sparbuch ab Kapitel 2, Anteile ab Kapitel 3.
  function spark(h) {
    if (h.length < 2) h = [h[0], h[0]];
    const mn = Math.min.apply(null, h), mx = Math.max.apply(null, h), r = mx - mn || 1;
    const pts = h.map((v, i) => (i * 96 / (h.length - 1)).toFixed(1) + ',' + (24 - (v - mn) / r * 22).toFixed(1)).join(' ');
    return '<svg class="spark ' + (h[h.length - 1] >= h[0] ? 'up' : 'down') + '" viewBox="0 0 96 26" aria-hidden="true"><polyline points="' + pts + '" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/></svg>';
  }
  function renderBank() {
    const b = D.bank(save);
    // Seit 09.12.2026: Sparschwein neben dem Stand, „420 Münzen“ in einer Zeile, Beschriftung über den Knöpfen (statt daneben).
    let h = '<p class="how">Anteile können steigen und fallen. Das Sparbuch ist sicher.</p>' +
      '<section class="bank-sec bank-spar"><div class="bank-head"><span class="bank-pig">' + imgOpt('img/iso/geld_schwein.webp') + '</span>' +
      '<div class="bank-head-text"><h3>Sparbuch</h3><p class="bank-sum"><b>' + b.spar + '</b><span>Münzen</span></p></div></div>' +
      '<small class="bank-note">Zinsen gestern: +' + b.zinsen + ' (' + Math.round(D.ZINS * 100) + ' % jede Nacht auf bis zu ' + D.ZINS_MAX + ' Münzen)</small>' +
      '<div class="bank-grp"><span>Einzahlen</span><div class="bank-btns">' +
      [10, 50].map((a) => '<button data-bank="dep' + a + '"' + (save.coins >= a ? '' : ' disabled') + '>+' + a + '</button>').join('') +
      '<button data-bank="depall"' + (save.coins > D.SPAR_KEEP ? '' : ' disabled') + '>alles über ' + D.SPAR_KEEP + '</button></div></div>' +
      '<div class="bank-grp"><span>Abheben</span><div class="bank-btns">' +
      [10, 50].map((a) => '<button data-bank="wd' + a + '"' + (b.spar >= a ? '' : ' disabled') + '>' + a + '</button>').join('') +
      '<button data-bank="wdall"' + (b.spar > 0 ? '' : ' disabled') + '>alles</button></div></div></section>';
    if (!D.canShares(save)) {
      h += '<section class="bank-sec"><h3>Anteile</h3><p class="how">Ab Kapitel 3 kannst du Anteile an Läden der Stadt kaufen.</p></section>';
    } else {
      h += '<section class="bank-sec"><h3>Anteile</h3>' + (b.news ? '<p class="bank-news">' + b.news + '</p>' : '');
      D.SHARES.forEach((sh) => {
        const k = D.kurs(save, sh.id), own = D.sharesOwned(save, sh.id), ch = D.kursChange(save, sh.id);
        h += '<div class="share"><span class="share-pic">' + imgOpt('img/iso/anteil_' + sh.id + '.webp') + '</span><span class="share-main"><b>' + sh.name + '</b><small>Kurs ' + k + ' · ' +
          '<em class="' + (ch >= 0 ? 'up' : 'down') + '">' + (ch >= 0 ? '+' : '−') + fmt1(Math.abs(ch)) + ' %</em></small><small>Du hast ' + own + ' · Wert ' + own * k + '</small></span>' + spark(D.kursHist(save, sh.id)) +
          '<span class="share-btns"><button data-bank="buy:' + sh.id + '"' + (save.coins >= k ? '' : ' disabled') + '>Kaufen</button><button data-bank="sell:' + sh.id + '"' + (own > 0 ? '' : ' disabled') + '>Verkaufen</button></span></div>';
      });
      h += '<p class="how">Verkaufen kostet 2 % Gebühr (mindestens 1 Münze).</p></section>';
    }
    $('bankBody').innerHTML = h;
  }
  $('bankBody').addEventListener('click', (e) => {
    const bt = e.target.closest('[data-bank]');
    if (!bt || bt.disabled) return;
    const a = bt.dataset.bank;
    if (a === 'depall') D.depositAll(save);
    else if (a.indexOf('dep') === 0) D.deposit(save, Number(a.slice(3)));
    else if (a === 'wdall') D.withdraw(save, D.bank(save).spar);
    else if (a.indexOf('wd') === 0) D.withdraw(save, Number(a.slice(2)));
    else if (a.indexOf('buy:') === 0) D.buyShare(save, a.slice(4), 1);
    else if (a.indexOf('sell:') === 0) {
      const r = D.sellShare(save, a.slice(5), 1);
      if (r) LF.toast('Verkauft für ' + r.gross + ' Münzen, Gebühr ' + r.fee + '.');
    }
    LF.sound('buy');
    LF.persist();
    renderBank();
    render();
    // Das Sparschwein hüpft, wenn Geld rein oder raus geht (das Bild entsteht bei jedem Zeichnen neu).
    if (a.indexOf('dep') === 0 || a.indexOf('wd') === 0) {
      const pig = document.querySelector('#bankBody .bank-pig');
      if (pig) pig.classList.add('hop');
    }
  });
  $('bankClose').addEventListener('click', () => $('bankDialog').close());

  // Firma: Gründen (Art wählen, mit zweitem Tippen bestätigen), später Stufen kaufen.
  let firmArmed = '';
  function renderFirma() {
    const f = save.firma;
    let h = '';
    if (!f) {
      h = '<p class="how">Gründen kostet ' + D.FIRMA_FOUND + ' Münzen. Du wählst einmal, später kannst du nicht wechseln. Du bekommst jeden Morgen Einnahmen.</p>' +
        D.FIRMEN.map((a) => {
          const locked = a.flag && !save.flags[a.flag];
          const can = !locked && save.coins >= D.FIRMA_FOUND;
          // Seit 09.12.2026: großes Bild (96 px), Gründen als grüner Knopf; beim zweiten Tippen gold („Wirklich gründen?“).
          return '<div class="firm-opt' + (locked ? ' locked' : '') + (firmArmed === a.id ? ' armed' : '') + '"><span class="firm-pic">' + imgOpt('img/iso/firma_' + a.id + '.webp') + '</span><span class="firm-main"><b>' + a.name + '</b><small>' + a.text + '</small>' +
            (locked ? '<small class="firm-lock">' + a.flagText + '</small>' : '') + '</span><button data-firma="found:' + a.id + '"' + (can ? '' : ' disabled') + '>' + (firmArmed === a.id ? 'Wirklich gründen?' : 'Gründen') + '</button></div>';
        }).join('') + (save.coins < D.FIRMA_FOUND ? '<p class="how">Dir fehlen noch ' + (D.FIRMA_FOUND - save.coins) + ' Münzen.</p>' : '');
    } else {
      const art = D.firmaArt(save), next = D.firmaNext(save);
      h = '<div class="firm-big">' + imgOpt('img/iso/firma_' + art.id + '.webp') + '</div><p class="bank-big"><b>' + art.name + '</b><small>Stufe ' + f.level + ' von ' + D.FIRMA_LEVELS.length + ' · Einnahme je Morgen: ' + D.firmaIncome(save) + ' Münzen</small></p>' +
        (D.firmaKnows(save) ? '<p class="bank-news">Du kennst dich aus: +20 %</p>' : '') +
        (next ? '<button class="primary" data-firma="up"' + (save.coins >= next.cost ? '' : ' disabled') + '>Mitarbeiter einstellen: Stufe ' + (f.level + 1) + ' für ' + next.cost + ' Münzen</button><p class="how">Danach bringt die Firma ' + next.inc + ' Münzen je Morgen' + (D.firmaKnows(save) ? ' (plus 20 %)' : '') + '.</p>'
          : '<p class="how">Mehr Mitarbeiter gehen nicht: Die Firma ist ganz ausgebaut.</p>');
    }
    $('firmaBody').innerHTML = h;
  }
  $('firmaBody').addEventListener('click', (e) => {
    const bt = e.target.closest('[data-firma]');
    if (!bt || bt.disabled) return;
    const a = bt.dataset.firma;
    if (a.indexOf('found:') === 0) {
      const id = a.slice(6);
      if (firmArmed !== id) { firmArmed = id; LF.sound('tap'); renderFirma(); return; }
      if (!D.foundFirma(save, id)) return;
      firmArmed = '';
      LF.sound('buy'); LF.buzz(20); LF.persist(); renderFirma(); render();
      LF.toast('Deine Firma ist gegründet. Ab morgen bringt sie jeden Morgen etwas ein.');
    } else if (a === 'up') {
      if (!D.upgradeFirma(save)) return;
      LF.sound('buy'); LF.buzz(20); LF.persist(); renderFirma(); render();
      LF.toast('Neue Stufe: ' + save.firma.level + '.');
    }
  });
  $('firmaClose').addEventListener('click', () => $('firmaDialog').close());

  // ---------- Einkleiden: Kleiderschrank mit Anprobe (09.12.2026) ----------
  const kleiderImg = (id, cls) => '<img' + (cls ? ' class="' + cls + '"' : '') + ' src="' + isoFigSrc(lookIndex(), id) + '" alt="" draggable="false"' + fallback(isoFigSrc(lookIndex(), isoLevelErsatz(id))) + '>';
  // Zustand einer Stufe: worn (trägst du), owned (gehört dir), open (kaufbar), later (erst das Vorige), soon (kommt in einem späteren Kapitel).
  // Saubere Kleidung ist in jedem Kapitel kaufbar (billig, und ohne sie bleibt „Kellnern“ gesperrt); die anderen Stufen nur, wenn die Reihen sie schon zeigen.
  function kleiderState(k) {
    if (k.id === isoLevel()) return 'worn';
    if (k.look) return D.lookState(save, k.look);   // Looks: owned, open, soon (gibt es erst in einem späteren Kapitel)
    if (!k.good) return 'owned';
    const g = D.good(k.good);
    if (save.owned[g.id]) return 'owned';
    if (g.id !== 'kleidung' && g.ch > chapterNo()) return 'soon';
    return D.goodState(save, g) === 'later' ? 'later' : 'open';
  }
  // Alles im Schrank: die fünf Stufen und die sechs Looks (09.12.2026, Spieler: mehr Auswahl, frei wählen, was die Figur trägt).
  // Looks sind nur zum Schönsein: sie kosten Münzen und bringen keinen Vorteil. Bilder img/iso/figur_<n>_<look>.webp.
  const kleiderListe = () => KLEIDER.concat(D.LOOKS.map((l) => ({ id: l.id, name: l.name, wear: l.name, look: l, text: l.text })));
  const kleiderPreis = (k) => (k.look ? k.look.price : D.price(save, D.good(k.good)));
  // Was die Stufe bringt: Wirkung (Lohn, Kraft) oder die Arbeiten, die sie öffnet; beides aus den Spielregeln gelesen.
  function kleiderFacts(k) {
    if (k.look) return 'Nur fürs Aussehen, ohne Vorteil';
    if (!k.good) return '';
    const g = D.good(k.good);
    const fx = D.fxText(g);
    if (fx) return fx;
    const jobs = D.JOBS.filter((j) => j.need === g.id).map((j) => j.name);
    return jobs.length ? 'Öffnet: ' + jobs.join(', ') : '';
  }
  // Karte im Lager: kleines Bild der Figur in ihrer Kleidung, grün umrandet, wenn eine neue Stufe kaufbar und bezahlbar ist.
  function kleiderCard() {
    const lvl = isoLevel();
    const worn = kleiderListe().find((k) => k.id === lvl) || KLEIDER[0];
    const can = KLEIDER.some((k) => k.good && kleiderState(k) === 'open' && save.coins >= D.price(save, D.good(k.good)));
    return '<button class="card small pic' + (can ? ' can' : '') + '" data-open="kleider"><span class="card-thumb kl-thumb">' + kleiderImg(lvl) + '</span>' +
      '<span class="card-body"><span class="card-name">Einkleiden</span><span class="card-fx">Du trägst: ' + worn.wear + '</span><span class="card-price">Kleiderschrank</span></span></button>';
  }
  const KLEIDER_SCHLOSS = '<svg viewBox="0 0 24 24"><path d="M7 11V8a5 5 0 0 1 10 0v3h1.5A1.5 1.5 0 0 1 20 12.5v7a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 19.5v-7A1.5 1.5 0 0 1 5.5 11zm2.5 0h5V8a2.5 2.5 0 0 0-5 0z"/></svg>';
  function renderKleider(pop) {
    const liste = kleiderListe();
    if (!liste.some((k) => k.id === kleiderSel)) kleiderSel = isoLevel();
    const sel = liste.find((k) => k.id === kleiderSel);
    const st = kleiderState(sel);
    const g = sel.good ? D.good(sel.good) : null;
    const price = sel.look || g ? kleiderPreis(sel) : 0;
    const missing = price - save.coins;
    const facts = kleiderFacts(sel);
    let act;
    if (st === 'worn') act = '<span class="kl-state ok">✓ Das trägst du gerade.</span>';
    else if (st === 'owned') act = '<span class="kl-state ok">✓ Gehört dir.</span><button class="kl-buy" type="button" data-kwear>Anziehen</button>';
    else if (st === 'open') act = '<button class="kl-buy" type="button" data-kbuy' + (missing > 0 ? ' disabled' : '') + '>' + (missing > 0 ? 'Noch ' + missing + ' Münzen' : 'Für <i class="coin sm"></i>' + price + ' kaufen') + '</button>';
    else if (st === 'soon') act = '<span class="kl-state">Gibt es ab Kapitel ' + (sel.look ? sel.look.ch : g.ch) + '.</span>';
    else { const prev = D.prevOf(g); act = '<span class="kl-state">Erst: ' + (prev ? prev.name : '') + '.</span>'; }
    const chip = (k) => {
      const s = kleiderState(k);
      const off = s === 'soon' || s === 'later';
      const badge = s === 'worn' || s === 'owned' ? '<i class="kl-badge" aria-hidden="true">✓</i>'
        : off ? '<i class="kl-badge lock" aria-hidden="true">' + KLEIDER_SCHLOSS + '</i>'
        : '<span class="kl-tag"><i class="coin sm"></i>' + kleiderPreis(k) + '</span>';
      return '<button type="button" class="kl-chip' + (k.id === kleiderSel ? ' sel' : '') + (s === 'worn' ? ' worn' : '') + (off ? ' off' : '') + '" data-kpick="' + k.id + '" aria-label="' + k.name + ' anprobieren" aria-pressed="' + (k.id === kleiderSel) + '">' + kleiderImg(k.id) + badge + '</button>';
    };
    // Looks haben höhere Bilder (Mützen, Hüte): --k = Höhe des angezeigten Bilds, --km = das größte davon, damit die Bühne nicht springt.
    const look = lookIndex();
    const kAkt = standScale() * lookScale(look, sel.id)[0];
    const kMax = standScale() * Math.max(1, ...D.LOOKS.map((l) => lookScale(look, l.id)[0]));
    $('kleiderBody').innerHTML =
      '<div class="kl-stage" style="--k:' + kAkt.toFixed(3) + ';--km:' + kMax.toFixed(3) + '"><div class="kl-fig">' + kleiderImg(sel.id, pop ? 'pop' : '') + '</div>' +
      '<div class="kl-info"><h3>' + sel.name + '</h3><p>' + sel.text + '</p>' + (facts ? '<p class="kl-facts">' + facts + '</p>' : '') + act + '</div></div>' +
      '<div class="kl-head">Kleidung</div>' +
      '<div class="kl-strip" role="group" aria-label="Kleidung anprobieren">' + KLEIDER.map(chip).join('') + '</div>' +
      '<div class="kl-head">Looks <span>nur fürs Aussehen</span></div>' +
      '<div class="kl-strip kl-looks" role="group" aria-label="Looks anprobieren">' + liste.slice(KLEIDER.length).map(chip).join('') + '</div>';
  }
  $('kleiderRow').addEventListener('click', (e) => {
    if (!e.target.closest('[data-open="kleider"]')) return;
    LF.sound('tap');
    kleiderSel = isoLevel();
    renderKleider();
    $('kleiderDialog').showModal();
  });
  $('kleiderBody').addEventListener('click', (e) => {
    const p = e.target.closest('[data-kpick]');
    if (p) { kleiderSel = p.dataset.kpick; LF.sound('tap'); renderKleider(); return; }
    const k = kleiderListe().find((x) => x.id === kleiderSel);
    if (!k) return;
    if (e.target.closest('[data-kwear]')) {   // anziehen, was dir gehört (auch eine frühere Stufe)
      if (kleiderState(k) !== 'owned' || !D.wear(save, k.id)) return;
      LF.persist();
      LF.sound('tap');
      LF.buzz(10);
      render();
      renderKleider(true);
      LF.toast('Du trägst jetzt: ' + k.wear + '.');
      return;
    }
    if (!e.target.closest('[data-kbuy]') || kleiderState(k) !== 'open') return;
    let name;
    if (k.look) {
      if (!D.buyLook(save, k.look)) return;
      name = k.name;
    } else {
      const g = D.good(k.good);
      if (!D.buy(save, g)) return;
      name = g.name;
    }
    LF.persist();
    LF.sound('buy');
    LF.buzz(20);
    render();   // Lager im Hintergrund auffrischen: Figur, Reihen, Münzen
    renderKleider(true);
    LF.toast(name + ' gekauft.' + (isoLevel() === k.id ? ' Deine Figur trägt es.' : ''));
  });
  $('kleiderClose').addEventListener('click', () => $('kleiderDialog').close());

  // ---------- Essen und Besitz ----------
  $('foodRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-food]');
    if (!b || b.disabled) return;
    const f = D.food(b.dataset.food);
    if (save.coins < f.price) return;
    if (save.satt >= 100) { LF.toast('Du bist satt. Heb dir das Geld auf.'); return; }
    save.coins -= f.price;
    save.satt += f.satt;
    save.kraft += f.kraft;
    LF.clamp();
    LF.persist();
    LF.sound('buy');
    render();
    LF.bump(document.querySelector('#home .coins'));
    // Tagesaufgabe „Iss etwas Warmes“ (08.12.2026)
    const dr = D.dailyCheck(save, { type: 'eat', index: D.foods(save).findIndex((x) => x.id === f.id) });
    if (dr) { LF.persist(); render(); }
    LF.toast(f.name + ' gegessen. Satt: ' + save.satt + ' von 100.' + (dr ? ' Tagesaufgabe geschafft: +' + dr : ''));
  });

  // Energie kaufen (09.12.2026, Spieler: „Es muss auch eine Möglichkeit geben nur Energie zu kaufen“): Kraft ohne Essen, Satt bleibt.
  $('energyRow').addEventListener('click', (e) => {
    const b = e.target.closest('[data-energy]');
    if (!b || b.disabled) return;
    const en = D.energy(b.dataset.energy);
    if (!en || save.coins < en.price) return;
    if (save.kraft >= 100) { LF.toast('Du bist hellwach. Heb dir das Geld auf.'); return; }
    const gain = D.buyEnergy(save, en);
    if (!gain) return;
    LF.persist();
    LF.sound('buy');
    render();
    LF.bump(document.querySelector('#home .coins'));
    LF.bump($('needKraft'));
    LF.toast(en.name + ': Kraft +' + gain + ', jetzt ' + save.kraft + ' von 100.');
  });

  const buy = $('buyDialog');
  let buying = null;
  // „Das bringt dir“ im Kauf-Fenster (Spieler 07.12.2026: „wenn man z.B. auf das Handy klickt … zu sehen was es einem bringt“).
  // Alles aus den Spielregeln berechnet, damit es immer stimmt.
  const signed = (v) => (v > 0 ? '+' : v < 0 ? '−' : '±') + Math.abs(v);
  const XP_WORD = { 1: 'doppelt', 2: 'dreifach', 3: 'vierfach' };
  // Was die nächste Stufe bringt (09.12.2026): die Wirkung des Dings selbst, vorher → nachher. Ob sie im Spiel wirklich ankommt, rechnen die Regeln nach
  // (Satt sinkt nie unter 10 je Nacht, von den Fahrzeugen zählt nur das beste); sonst steht dort ein grauer Hinweis.
  function upGainsOf(g, nx) {
    const out = [['✨', 'Neues Aussehen: ' + nx.name]];
    const after = Object.assign({}, save, { up: Object.assign({}, save.up, { [g.id]: nx.level }) });
    const cur = D.atLevel(save, g).fx || {};
    const n = nx.fx;
    const pct = (v) => Math.round(v * 100);
    if (n.kraft) out.push(['🌙', 'Kraft ' + (cur.kraft ? '+' + cur.kraft + ' → +' + n.kraft : '+' + n.kraft) + ' je Nacht']);
    if (n.hunger) {
      if (D.hungerPerNight(after) < D.hungerPerNight(save)) out.push(['🍲', 'Satt sinkt nachts um ' + (cur.hunger ? -cur.hunger + ' → ' + -n.hunger : -n.hunger) + ' weniger']);
      else out.push(['🍲', 'Satt sinkt nachts schon so wenig wie möglich', 'minus']);
    }
    if (n.xp) {
      const c = cur.xp === true ? 1 : cur.xp || 0;
      out.push(['📖', 'Jede Schicht zählt ' + (c ? XP_WORD[c] + ' → ' : '') + XP_WORD[n.xp] + ' für die Erfahrung']);
    }
    if (n.pay) out.push(['🪙', 'Lohn ' + (cur.pay ? '+' + pct(cur.pay) + ' % → +' + pct(n.pay) + ' %' : '+' + pct(n.pay) + ' %') + ' bei jeder Arbeit']);
    if (n.morning) out.push(['☀️', 'Jeden Morgen ' + (cur.morning ? cur.morning + ' → ' + n.morning : n.morning) + ' Münzen mehr']);
    if (n.weg) {
      if (D.fx(after).weg > D.fx(save).weg) out.push(['🚲', 'Jede Schicht kostet ' + (cur.weg ? cur.weg + ' → ' + n.weg : n.weg) + ' Kraft weniger']);
      else out.push(['🚲', 'Kein Vorteil: ein schnelleres Fahrzeug zählt', 'minus']);
    }
    return out;
  }
  // Wirkung eines Dings als Zeilen für das Fenster (09.12.2026), mit denselben Zeichen wie bei „Das bringt dir“.
  function fxLines(f) {
    const out = [];
    if (!f) return out;
    if (f.kraft) out.push(['🌙', 'Kraft +' + f.kraft + ' jede Nacht']);
    if (f.hunger) out.push(['🍲', 'Satt sinkt nachts um ' + -f.hunger + ' weniger']);
    if (f.xp) out.push(['📖', 'Jede Schicht zählt ' + XP_WORD[f.xp === true ? 1 : f.xp] + ' für die Erfahrung']);
    if (f.pay) out.push(['🪙', 'Lohn +' + Math.round(f.pay * 100) + ' % bei jeder Arbeit']);
    if (f.morning) out.push(['☀️', 'Jeden Morgen ' + f.morning + ' Münzen mehr']);
    if (f.weg) out.push(['🚲', 'Jede Schicht kostet ' + f.weg + ' Kraft weniger']);
    return out;
  }
  // Drei Stufen nebeneinander: die erreichte hervorgehoben, die nächste mit Pfeil davor (09.12.2026).
  function ladderHtml(g, lvl, owned) {
    return '<div class="up-ladder">' + [1, 2, 3].map((n) =>
      '<div class="up-step ' + (n < lvl ? 'done' : n === lvl ? 'now' : 'next') + '"><span class="up-thumb"><img src="' + upSrc(g.id, n) + '" alt="" draggable="false" onerror="this.remove()"></span>' +
      '<small>' + (n === lvl ? 'Stufe ' + n + (owned ? ' · jetzt' : ' · kaufen') : 'Stufe ' + n) + '</small></div>').join('<i class="up-chev" aria-hidden="true"></i>') + '</div>';
  }
  function gainsOf(g) {
    const out = [];
    const after = Object.assign({}, save, { owned: Object.assign({}, save.owned, { [g.id]: true }) });
    if (g.kind === 'goal') {
      const next = D.CHAPTERS[g.ch + 1];
      if (next) {
        out.push(['🏠', 'Kapitel ' + (g.ch + 1) + ': „' + next.title + '“ beginnt']);
        const jobsNext = D.JOBS.filter((j) => j.ch === g.ch + 1 && !j.flag);
        const top = Math.max(...jobsNext.map((j) => j.pay));
        out.push(['💼', jobsNext.length + ' neue Arbeiten, bis ' + top + ' Münzen je Schicht']);
        out.push(['🌙', 'Kraft jede Nacht +' + next.kraft]);
        if (next.rent) out.push(['🔑', 'Dafür ' + next.rentName + ' ' + next.rent + ' Münzen je Nacht', 'minus']);
      } else out.push(['⭐', 'Das Ziel des ganzen Spiels']);
      return out;
    }
    if (g.gain) out.push(['👓', g.gain]);
    const d0 = D.sleepDelta(save), d1 = D.sleepDelta(after);
    if (d1 !== d0) out.push(['🌙', 'Kraft jede Nacht ' + signed(d0) + ' → ' + signed(d1)]);
    const f = g.fx || {};
    if (f.hunger) out.push(['🍲', 'Satt sinkt nachts um ' + -f.hunger + ' weniger']);
    if (f.xp) out.push(['📖', 'Jede Schicht zählt ' + XP_WORD[f.xp === true ? 1 : f.xp] + ' für die Erfahrung']);
    if (f.pay) out.push(['🪙', 'Lohn +' + Math.round(f.pay * 100) + ' % bei jeder Arbeit']);
    if (f.morning) out.push(['☀️', 'Jeden Morgen ' + f.morning + ' Münzen mehr']);
    if (f.weg) {
      const k0 = D.fx(save).weg, k1 = D.fx(after).weg;
      out.push(['🚲', k1 > k0 ? 'Jede Schicht kostet ' + (k1 - k0) + ' Kraft weniger' : 'Kein Vorteil: du hast schon ein schnelleres Fahrzeug']);
    }
    for (const j of D.JOBS) {
      if (j.need !== g.id) continue;
      const vis = D.jobState(after, j);
      if (vis === 'open' && D.jobState(save, j) !== 'open') {
        const more = Math.round(j.pay - Math.max(0, ...D.JOBS.filter((x) => D.jobState(save, x) === 'open').map((x) => x.pay)));
        out.push(['💼', 'Neue Arbeit: ' + j.name + ' (' + j.pay + ' Münzen je Schicht' + (more > 0 ? ', ' + more + ' mehr als bisher' : '') + ')']);
      } else if (j.ch > (save.chapter || 1)) out.push(['💼', 'Später nötig für „' + j.name + '“ (Kapitel ' + j.ch + ')']);
    }
    if (g.id === 'kleidung' || g.id === 'fein' || g.id === 'tasche' || g.id === 'schirm') out.push(['👕', 'Deine Figur trägt es im Bild']);
    if (!out.length) out.push(['✨', 'Macht dein Zuhause schöner']);
    return out;
  }
  // Kauf-Fenster für ein Gut öffnen; auch von der Zielkarte oben aus (09.12.2026).
  function openBuy(g) {
    buying = g;
    const st = D.goodState(save, g);
    // Aufwertbare Dinge (09.12.2026): drei Stufen nebeneinander; gehört dir das Ding schon, kauft der Knopf die nächste Stufe.
    const upable = !!D.UPS[g.id];
    const lv = D.upLevel(save, g);
    const gl = D.atLevel(save, g);
    const nx = st === 'owned' ? D.upNext(save, g) : null;
    const price = nx ? nx.price : D.price(save, g);
    const missing = price - save.coins;
    $('buyName').textContent = gl.name;
    $('buyNote').textContent = nx ? nx.text : gl.text;
    $('buyLadder').innerHTML = upable ? ladderHtml(g, lv, st === 'owned') : '';
    $('buyLadder').hidden = !upable;
    $('buyPic').innerHTML = upable ? '' : cardThumb(g);
    $('buyPic').hidden = upable || !$('buyPic').innerHTML;
    $('buyLevel').hidden = !(upable && st === 'owned');
    $('buyLevel').textContent = 'Stufe ' + lv + ' von 3' + (nx ? ' · nächste: ' + nx.name : ' · höchste Stufe erreicht');
    $('buyGainTitle').textContent = nx ? 'Das bringt Stufe ' + nx.level + ':' : 'Das bringt dir:';
    const list = (nx ? upGainsOf(g, nx) : st === 'owned' && upable ? fxLines(gl.fx) : gainsOf(gl)).slice();
    if (!list.length) list.push(['✨', 'Macht dein Zuhause schöner']);
    if (upable && st === 'open') list.push(['⬆️', 'Später aufwertbar: Stufe 2 für ' + D.upPrice(g, 2) + ', Stufe 3 für ' + D.upPrice(g, 3) + ' Münzen', 'minus']);
    // Der Preis in Arbeitstagen (die Simulation zeigt: wer viel aufwertet, braucht länger bis zum Kapitelziel; darum ehrlich dazuschreiben).
    if (nx) {
      const offen = D.JOBS.filter((j) => D.jobState(save, j) === 'open');
      const schicht = offen.length ? Math.max.apply(null, offen.map((j) => D.payFor(save, j, 3))) : 0;
      if (schicht > 0) {
        const n = Math.max(1, Math.round(nx.price / schicht));
        list.push(['⏱️', n === 1 ? 'Kostet etwa eine Schicht Lohn' : 'Kostet etwa ' + n + ' Schichten Lohn', 'minus']);
      }
    }
    $('buyGain').innerHTML = list.map((x) => '<li' + (x[2] ? ' class="' + x[2] + '"' : '') + '><span>' + x[0] + '</span>' + x[1] + '</li>').join('');
    const btn = $('buyBtn');
    btn.hidden = !(nx || st === 'open');
    btn.disabled = missing > 0;
    btn.innerHTML = missing > 0 ? 'Noch ' + missing + ' Münzen' : (nx ? 'Aufwerten für <i class="coin sm"></i>' + price : 'Für <i class="coin sm"></i>' + price + ' kaufen');
    const prev = D.prevOf(g);
    $('buyOwned').textContent = st === 'owned' ? (upable ? 'Das ist die höchste Stufe.' : 'Das hast du schon.') : 'Eins nach dem anderen: Das kommt nach „' + (prev ? prev.name : '') + '“ und kostet dann ' + D.price(save, g) + ' Münzen.';
    $('buyOwned').hidden = st === 'open' || !!nx || (upable && st === 'owned');
    LF.sound('tap');
    buy.showModal();
  }
  const goodClick = (e) => {
    const b = e.target.closest('[data-good]');
    const g = b && D.good(b.dataset.good);
    if (g) openBuy(g);
  };
  $('goodsRow').addEventListener('click', goodClick);
  $('invRow').addEventListener('click', goodClick);
  $('goal').addEventListener('click', () => {
    const g = $('goal').dataset.good && D.good($('goal').dataset.good);
    if (g) openBuy(g);
  });
  $('buyClose').addEventListener('click', () => buy.close());
  $('buyBtn').addEventListener('click', () => {
    const g = buying;
    if (!g) return;
    // Aufwerten (09.12.2026): das Ding gehört dir schon, der Knopf kauft die nächste Stufe.
    if (save.owned[g.id] && D.UPS[g.id]) {
      const up = D.upgrade(save, g);
      if (!up) return;
      LF.persist();
      buy.close();
      LF.sound('buy');
      LF.buzz(30);
      render();
      LF.bump(document.querySelector('#home .coins'));
      const card = document.querySelector('[data-good="' + g.id + '"]');
      if (card) card.classList.add('up-pop');
      const fxNow = D.fxText(D.atLevel(save, g));
      LF.toast(up.name + ' · Stufe ' + up.level + (fxNow ? ': ' + fxNow + '.' : '.'));
      return;
    }
    const res = D.buy(save, g);
    if (!res) return;
    LF.persist();
    buy.close();
    LF.sound('buy');
    LF.buzz(20);
    render();
    LF.bump(document.querySelector('#home .coins'));
    if (res.goal && res.from === 1) {
      tell('Ein Schlüssel', 'Die Vermieterin zählt die Kaution zweimal. Dann legt sie dir einen Schlüssel in die Hand.\n\nEin Zimmer. Eine Tür, die du abschließen kannst. Ein Bett. Du stehst lange am Fenster und siehst hinunter zur Brücke.\n\nKapitel 1 ist geschafft. Du hast ' + save.day + ' Tage gebraucht.',
        [{ label: 'Weiter', primary: true, pick: () => story.close() }], isoAussenSrc(AUSSEN[1]), 'Kapitel 1 geschafft');
    } else if (res.goal && res.from < D.LAST_CHAPTER) {
      const st = D.goalStory(save, res.from, res.days);
      tell(st.title, st.text, [{ label: 'Weiter', primary: true, pick: () => story.close() }], isoAussenSrc(AUSSEN[res.from]), 'Kapitel ' + res.from + ' geschafft');
    } else if (res.goal) {
      tellSteps(D.finale(save), 0, render);
    } else {
      const fx = D.fxText(g);
      LF.toast(g.name + ' gekauft.' + (fx ? ' ' + fx + '.' : ''));
      if (g.id === 'kleidung' || g.id === 'fein' || g.id === 'tasche' || g.id === 'schirm') shineFigure();
    }
  });

  // ---------- Arbeit ----------
  const jobs = $('jobDialog');
  function openJobs() {
    const ch = chapterNo();
    // Erst die Arbeit des laufenden Kapitels, dann die des vorigen.
    const list = D.JOBS.filter((j) => j.ch === ch).concat(D.JOBS.filter((j) => j.ch !== ch));
    $('jobList').innerHTML = list.map((job) => {
      const st = D.jobState(save, job);
      if (st === 'hidden') return '';
      const lvl = LF.jobLevel(job);
      const k = LF.shiftKraft(job);
      // Seit 09.12.2026: Job-Ding links, Lohn als Münzchip, Brettgröße als kleines Brett mit Kraft darunter, Erfahrung unter dem Text.
      return '<button class="job"' + (st === 'locked' ? ' disabled' : '') + ' data-job="' + job.id + '">' +
        '<span class="job-pic">' + imgOpt('img/job_' + job.id + '.webp') + '</span>' +
        '<span class="job-main"><b>' + job.name + '</b><small>' + (st === 'locked' ? job.needText : job.text) + '</small>' +
        (lvl && st !== 'locked' ? '<small class="job-meta">Erfahrung ' + lvl + '</small>' : '') + '</span>' +
        '<span class="job-pay"><b class="pay-chip"><i class="coin sm"></i>bis ' + LF.payFor(job, 3) + '</b>' +
        '<small class="job-size"><i class="mini-board" style="--n:' + job.size + '"></i>' + job.size + ' × ' + job.size + '</small>' +
        (k ? '<small class="job-kraft">Kraft −' + k + '</small>' : '') + '</span></button>';
    }).join('');
    $('jobNote').textContent = save.kraft < TIRED_BELOW ? 'Du bist erschöpft: heute nur drei Viertel vom Lohn. Leichtere Arbeit kostet weniger Kraft, oder kauf dir Energie.'
      : ch >= 2 ? 'Größeres Rätsel heißt mehr Lohn, kostet aber mehr Kraft. Ohne Tipp und ohne Fehler gibt es den vollen Lohn.'
      : 'Schwerere Arbeit heißt größeres Rätsel und mehr Lohn. Ohne Tipp und ohne Fehler gibt es den vollen Lohn.';
    jobs.showModal();
  }
  $('jobList').addEventListener('click', (e) => {
    const b = e.target.closest('.job');
    if (!b || b.disabled) return;
    jobs.close();
    LF.sound('tap');
    LF.play(b.dataset.job);
  });
  $('jobClose').addEventListener('click', () => jobs.close());

  // Wird vom Rätsel aufgerufen, wenn die Schicht geschafft ist.
  LF.shiftDone = function (job, stars, pay, extra) {
    const res = D.shiftDone(save, job, stars, pay, extra);
    LF.clamp();
    LF.persist();
    return res;
  };

  // ---------- Nacht ----------
  function sleep() {
    const night = $('night');
    const info = D.night(save);
    LF.clamp();
    LF.persist();

    // Nacht als kurzer Mondmoment (09.12.2026): Mond steigt auf, Sterne funkeln, „Gute Nacht“ über dem neuen Tag.
    LF.setZeit('nacht');
    LF.sound('night');
    $('nightText').textContent = 'Tag ' + save.day;
    night.classList.add('show');
    const t0 = Date.now();
    let t1, t2, rendered = false, ended = false;
    const draw = () => { if (!rendered) { rendered = true; render(); } };
    const end = () => {
      if (ended) return;
      ended = true;
      draw();
      night.removeEventListener('click', skip);
      night.classList.remove('show');
      LF.setZeit('morgen');
      setTimeout(() => morning(info), 350);
    };
    // Tippen überspringt den Mondmoment (nicht in der ersten Dreiviertelsekunde: ein Doppeltippen auf „Schlafen gehen“ soll ihn nicht verschlucken).
    function skip() {
      if (Date.now() - t0 < 750) return;
      clearTimeout(t1);
      clearTimeout(t2);
      end();
    }
    night.addEventListener('click', skip);
    t1 = setTimeout(draw, 600);
    t2 = setTimeout(end, 1750);
  }

  function morning(info) {
    const next = () => {
      const ev = dueEvent();
      if (ev) runEvent(ev);
    };
    if (info.collapsed) {
      tell('Zusammengebrochen', 'Dir wird schwarz vor Augen. Als du aufwachst, sitzt du in der Suppenküche, und jemand hält dir einen Teller hin.\n\nDu hast einen ganzen Tag verloren' + (info.lost ? ' und ' + info.lost + ' Münzen' : '') + '. Aber du bist wieder auf den Beinen.',
        [{ label: 'Weiter', primary: true, pick: () => { story.close(); next(); } }]);
      return;
    }
    const ch = chapterNo();
    let text = 'Du hast ' + info.place + ' geschlafen. Kraft ' + (info.d >= 0 ? '+' : '−') + Math.abs(info.d);
    if (info.rent && !info.rentMissed) text += ' · ' + D.chapter(save).rentName + ' −' + info.rent;
    if (info.dog) {
      text += ch === 1 ? ' · Knick hat Flaschen gefunden: +' + info.dog + ' Münzen'
        : ' · Am Morgen: +' + info.dog + ' Münzen' + (save.flags.hund ? ' (Knick hat Pfand gefunden)' : '');
    }
    if (info.firma) text += ' · Deine Firma hat eingebracht: +' + info.firma;
    if (info.zins) text += ' · Zinsen: +' + info.zins;
    if (info.daily) text += ' · Tagesaufgabe geschafft: +' + info.daily;
    if (info.news) text += ' · Neuigkeit: ' + info.news;
    if (info.rentMissed) {
      text = D.chapter(save).rentMiss + ' Deine Münzen sind weg, und vor Sorgen hast du kaum geschlafen: Kraft −' + D.RENT_MISS_KRAFT + '.';
      LF.toast(text, 6000);
    } else {
      LF.toast(text);
    }
    next();
  }

  $('mainBtn').addEventListener('click', () => {
    LF.sound('tap');
    if (save.phase === 'abend') sleep();
    else if (save.board) LF.play(save.board.job);
    else openJobs();
  });

  // ---------- Figur anlegen ----------
  const create = $('createDialog');
  create.addEventListener('cancel', (e) => e.preventDefault());
  let pickedLook = 0;
  let pickedDog = 0;
  function renderLooks() {
    let figs = '';
    for (let i = 0; i < FIGURES; i++) {
      figs += '<button class="look' + (i === pickedLook ? ' on' : '') + '" data-look="' + i + '" aria-label="Figur ' + (i + 1) + '">' +
        '<img src="' + isoFigSrc(i, 'alt') + '" alt="" draggable="false"' + fallback(figSrc(i, 'alt')) + '></button>';
    }
    $('lookRow').innerHTML = figs;
    $('dogRow').innerHTML = DOGS.map((d, i) =>
      '<button class="look dog' + (i === pickedDog ? ' on' : '') + '" data-dog="' + i + '" aria-label="' + d.name + '">' +
      '<img src="' + isoDogSrc(i) + '" alt="" draggable="false"' + fallback(dogSrc(i)) + '></button>').join('');
  }
  function pickFrom(e) {
    const b = e.target.closest('.look');
    if (!b) return;
    if (b.dataset.dog !== undefined) pickedDog = Number(b.dataset.dog);
    else pickedLook = Number(b.dataset.look);
    LF.sound('tap');
    renderLooks();
  }
  $('lookRow').addEventListener('click', pickFrom);
  $('dogRow').addEventListener('click', pickFrom);
  $('createBtn').addEventListener('click', () => {
    save.name = ($('nameInput').value || '').trim().slice(0, 14) || 'Mika';
    save.look = pickedLook;
    save.dog = pickedDog;
    save.created = true;
    LF.persist();
    create.close();
    render();
    tell('Unter der Brücke', 'Es ist noch dunkel. Über dir rauscht der Verkehr, neben dir der Fluss. Du hast einen Karton, eine dünne Jacke und leere Taschen.\n\nAm Ufer liegen Pfandflaschen, jede bringt ein paar Münzen. Heute musst du etwas essen. Und irgendwann willst du hier raus.',
      [{ label: 'Aufstehen', primary: true, pick: () => { story.close(); LF.afterIntro(); } }], 'img/iso/lager_1.jpg', 'Kapitel 1');
  });

  LF.startLife = function () {
    render();
    if (!save.created) {
      renderLooks();
      create.showModal();
    } else if (save.phase === 'morgen' && !save.board) {
      const ev = dueEvent();
      if (ev) runEvent(ev);
    }
  };
})();
