// ERZEUGT von tools/sprache.js aus js/generator.js – nicht von Hand ändern
/*
 * Rätsel-Generator für Lichterfeld.
 * Regeln: genau ein Licht je Zeile, je Spalte und je Farbfeld; Lichter berühren sich nicht (auch nicht diagonal).
 * Jedes erzeugte Rätsel hat genau eine Lösung. Gleicher Startwert (seed) ergibt immer dasselbe Rätsel.
 * Läuft im Browser (window.LichtGen) und in Node (module.exports).
 */
(function (root) {
  'use strict';

  function rng(seed) {
    let a = seed >>> 0;
    return function () {
      a = (a + 0x6d2b79f5) >>> 0;
      let t = a;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shuffle(arr, rnd) {
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  // Zufällige gültige Aufstellung: sol[zeile] = spalte.
  function makeSolution(n, rnd) {
    const sol = new Array(n).fill(-1);
    const used = new Array(n).fill(false);
    function place(r) {
      if (r === n) return true;
      const cols = shuffle(Array.from({ length: n }, (_, i) => i), rnd);
      for (const c of cols) {
        if (used[c]) continue;
        if (r > 0 && Math.abs(sol[r - 1] - c) <= 1) continue;
        sol[r] = c;
        used[c] = true;
        if (place(r + 1)) return true;
        used[c] = false;
      }
      sol[r] = -1;
      return false;
    }
    return place(0) ? sol : null;
  }

  function neighbors4(n, i) {
    const r = Math.floor(i / n);
    const c = i % n;
    const out = [];
    if (r > 0) out.push(i - n);
    if (r < n - 1) out.push(i + n);
    if (c > 0) out.push(i - 1);
    if (c < n - 1) out.push(i + 1);
    return out;
  }

  // Farbfelder wachsen von den Lichtern der Lösung aus, unterschiedlich schnell, damit die Felder verschieden groß werden.
  function growRegions(n, sol, rnd) {
    const reg = new Array(n * n).fill(-1);
    const weight = [];
    for (let r = 0; r < n; r++) {
      reg[r * n + sol[r]] = r;
      weight.push(0.6 + rnd() * 1.4);
    }
    let remaining = n * n - n;
    while (remaining > 0) {
      const cells = [];
      const regs = [];
      let total = 0;
      for (let i = 0; i < n * n; i++) {
        if (reg[i] !== -1) continue;
        for (const j of neighbors4(n, i)) {
          if (reg[j] === -1) continue;
          cells.push(i);
          regs.push(reg[j]);
          total += weight[reg[j]];
        }
      }
      let pick = rnd() * total;
      let k = 0;
      for (; k < cells.length - 1; k++) {
        pick -= weight[regs[k]];
        if (pick <= 0) break;
      }
      reg[cells[k]] = regs[k];
      remaining--;
    }
    return reg;
  }

  // Findet bis zu `limit` Lösungen.
  function solve(n, reg, limit) {
    const sols = [];
    const cur = new Array(n).fill(-1);
    const colUsed = new Array(n).fill(false);
    const regUsed = new Array(n).fill(false);
    (function rec(r) {
      if (sols.length >= limit) return;
      if (r === n) {
        sols.push(cur.slice());
        return;
      }
      for (let c = 0; c < n; c++) {
        if (colUsed[c]) continue;
        if (r > 0 && Math.abs(cur[r - 1] - c) <= 1) continue;
        const g = reg[r * n + c];
        if (regUsed[g]) continue;
        colUsed[c] = regUsed[g] = true;
        cur[r] = c;
        rec(r + 1);
        colUsed[c] = regUsed[g] = false;
      }
    })(0);
    return sols;
  }

  // Bleibt Farbfeld g zusammenhängend, wenn Zelle `removed` wegfällt?
  function staysConnected(n, reg, g, removed, start) {
    let size = 0;
    for (let i = 0; i < n * n; i++) if (reg[i] === g) size++;
    const seen = new Set([start]);
    const queue = [start];
    while (queue.length) {
      const i = queue.pop();
      for (const j of neighbors4(n, i)) {
        if (j === removed || reg[j] !== g || seen.has(j)) continue;
        seen.add(j);
        queue.push(j);
      }
    }
    return seen.size === size - 1;
  }

  function same(a, b) {
    for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false;
    return true;
  }

  // Kleiner ist besser: Einzelzellen-Felder verraten die Lösung, ein Riesenfeld macht das Brett eintönig.
  function quality(n, reg) {
    const sizes = new Array(n).fill(0);
    for (let i = 0; i < n * n; i++) sizes[reg[i]]++;
    let singles = 0;
    let max = 0;
    for (const s of sizes) {
      if (s === 1) singles++;
      if (s > max) max = s;
    }
    return singles * 10 + Math.max(0, max - Math.round(n * n * 0.3));
  }

  // Wie schwer ist das Rätsel für einen Menschen? Löst es mit immer stärkeren Schlüssen:
  // 1 = nur „in dieser Zeile/Spalte/Farbe ist nur noch ein Feld frei“ (mit den Punkten fast von selbst),
  // 2 = dazu „alle freien Felder einer Farbe liegen in einer Zeile oder Spalte“ (und umgekehrt),
  // 3 = dazu „ein Licht hier würde eine andere Zeile/Spalte/Farbe ganz zusperren“, 4 = schwerer.
  function rate(n, reg) {
    const N = n * n;
    const units = [];
    for (let r = 0; r < n; r++) units.push(Array.from({ length: n }, (_, c) => r * n + c));
    for (let c = 0; c < n; c++) units.push(Array.from({ length: n }, (_, r) => r * n + c));
    for (let g = 0; g < n; g++) units.push([]);
    for (let i = 0; i < N; i++) units[2 * n + reg[i]].push(i);
    const unitsOf = Array.from({ length: N }, (_, i) => [Math.floor(i / n), n + (i % n), 2 * n + reg[i]]);
    const cand = new Array(N).fill(true);
    const done = new Array(3 * n).fill(false);
    let placed = 0;
    let level = 1;
    rate.l2 = 0; // Zahl der Schritte, die Stufe 2 brauchen (für die Zwischenstufe in generate)
    const touches = (a, b) => {
      const ra = Math.floor(a / n), ca = a % n, rb = Math.floor(b / n), cb = b % n;
      return ra === rb || ca === cb || reg[a] === reg[b] || (Math.abs(ra - rb) <= 1 && Math.abs(ca - cb) <= 1);
    };
    function place(i) {
      for (let j = 0; j < N; j++) if (j !== i && touches(i, j)) cand[j] = false;
      cand[i] = false;
      for (const u of unitsOf[i]) done[u] = true;
      placed++;
    }
    const free = (u) => units[u].filter((i) => cand[i]);
    while (placed < n) {
      let step = false;
      for (let u = 0; u < 3 * n && !step; u++) {
        if (done[u]) continue;
        const f = free(u);
        if (f.length === 0) return 4; // Widerspruch: sollte bei eindeutigen Rätseln nicht vorkommen
        if (f.length === 1) { place(f[0]); step = true; }
      }
      if (step) continue;
      // Stufe 2: freie Felder einer Einheit liegen alle in einer anderen Einheit → dort den Rest sperren.
      for (let u = 0; u < 3 * n && !step; u++) {
        if (done[u]) continue;
        const f = free(u);
        for (let k = 0; k < 3; k++) {
          const v = unitsOf[f[0]][k];
          if (v === u || !f.every((i) => unitsOf[i][k] === v)) continue;
          for (const j of units[v]) if (cand[j] && !f.includes(j)) { cand[j] = false; step = true; }
        }
      }
      if (step) { level = Math.max(level, 2); rate.l2++; continue; }
      // Stufe 3: ein Licht auf Feld i würde eine Einheit ganz zusperren → i bleibt dunkel.
      for (let i = 0; i < N && !step; i++) {
        if (!cand[i]) continue;
        for (let u = 0; u < 3 * n; u++) {
          if (done[u] || unitsOf[i].includes(u)) continue;
          if (units[u].every((j) => !cand[j] || touches(i, j))) { cand[i] = false; step = true; break; }
        }
      }
      if (step) { level = Math.max(level, 3); continue; }
      return 4;
    }
    return level;
  }

  // opts.maxLevel: höchste erlaubte Stufe aus rate(); gibt es keine, nimmt er das leichteste gefundene.
  // Zwischenstufe (08.12.2026, Kapitel 2 war mit Stufe 2 zu schwer und mit Stufe 1 zu leicht):
  // opts.minL2 = so viele Stufe-2-Schritte soll das Rätsel mindestens haben, opts.maxL2 = höchstens.
  // Rätsel außerhalb dieser Spanne bleiben nur Notlösung.
  function generate(n, seed, opts) {
    const maxLevel = (opts && opts.maxLevel) || 4;
    let best = null;
    let bestScore = Infinity;
    let found = 0;
    for (let attempt = 0; attempt < 2000; attempt++) {
      const rnd = rng((seed + attempt * 1013) >>> 0);
      const sol = makeSolution(n, rnd);
      if (!sol) continue;
      const reg = growRegions(n, sol, rnd);

      // Solange es eine zweite Lösung gibt: eine ihrer Zellen in ein Nachbarfeld verschieben, das macht sie ungültig.
      for (let iter = 0; iter < 400; iter++) {
        const sols = solve(n, reg, 2);
        if (sols.length === 1) {
          const lv = maxLevel < 4 ? rate(n, reg) : 0;
          const l2 = lv === 2 ? rate.l2 : 0;
          const off = opts && opts.maxL2 != null && lv <= maxLevel ? Math.max(0, l2 - opts.maxL2) + Math.max(0, (opts.minL2 || 0) - l2) : 0;
          if (off > 0 && lv <= maxLevel) {
            const score = 300 * off + quality(n, reg);
            if (score < bestScore) { bestScore = score; best = { n: n, regions: reg.slice(), solution: sol }; }
            break;
          }
          if (lv > maxLevel) {
            // Zu schwer: nur als Notlösung merken (je Stufe darüber deutlich schlechter).
            const score = 1000 * (lv - maxLevel) + quality(n, reg);
            if (score < bestScore) { bestScore = score; best = { n: n, regions: reg.slice(), solution: sol }; }
            break;
          }
          const score = quality(n, reg);
          if (score < bestScore) {
            bestScore = score;
            best = { n: n, regions: reg.slice(), solution: sol };
          }
          found++;
          break;
        }
        const alt = same(sols[0], sol) ? sols[1] : sols[0];
        const sizes = new Array(n).fill(0);
        for (let i = 0; i < n * n; i++) sizes[reg[i]]++;
        const cands = [];
        for (let r = 0; r < n; r++) {
          if (alt[r] === sol[r]) continue;
          const cell = r * n + alt[r];
          const g = reg[cell];
          if (sizes[g] <= 2) continue;
          if (!staysConnected(n, reg, g, cell, g * n + sol[g])) continue;
          const seen = new Set();
          for (const j of neighbors4(n, cell)) {
            if (reg[j] !== g && !seen.has(reg[j])) {
              seen.add(reg[j]);
              cands.push([cell, reg[j]]);
            }
          }
        }
        if (!cands.length) break;
        const c = cands[Math.floor(rnd() * cands.length)];
        reg[c[0]] = c[1];
      }
      if (best && (bestScore === 0 || found >= (maxLevel < 4 ? 8 : 40))) return best;
    }
    if (best) return best;
    throw new Error('Kein Rätsel gefunden (n=' + n + ', seed=' + seed + ')');
  }

  const api = { generate: generate, solve: solve, rng: rng, rate: rate };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.LichtGen = api;
})(typeof self !== 'undefined' ? self : this);
