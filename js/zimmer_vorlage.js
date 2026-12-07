/* Die Welt: Gebiet 1 „Dein Zimmer“ als gezeichnete Szene, der Laden und der Startbildschirm. */
(function () {
  'use strict';
  const LF = window.LF;
  const save = LF.save;
  const $ = (id) => document.getElementById(id);

  function mix(hex, to, t) {
    const a = parseInt(hex.slice(1), 16);
    const b = parseInt(to.slice(1), 16);
    const ch = (s) => Math.round(((a >> s) & 255) * (1 - t) + ((b >> s) & 255) * t);
    return 'rgb(' + ch(16) + ',' + ch(8) + ',' + ch(0) + ')';
  }
  const dark = (h, t) => mix(h, '#000000', t);
  const light = (h, t) => mix(h, '#ffffff', t);

  const wireY = (x) => 12 + 11 * Math.abs(Math.sin((Math.PI * x) / 120));
  const BULBS = Array.from({ length: 12 }, (_, k) => 15 + 30 * k);
  const CHAINS = [['#ffd766'], ['#ff8a8a', '#ffd766', '#8fe0a8', '#8fc1ff'], ['#cfe8ff', '#e3d4ff']];

  // Jeder Gegenstand: Preis, 3 Varianten (Farbfleck), Ausschnitt für die Vorschau, Zeichnung, Platz für das Plus-Zeichen.
  const ITEMS = [
    {
      id: 'lampe', name: 'Stehlampe', price: 30, swatches: ['#ffb85c', '#ff8fb8', '#7fdcc8'], box: [128, 88, 88, 134], at: [172, 150],
      draw: (v, s) => {
        const c = s[v];
        return '<ellipse cx="172" cy="214" rx="15" ry="4.5" fill="#24224a"/>' +
          '<rect x="170.5" y="124" width="3" height="90" rx="1.5" fill="#e3def2"/>' +
          '<path d="M156 126 L188 126 L181 98 L163 98 Z" fill="' + c + '"/>' +
          '<path d="M156 126 L188 126 L186.6 120 L157.4 120 Z" fill="' + dark(c, 0.16) + '"/>';
      },
      glow: () => '<circle cx="172" cy="128" r="84" fill="url(#warm)"/>',
    },
    {
      id: 'teppich', name: 'Teppich', price: 40, swatches: ['#ff8a7a', '#6fb7f5', '#8bd49a'], box: [82, 212, 206, 52], at: [112, 240],
      draw: (v, s) => {
        const c = s[v];
        return '<ellipse cx="185" cy="238" rx="98" ry="19" fill="' + c + '"/>' +
          '<ellipse cx="185" cy="238" rx="82" ry="14" fill="none" stroke="' + light(c, 0.5) + '" stroke-width="2" stroke-dasharray="6 5"/>' +
          '<ellipse cx="185" cy="238" rx="48" ry="8" fill="' + dark(c, 0.14) + '"/>';
      },
    },
    {
      id: 'pflanze', name: 'Pflanze', price: 50, swatches: ['#ff9d6e', '#f2efe9', '#7d8cf5'], box: [172, 136, 58, 84], at: [201, 186],
      draw: (v, s) => {
        const c = s[v];
        return '<path d="M201 196 C188 180 186 164 192 152 C200 164 203 180 201 196Z" fill="#4fae6a"/>' +
          '<path d="M201 196 C214 182 218 166 213 154 C204 166 200 182 201 196Z" fill="#62c47c"/>' +
          '<path d="M201 196 C198 176 199 156 202 142 C207 158 206 178 201 196Z" fill="#7ad38f"/>' +
          '<path d="M189 194 L213 194 L210 215 L192 215 Z" fill="' + c + '"/>' +
          '<rect x="187" y="191" width="28" height="6" rx="3" fill="' + dark(c, 0.14) + '"/>';
      },
    },
    {
      id: 'bett', name: 'Bett', price: 60, swatches: ['#7d8cf5', '#ff8fb8', '#5fc9b5'], box: [6, 120, 150, 90], at: [84, 170],
      draw: (v, s) => {
        const c = s[v];
        return '<rect x="18" y="194" width="6" height="9" fill="#7a573f"/><rect x="136" y="194" width="6" height="9" fill="#7a573f"/>' +
          '<rect x="12" y="126" width="11" height="72" rx="5" fill="#a9795a"/>' +
          '<rect x="12" y="174" width="136" height="22" rx="6" fill="#a9795a"/>' +
          '<rect x="22" y="158" width="124" height="20" rx="8" fill="#f3eefc"/>' +
          '<rect x="27" y="146" width="36" height="17" rx="8" fill="#ffffff"/>' +
          '<rect x="64" y="154" width="84" height="32" rx="9" fill="' + c + '"/>' +
          '<rect x="64" y="154" width="12" height="32" rx="6" fill="' + light(c, 0.35) + '"/>' +
          '<rect x="140" y="150" width="9" height="48" rx="4" fill="#94684c"/>';
      },
    },
    {
      id: 'bild', name: 'Bild', price: 60, swatches: ['#ffb37a', '#7cc8ff', '#9bdc9f'], box: [32, 50, 80, 66], at: [72, 83],
      draw: (v, s) => {
        const c = s[v];
        return '<rect x="40" y="58" width="64" height="50" rx="4" fill="#f6ecd9"/>' +
          '<rect x="45" y="63" width="54" height="40" rx="2" fill="' + c + '"/>' +
          '<circle cx="86" cy="75" r="6" fill="#fff6c9"/>' +
          '<path d="M45 103 L62 80 L74 94 L84 84 L99 103 Z" fill="' + dark(c, 0.38) + '"/>';
      },
    },
    {
      id: 'regal', name: 'Regal', price: 80, swatches: ['#ff8a7a', '#7d8cf5', '#62c47c'], box: [142, 42, 88, 52], at: [186, 64],
      draw: (v, s) => {
        const c = s[v];
        return '<path d="M158 79 v8 M214 79 v8" stroke="#bfa27c" stroke-width="3" stroke-linecap="round"/>' +
          '<rect x="150" y="74" width="72" height="5" rx="2" fill="#e6cfae"/>' +
          '<rect x="156" y="52" width="7" height="22" rx="1" fill="' + c + '"/>' +
          '<rect x="164" y="56" width="6" height="18" rx="1" fill="' + light(c, 0.4) + '"/>' +
          '<rect x="171" y="50" width="8" height="24" rx="1" fill="' + dark(c, 0.22) + '"/>' +
          '<rect x="180" y="58" width="6" height="16" rx="1" fill="#f4efe6"/>' +
          '<rect x="188" y="54" width="6" height="20" rx="1" fill="' + c + '" transform="rotate(12 191 74)"/>' +
          '<rect x="205.5" y="55" width="5" height="7" fill="#f4efe6"/><circle cx="208" cy="67" r="7" fill="#f4efe6"/>';
      },
    },
    {
      id: 'schreibtisch', name: 'Schreibtisch', price: 100, swatches: ['#d59a63', '#f1ede6', '#8d7ad6'], box: [224, 136, 126, 84], at: [287, 190],
      draw: (v, s) => {
        const c = s[v];
        return '<rect x="238" y="166" width="5" height="48" fill="' + dark(c, 0.28) + '"/><rect x="331" y="166" width="5" height="48" fill="' + dark(c, 0.28) + '"/>' +
          '<rect x="262" y="194" width="3" height="20" fill="#3b3768"/><rect x="281" y="194" width="3" height="20" fill="#3b3768"/>' +
          '<rect x="258" y="188" width="30" height="7" rx="3.5" fill="#5a55a0"/>' +
          '<rect x="296" y="168" width="40" height="18" rx="2" fill="' + dark(c, 0.14) + '"/><circle cx="316" cy="177" r="2" fill="' + dark(c, 0.42) + '"/>' +
          '<rect x="232" y="160" width="110" height="8" rx="3" fill="' + c + '"/>' +
          '<rect x="252" y="143" width="28" height="16" rx="2" fill="#2a2850"/><rect x="254" y="145" width="24" height="12" rx="1" fill="#9fd8ff"/>' +
          '<rect x="248" y="158" width="36" height="3" rx="1.5" fill="#cfcbe6"/>' +
          '<rect x="302" y="151" width="9" height="9" rx="2" fill="#ffffff"/>';
      },
      glow: () => '<circle cx="266" cy="152" r="26" fill="#9fd8ff" opacity="0.22"/>',
    },
    {
      id: 'lichterkette', name: 'Lichterkette', price: 120, swatches: ['#ffd766', '#ff8a8a', '#cfe8ff'], box: [0, 2, 360, 40], at: [300, 24],
      draw: (v) => {
        const cols = CHAINS[v];
        let pts = '';
        for (let x = 0; x <= 360; x += 6) pts += x + ',' + wireY(x).toFixed(1) + ' ';
        let out = '<polyline points="' + pts + '" fill="none" stroke="#211f45" stroke-width="1.5"/>';
        BULBS.forEach((x, k) => {
          out += '<circle cx="' + x + '" cy="' + (wireY(x) + 4).toFixed(1) + '" r="3.6" fill="' + cols[k % cols.length] + '"/>';
        });
        return out;
      },
      glow: (v) => {
        const cols = CHAINS[v];
        return BULBS.map((x, k) => '<circle cx="' + x + '" cy="' + (wireY(x) + 4).toFixed(1) + '" r="11" fill="' + cols[k % cols.length] + '" opacity="0.3"/>').join('');
      },
    },
  ];
  const BY_ID = {};
  ITEMS.forEach((it) => { BY_ID[it.id] = it; });
  const DRAW_ORDER = ['bild', 'regal', 'lichterkette', 'teppich', 'bett', 'schreibtisch', 'pflanze', 'lampe'].map((id) => BY_ID[id]);
  const SET_BONUS = 100;

  const isOwned = (it) => save.owned[it.id] !== undefined;
  const ownedCount = () => ITEMS.filter(isOwned).length;
  const brightness = () => ownedCount() / ITEMS.length;

  // Nächstes Ziel: der günstigste Gegenstand, der noch fehlt.
  LF.nextGoal = function () {
    const it = ITEMS.filter((i) => !isOwned(i)).sort((a, b) => a.price - b.price)[0];
    return it ? { item: it, missing: Math.max(0, it.price - save.coins) } : null;
  };

  // ---------- Szene ----------
  const DEFS =
    '<defs>' +
    '<linearGradient id="wall" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#4a4f96"/><stop offset="1" stop-color="#5d5aa6"/></linearGradient>' +
    '<linearGradient id="floor" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#8a6478"/><stop offset="1" stop-color="#6a4a66"/></linearGradient>' +
    '<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#141a4a"/><stop offset="1" stop-color="#3b3f8f"/></linearGradient>' +
    '<radialGradient id="warm"><stop offset="0" stop-color="#ffe9a8" stop-opacity="0.8"/><stop offset="0.5" stop-color="#ffdf90" stop-opacity="0.28"/><stop offset="1" stop-color="#ffdf90" stop-opacity="0"/></radialGradient>' +
    '</defs>';

  const ROOM =
    '<rect width="360" height="196" fill="url(#wall)"/>' +
    '<rect y="150" width="360" height="46" fill="#000" opacity="0.07"/><rect y="149" width="360" height="2" fill="#fff" opacity="0.1"/>' +
    '<rect y="195" width="360" height="75" fill="url(#floor)"/>' +
    '<path d="M0 218 H360 M0 244 H360 M70 195 V218 M210 195 V218 M140 218 V244 M290 218 V244 M40 244 V270 M230 244 V270" stroke="#000" stroke-opacity="0.13"/>' +
    '<rect y="190" width="360" height="6" fill="#3a3a7c"/>' +
    '<rect x="236" y="34" width="88" height="86" rx="7" fill="#ece8f8"/>' +
    '<rect x="242" y="40" width="76" height="74" rx="3" fill="url(#sky)"/>' +
    '<circle cx="254" cy="52" r="1.2" fill="#fff"/><circle cx="270" cy="84" r="1" fill="#fff"/><circle cx="262" cy="66" r="0.9" fill="#fff"/><circle cx="308" cy="98" r="1.1" fill="#fff"/><circle cx="286" cy="48" r="0.8" fill="#fff"/>' +
    '<rect x="278" y="40" width="4" height="74" fill="#ece8f8"/><rect x="242" y="75" width="76" height="4" fill="#ece8f8"/>' +
    '<rect x="230" y="118" width="100" height="7" rx="3" fill="#dcd6ee"/>';

  const MOON =
    '<path d="M236 125 L324 125 L300 270 L150 270 Z" fill="#cfdcff" opacity="0.07"/>' +
    '<circle cx="298" cy="60" r="17" fill="#fff6d0" opacity="0.22"/><circle cx="298" cy="60" r="9" fill="#fff6d0"/>';

  function sceneSVG(justBought, startDark) {
    let back = '';
    let glows = '';
    let markers = '';
    DRAW_ORDER.forEach((it) => {
      if (!isOwned(it)) return;
      const v = save.owned[it.id];
      back += '<g class="item' + (justBought === it.id ? ' pop' : '') + '" data-item="' + it.id + '">' + it.draw(v, it.swatches) + '</g>';
      if (it.glow) glows += it.glow(v);
    });
    ITEMS.forEach((it) => {
      if (isOwned(it)) return;
      const can = save.coins >= it.price;
      markers += '<g class="marker' + (can ? ' can' : '') + '" data-item="' + it.id + '" transform="translate(' + it.at[0] + ' ' + it.at[1] + ')" role="button" aria-label="' + it.name + ' kaufen">' +
        '<circle r="20" fill="transparent"/><circle class="ring" r="11"/><path d="M-4.5 0H4.5M0 -4.5V4.5"/></g>';
    });
    return '<svg viewBox="0 0 360 270" role="img" aria-label="Dein Zimmer">' + DEFS + ROOM + back +
      '<rect class="dark" width="360" height="270" fill="#0d0a2a" opacity="' + startDark + '"/>' +
      '<g class="lights">' + MOON + glows + '</g>' + markers + '</svg>';
  }

  function preview(it, v) {
    const b = it.box;
    return '<svg viewBox="' + b.join(' ') + '" aria-hidden="true">' + it.draw(v, it.swatches) + '</svg>';
  }

  const darkFor = (b) => (0.62 * (1 - b)).toFixed(3);

  // ---------- Startbildschirm ----------
  let shownBrightness = null;

  LF.renderHome = function (justBought) {
    const b = brightness();
    const from = shownBrightness === null ? b : shownBrightness;
    shownBrightness = b;
    const scene = $('scene');
    scene.innerHTML = sceneSVG(justBought, darkFor(from));
    if (from !== b) {
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const d = scene.querySelector('.dark');
        if (d) d.setAttribute('opacity', darkFor(b));
      }));
    }

    const level = save.unlocked;
    const st = LF.stage(level);
    $('stageLabel').textContent = 'Gebiet 1';
    $('areaName').textContent = LF.areaName(1);
    const pct = Math.round(b * 100);
    $('brightText').textContent = 'leuchtet zu ' + pct + ' %';
    $('brightBar').style.width = pct + '%';
    LF.showCoins();

    // Ziel
    const goal = LF.nextGoal();
    const g = $('goal');
    if (goal) {
      const done = Math.min(1, save.coins / goal.item.price);
      g.dataset.item = goal.item.id;
      g.classList.toggle('ready', goal.missing === 0);
      g.innerHTML = '<span class="goal-icon">' + preview(goal.item, 0) + '</span><span class="goal-text"><b>' +
        (goal.missing === 0 ? goal.item.name + ' – jetzt kaufen!' : 'Nächstes Ziel: ' + goal.item.name) + '</b><small>' +
        (goal.missing === 0 ? 'Du hast genug Münzen.' : 'Noch ' + goal.missing + ' Münzen') + '</small>' +
        '<span class="bar"><i style="width:' + Math.round(done * 100) + '%"></i></span></span>';
      g.disabled = false;
    } else {
      g.dataset.item = '';
      g.classList.remove('ready');
      g.disabled = true;
      g.innerHTML = '<span class="goal-text"><b>Zimmer komplett eingerichtet!</b><small>' +
        (save.stars[10] ? 'Das nächste Gebiet „' + LF.areaName(2) + '“ kommt mit dem nächsten Ausbau.' : 'Das Meisterrätsel (Level 10) öffnet „' + LF.areaName(2) + '“.') + '</small></span>';
    }

    // Laden
    $('shop').innerHTML = ITEMS.map((it) => {
      const own = isOwned(it);
      const can = save.coins >= it.price;
      return '<button class="card' + (own ? ' owned' : can ? ' can' : '') + '" data-item="' + it.id + '">' +
        '<span class="card-pic">' + preview(it, own ? save.owned[it.id] : 0) + '</span>' +
        '<span class="card-name">' + it.name + '</span>' +
        (own ? '<span class="card-price done">gekauft</span>' : '<span class="card-price"><i class="coin sm"></i>' + it.price + '</span>') +
        '</button>';
    }).join('');

    // Levelweg der aktuellen Stufe
    const first = (st - 1) * 10 + 1;
    let path = '';
    for (let l = first; l < first + 10; l++) {
      const stars = save.stars[l] || 0;
      const cls = ['dot'];
      if (stars) cls.push('done');
      if (l === level) cls.push('current');
      if (l > level) cls.push('locked');
      if (LF.isMaster(l)) cls.push('master');
      path += '<button class="' + cls.join(' ') + '" data-level="' + l + '"' + (l > level ? ' disabled' : '') + ' aria-label="Level ' + l + (stars ? ', ' + stars + ' Sterne' : '') + '">' +
        '<b>' + l + '</b><span class="mini">' + '★'.repeat(stars) + '<i>' + '★'.repeat(3 - stars) + '</i></span></button>';
    }
    $('path').innerHTML = path;
    $('pathLabel').textContent = 'Stufe ' + st + ' · ' + LF.sizeForLevel(first) + ' × ' + LF.sizeForLevel(first);
    const cur = $('path').querySelector('.current');
    if (cur) cur.scrollIntoView({ block: 'nearest', inline: 'center' });

    $('playTitle').textContent = (LF.isMaster(level) ? 'Meisterrätsel ' : 'Level ') + level + ' spielen';
    $('playSub').textContent = LF.sizeForLevel(level) + ' × ' + LF.sizeForLevel(level) + ' · bis zu ' + LF.reward(level, 3) + ' Münzen';
  };

  // ---------- Kaufen ----------
  const dlg = $('buyDialog');
  let buying = null;
  let variant = 0;

  function renderBuy() {
    const it = buying;
    const own = isOwned(it);
    $('buyName').textContent = it.name;
    $('buyPic').innerHTML = preview(it, variant);
    $('buySwatches').innerHTML = it.swatches.map((c, i) =>
      '<button class="swatch' + (i === variant ? ' on' : '') + '" data-v="' + i + '" style="--s:' + c + '" aria-label="Variante ' + (i + 1) + '"></button>').join('');
    const btn = $('buyBtn');
    const missing = it.price - save.coins;
    if (own) {
      btn.disabled = variant === save.owned[it.id];
      btn.innerHTML = 'Farbe übernehmen';
      $('buyNote').textContent = 'Gehört dir schon. Die Farbe kannst du jederzeit kostenlos wechseln.';
    } else if (missing > 0) {
      btn.disabled = true;
      btn.innerHTML = 'Noch ' + missing + ' Münzen';
      $('buyNote').textContent = 'Kostet ' + it.price + ' Münzen. Löse das nächste Level, dann reicht es bald.';
    } else {
      btn.disabled = false;
      btn.innerHTML = 'Für <i class="coin sm"></i>' + it.price + ' kaufen';
      $('buyNote').textContent = 'Such dir eine Farbe aus.';
    }
  }

  LF.openBuy = function (id) {
    const it = BY_ID[id];
    if (!it) return;
    buying = it;
    variant = isOwned(it) ? save.owned[it.id] : 0;
    renderBuy();
    LF.sound('tap');
    dlg.showModal();
  };

  $('buySwatches').addEventListener('click', (e) => {
    const s = e.target.closest('.swatch');
    if (!s) return;
    variant = Number(s.dataset.v);
    LF.sound('tap');
    renderBuy();
  });

  $('buyBtn').addEventListener('click', () => {
    const it = buying;
    const wasOwned = isOwned(it);
    if (!wasOwned) {
      if (save.coins < it.price) return;
      save.coins -= it.price;
    }
    save.owned[it.id] = variant;
    let bonus = false;
    if (ownedCount() === ITEMS.length && !save.bonus.zimmer) {
      save.bonus.zimmer = true;
      save.coins += SET_BONUS;
      bonus = true;
    }
    LF.persist();
    dlg.close();
    LF.sound('buy');
    LF.buzz(20);
    LF.renderHome(it.id);
    LF.bump(document.querySelector('#home .coins'));
    if (bonus) LF.toast('Zimmer komplett! Bonus: ' + SET_BONUS + ' Münzen');
    else if (!wasOwned) LF.toast(it.name + ' gekauft – dein Zimmer wird heller.');
  });
  $('buyClose').addEventListener('click', () => dlg.close());

  // Klicks auf Szene, Laden und Ziel öffnen alle denselben Kauf-Dialog.
  ['scene', 'shop'].forEach((id) => {
    $(id).addEventListener('click', (e) => {
      const t = e.target.closest('[data-item]');
      if (t) LF.openBuy(t.dataset.item);
    });
  });
  $('goal').addEventListener('click', () => { if ($('goal').dataset.item) LF.openBuy($('goal').dataset.item); });

  let toastTimer = 0;
  LF.toast = function (text) {
    const t = $('toast');
    t.textContent = text;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2600);
  };
})();
