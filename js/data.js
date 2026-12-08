/*
 * Daten und Rechenregeln von Lichterfeld: Jobs, Essen, Besitz, Kapitel 1 bis 5, Einrichtung, Geschichte,
 * Lohn, Nacht (Hunger, Kraft, Miete) und Kauf.
 * Ohne Browser ladbar: im Browser als window.LFData, in Node per require (tools/simulate.js rechnet damit).
 * Jede Regel bekommt den Spielstand `s` und ändert nur ihn. Zahlen abgestimmt mit tools/simulate.js.
 */
(function (root) {
  'use strict';
  const D = {};

  D.HUNGER_PER_NIGHT = 35;
  D.STAR_SHARE = [0.6, 0.8, 1];   // Anteil vom Lohn bei 1, 2, 3 Sternen
  D.TIRED_BELOW = 30;             // darunter gibt es nur 75 % Lohn
  D.RENT_MISS_KRAFT = 15;         // Kraftverlust, wenn die Miete nicht reicht
  D.KRAFT_PER_SIZE = 7;           // ab Kapitel 2: eine Schicht kostet (Brettgröße − 4) × 7 Kraft (7×7: 21, 8×8: 28, 9×9: 35)
  D.LAST_CHAPTER = 5;

  D.DOGS = [
    // h: Höhe in Pixeln der alten Bilder (1536 × 2752); isoH: Höhe im Iso-Lager (1744 × 2336), nach Schulterhöhe 45 / 30 / 65 cm;
    // isoStandH: Höhe des stehenden Hundes (img/iso/hund_<n>_steht.webp), Rücken im Bild bei etwa 60 % der Höhe, Figur 600 px = 170 cm.
    { name: 'Sandfarbener Hund', story: 'magerer, sandfarbener Hund', h: 360, isoH: 180, isoStandH: 250 },
    { name: 'Kleiner schwarzer Hund', story: 'kleiner schwarzer Hund mit weißer Brust', h: 280, isoH: 125, isoStandH: 170 },
    { name: 'Großer silbergrauer Hund', story: 'großer, zotteliger grauer Hund', h: 400, isoH: 250, isoStandH: 380 },
  ];
  const dogIdx = (s) => Math.max(0, Math.min(D.DOGS.length - 1, s.dog | 0));

  // ---------- Arbeit (ch = Kapitel; angezeigt werden Jobs des laufenden und des vorigen Kapitels) ----------
  // Reihenfolge nicht ändern: der Platz in der Liste steckt im Startwert des Rätsels.
  D.JOBS = [
    { id: 'flaschen', ch: 1, name: 'Flaschen sammeln', text: 'Am Flussufer Pfandflaschen suchen.', size: 5, pay: 12 },
    { id: 'zeitung', ch: 1, name: 'Zeitungen austragen', text: 'Früh raus, viele Treppen.', size: 5, pay: 18, need: 'schuhe', needText: 'Braucht feste Schuhe' },
    { id: 'musik', ch: 1, name: 'Straßenmusik', text: 'Mit Pavels Gitarre am Markt.', size: 5, pay: 21, flag: 'musik' },
    { id: 'teller', ch: 1, name: 'Tellerwäscher', text: 'In der Küche vom Gasthaus Krone.', size: 6, pay: 27, need: 'kleidung', needText: 'Braucht saubere Kleidung' },
    { id: 'baeckerei', ch: 1, name: 'Bäckerei-Aushilfe', text: 'Bei Frau Adler. Danach gibt es Brot.', size: 6, pay: 30, flag: 'baeckerei', perkSatt: 20 },
    { id: 'lager', ch: 1, name: 'Lagerhelfer', text: 'Schichtplan kommt aufs Handy.', size: 7, pay: 40, need: 'handy', needText: 'Braucht ein Handy' },

    { id: 'kueche', ch: 2, name: 'Küchenhilfe', text: 'Gemüse schneiden in der Krone, jetzt mit Vertrag.', size: 7, pay: 50 },
    { id: 'maler', ch: 2, name: 'Malerhilfe', text: 'Treppenhäuser streichen in der Altstadt.', size: 7, pay: 54 },
    { id: 'kellner', ch: 2, name: 'Kellnern', text: 'Tabletts tragen im Café am Markt.', size: 7, pay: 58, need: 'kleidung', needText: 'Braucht saubere Kleidung' },
    { id: 'cafe', ch: 2, name: 'Musik im Café', text: 'Abends mit Pavel auf der kleinen Bühne.', size: 7, pay: 60, flag: 'cafe' },

    { id: 'koch', ch: 3, name: 'Kochen im Restaurant', text: 'Eine eigene Station am Herd.', size: 8, pay: 100 },
    { id: 'handwerk', ch: 3, name: 'Handwerk', text: 'Böden verlegen, Türen einpassen.', size: 8, pay: 105 },
    { id: 'buero', ch: 3, name: 'Büro', text: 'Ein Schreibtisch mit deinem Namen daran.', size: 8, pay: 122, need: 'fein', needText: 'Braucht feine Kleidung' },
    { id: 'konzert', ch: 3, name: 'Konzerte', text: 'Kleine Säle, volle Reihen.', size: 8, pay: 114, flag: 'musik' },

    { id: 'kuechenleitung', ch: 4, name: 'Küchenleitung', text: 'Eine ganze Küche richtet sich nach dir.', size: 9, pay: 190 },
    { id: 'meister', ch: 4, name: 'Meisterwerkstatt', text: 'Lehrlinge schauen dir über die Schulter.', size: 9, pay: 198 },
    { id: 'abteilung', ch: 4, name: 'Abteilungsleitung', text: 'Zwölf Leute, ein gemeinsames Ziel.', size: 9, pay: 226, need: 'fein', needText: 'Braucht feine Kleidung' },
    { id: 'band', ch: 4, name: 'Band', text: 'Mit eigener Band auf den Stadtfesten.', size: 9, pay: 212, flag: 'musik' },

    { id: 'lokal', ch: 5, name: 'Eigenes Lokal', text: 'Dein Name steht über der Tür.', size: 9, pay: 320 },
    { id: 'betrieb', ch: 5, name: 'Eigener Betrieb', text: 'Eine Werkstatt mit acht Leuten.', size: 9, pay: 332 },
    { id: 'firma', ch: 5, name: 'Eigene Firma', text: 'Ein Büro mit Blick über den Fluss.', size: 9, pay: 370, need: 'fein', needText: 'Braucht feine Kleidung' },
    { id: 'tournee', ch: 5, name: 'Eigene Tournee', text: 'Von Stadt zu Stadt, mit Pavels Liedern.', size: 9, pay: 350, flag: 'musik' },
  ];

  D.FOOD = [
    { id: 'broetchen', name: 'Brötchen', price: 4, satt: 20, kraft: 0 },
    { id: 'suppe', name: 'Heiße Suppe', price: 8, satt: 45, kraft: 2 },
    { id: 'essen', name: 'Warmes Essen', price: 15, satt: 80, kraft: 8 },
  ];
  // Ab Kapitel 2 anderes Essen (Spieler 08.12.2026: „Level 2 soll auch anderes Essen haben.“): mehr Kraft, weil die Arbeit mehr kostet.
  // pic: Bild img/iso/ding_<pic>.webp. Bis eigene Bilder da sind, zeigen sie die Bilder der Straßen-Gerichte.
  D.FOOD_LATER = [
    { id: 'stulle', pic: 'broetchen', name: 'Kaffee und Butterbrot', price: 6, satt: 25, kraft: 3 },
    { id: 'eintopf', pic: 'suppe', name: 'Eintopf vom Herd', price: 12, satt: 55, kraft: 6 },
    { id: 'pasta', pic: 'essen', name: 'Nudeln mit Salat', price: 20, satt: 85, kraft: 12 },
  ];
  D.foods = (s) => ((s.chapter || 1) >= 2 ? D.FOOD_LATER : D.FOOD);

  // ---------- Kapitel 1: Besitz (unverändert) ----------
  D.GOODS = [
    { id: 'schuhe', name: 'Feste Schuhe', price: 25, text: 'Damit kannst du Zeitungen austragen. Das bringt mehr als Flaschen.' },
    { id: 'schlafsack', name: 'Schlafsack', price: 30, text: 'Du schläfst wärmer. Deine Kraft sinkt nachts nicht mehr, sie steigt leicht.' },
    { id: 'kleidung', name: 'Saubere Kleidung', price: 40, text: 'Wäsche, Dusche, frische Sachen. Öffnet die Arbeit in der Küche.' },
    { id: 'handy', name: 'Gebrauchtes Handy', price: 60, text: 'Du bist erreichbar. Öffnet die Arbeit im Lager.' },
    { id: 'zelt', name: 'Zelt', price: 90, text: 'Ein eigenes Dach. Deine Kraft steigt jede Nacht deutlich.' },
    { id: 'zimmer', name: 'Kaution fürs Zimmer', price: 250, text: 'Ein Zimmer mit Tür und Schlüssel. Damit ist Kapitel 1 geschafft.', goal: true },
  ];

  // ---------- Kapitel 2 bis 5 ----------
  // furnish: feste Reihenfolge (das nächste erst nach dem vorigen). fx = Wirkung, gilt ab Kauf für immer:
  //   kraft: Kraft je Nacht · hunger: Satt-Verlust je Nacht · xp: Erfahrung zählt doppelt · pay: Lohn-Aufschlag · morning: Münzen jeden Morgen
  //   weg: Kraft, die eine Schicht weniger kostet (Fahrzeuge; es zählt nur das beste)
  // need: Id eines Dings, das vorher da sein muss (extra) · carry: bleibt in späteren Kapiteln kaufbar, wenn es fehlt
  D.CHAPTERS = {
    1: { title: 'Raus von der Straße', goal: 'zimmer' },
    2: {
      title: 'Die Bruchbude', place: 'in deiner Kammer unterm Dach', rent: 8, rentName: 'Miete', kraft: 13, kraftJob: 9,
      rentLine: 'Die Miete von {r} Münzen ist jede Nacht fällig.', rentMiss: 'Für die Miete hat das Geld nicht gereicht. Frau Szabo hat genommen, was da war.',
      furnish: [
        { id: 'k2_bett', name: 'Holzbett', price: 70, fx: { kraft: 3 }, text: 'Ein altes Holzbett vom Sperrmüll, frisch abgeschliffen. Du schläfst nicht mehr auf dem Boden: Kraft +3 jede Nacht.' },
        { id: 'k2_tisch', name: 'Tisch und Kochplatte', price: 90, fx: { hunger: -5 }, text: 'Ein Tisch, ein Stuhl und eine Kochplatte. Du kochst selbst, und es hält länger vor: Satt sinkt nachts um 5 weniger.' },
        { id: 'k2_lampe', name: 'Stehlampe', price: 110, fx: { xp: true }, text: 'Ein Licht mehr. Abends liest du Fachbücher aus der Bücherei: Jede Schicht zählt doppelt für die Erfahrung.' },
        { id: 'k2_vorhang', name: 'Vorhänge und Pflanze', price: 130, fx: { kraft: 2 }, text: 'Vorhänge gegen das grelle Licht am Morgen und eine Pflanze auf dem Fensterbrett: Kraft +2 jede Nacht.' },
        { id: 'k2_kette', name: 'Lichterkette', price: 150, fx: { morning: 3 }, text: 'Eine Lichterkette an der Dachschräge, ein Licht mehr. Knick schläft darunter und ist morgens munter: jeden Morgen 3 Münzen mehr.' },
      ],
      extra: [
        { id: 'fahrrad', name: 'Gebrauchtes Fahrrad', price: 50, fx: { weg: 4 }, text: 'Ein altes Fahrrad mit neuem Licht und einer Klingel, die noch Töne macht. Der Weg zur Arbeit geht fast von allein: Jede Schicht kostet 4 Kraft weniger.' },
      ],
      goal: { id: 'wohnung', name: 'Kaution für die Wohnung', price: 850, text: 'Eine richtige Wohnung mit zwei Zimmern und einer Heizung, die warm wird. Damit ist Kapitel 2 geschafft.' },
    },
    3: {
      title: 'Die Wohnung', place: 'in deiner Wohnung', rent: 20, rentName: 'Miete', kraft: 18,
      rentLine: 'Die Miete von {r} Münzen ist jede Nacht fällig.', rentMiss: 'Für die Miete hat das Geld nicht gereicht.',
      furnish: [
        { id: 'k3_sofa', name: 'Sofa', price: 240, fx: { kraft: 3 }, text: 'Ein weiches Sofa mit einer Wolldecke. Abends kommst du richtig zur Ruhe: Kraft +3 jede Nacht.' },
        { id: 'k3_regal', name: 'Bücherregal', price: 300, fx: { pay: 0.05 }, text: 'Ein Regal voller Bücher und daneben ein Licht mehr. Du lernst abends dazu: Lohn +5 %.' },
        { id: 'k3_esstisch', name: 'Esstisch mit Lampe', price: 360, fx: { hunger: -5 }, text: 'Ein Tisch für Gäste, darüber eine warme Lampe. Wer gemeinsam isst, isst besser: Satt sinkt nachts um 5 weniger.' },
        { id: 'k3_pflanzen', name: 'Pflanzen und Bilder', price: 420, fx: { pay: 0.05 }, text: 'Große Pflanzen und Bilder an den Wänden. Die Wohnung fühlt sich nach dir an, und du gehst gern zur Arbeit: Lohn +5 %.' },
      ],
      extra: [
        { id: 'fein', name: 'Feine Kleidung', price: 280, carry: true, text: 'Gut geschnittene Sachen, die dir wirklich passen. Damit öffnet sich die Arbeit im Büro, und du gehst anders durch die Stadt.' },
      ],
      goal: { id: 'haus', name: 'Anzahlung fürs Haus', price: 1800, text: 'Ein kleines Haus mit Garten am Stadtrand. Den Rest zahlst du in Raten ab. Damit ist Kapitel 3 geschafft.' },
    },
    4: {
      title: 'Das Haus', place: 'in deinem Haus', rent: 45, rentName: 'Raten fürs Haus', kraft: 24,
      rentLine: 'Die Raten fürs Haus, {r} Münzen, sind jede Nacht fällig.', rentMiss: 'Für die Raten hat das Geld nicht gereicht.',
      furnish: [
        { id: 'k4_kamin', name: 'Kaminfeuer', price: 700, fx: { kraft: 3 }, text: 'Ein Feuer im Kamin, ein Licht mehr. Die Abende sind warm: Kraft +3 jede Nacht.' },
        { id: 'k4_sessel', name: 'Ohrensessel und Teppich', price: 850, fx: { pay: 0.05 }, text: 'Ein tiefer Sessel am Feuer und ein dicker Teppich. Hier planst du in Ruhe den nächsten Tag: Lohn +5 %.' },
        { id: 'k4_buecher', name: 'Bücherwand', price: 1000, fx: { pay: 0.05 }, text: 'Eine ganze Wand voller Bücher, mit einer Leselampe davor. Du weißt immer mehr, und das merkt man: Lohn +5 %.' },
        { id: 'k4_laternen', name: 'Laternen im Garten', price: 1150, fx: { hunger: -5 }, text: 'Laternen zwischen den Bäumen vor dem Fenster. Ihr esst jetzt oft im Garten, mit Gemüse aus den eigenen Beeten: Satt sinkt nachts um 5 weniger.' },
      ],
      extra: [
        { id: 'tasche', name: 'Ledertasche', price: 220, need: 'fein', carry: true, fx: { pay: 0.05 }, text: 'Eine Umhängetasche aus dunklem Leder, schwer genug für ein Notizbuch und leicht genug für jeden Tag. Wer so ankommt, wird ernst genommen: Lohn +5 %.' },
        { id: 'auto_alt', name: 'Altes Auto', price: 600, fx: { weg: 8 }, text: 'Ein altes Auto mit Rostflecken und einem Motor, der zuverlässig anspringt. Kein Regen und kein langer Weg mehr: Jede Schicht kostet 8 Kraft weniger. Das Fahrrad ersetzt es.' },
      ],
      goal: { id: 'villa', name: 'Kauf der Villa', price: 5000, text: 'Die Villa am Hang über dem Fluss, mit Terrasse und hohen Fenstern. Damit ist Kapitel 4 geschafft.' },
    },
    5: {
      title: 'Die Villa', place: 'in der Villa', rent: 80, rentName: 'Unterhalt', kraft: 24,
      rentLine: 'Der Unterhalt der Villa, {r} Münzen, ist jede Nacht fällig.', rentMiss: 'Für den Unterhalt der Villa hat das Geld nicht gereicht.',
      furnish: [
        { id: 'k5_leuchter', name: 'Kronleuchter', price: 1500, fx: { pay: 0.05 }, text: 'Hundert kleine Lichter in der Halle. Wer hier Gäste empfängt, macht gute Geschäfte: Lohn +5 %.' },
        { id: 'k5_fluegel', name: 'Flügel', price: 1800, fx: { kraft: 3 }, text: 'Ein schwarzer Flügel am Fenster. Du spielst abends ein paar von Pavels Liedern und schläfst ruhig: Kraft +3 jede Nacht.' },
        { id: 'k5_terrasse', name: 'Laternen zur Terrasse', price: 2100, fx: { hunger: -5 }, text: 'Laternen in den Fenstern zur Terrasse, hoch über dem Fluss. Morgens frühstückst du draußen: Satt sinkt nachts um 5 weniger.' },
        { id: 'k5_fest', name: 'Fest mit Kerzen', price: 2400, fx: { pay: 0.05 }, text: 'Eine Lichterkette wie damals in der Kammer, Kerzengläser auf dem Flügel und ein Fest für alle, die dir geholfen haben. Danach empfehlen dich alle weiter: Lohn +5 %.' },
      ],
      extra: [
        { id: 'schirm', name: 'Stockschirm', price: 400, need: 'tasche', fx: { kraft: 2 }, text: 'Ein schwarzer Stockschirm mit Holzgriff. Der Regen darf kommen, du kommst trotzdem trocken an und schläfst besser: Kraft +2 jede Nacht.' },
        { id: 'auto_neu', name: 'Schönes Auto', price: 2000, fx: { weg: 12 }, text: 'Ein ruhiges, glänzendes Auto, das nach Leder riecht. Du kommst abends an wie jemand, der noch Kraft hat: Jede Schicht kostet 12 Kraft weniger. Das alte Auto ersetzt es.' },
      ],
      goal: { id: 'lichthaus', name: 'Ein Haus für die Straße', price: 10200, text: 'Das alte Haus am Markt, früher eine Pension: zwölf Betten für Leute, die heute unter der Brücke schlafen. Damit gibst du das Licht weiter.' },
    },
  };

  // Alle Güter mit Kapitel und Art ('ch1', 'furnish', 'extra', 'goal') in einer Liste.
  D.ALL_GOODS = D.GOODS.map((g) => Object.assign(g, { ch: 1, kind: g.goal ? 'goal' : 'ch1' }));
  for (let c = 2; c <= D.LAST_CHAPTER; c++) {
    const C = D.CHAPTERS[c];
    C.furnish.forEach((g, i) => { g.ch = c; g.kind = 'furnish'; g.index = i; D.ALL_GOODS.push(g); });
    C.extra.forEach((g) => { g.ch = c; g.kind = 'extra'; D.ALL_GOODS.push(g); });
    C.goal.ch = c; C.goal.kind = 'goal'; D.ALL_GOODS.push(C.goal);
  }
  D.CHAPTERS[1].goal = D.GOODS.find((g) => g.id === 'zimmer');
  // Rätselhilfe zum Kaufen, in jedem Kapitel, teuer (Spieler 07.12.2026: „Punkte an Option entfernen … bzw es kaufen können aber mit viel Geld“).
  D.HELPER = { id: 'punkte', name: 'Brille', price: 200, ch: 1, kind: 'help', gain: 'Im Rätsel zeigen Punkte von selbst, wo kein Licht mehr hin darf',
    text: 'Eine gute Brille vom Optiker. Ohne sie musst du jedes Feld selbst ankreuzen. Nach dem Kauf sind die Punkte aus: Im Rätsel schaltest du sie mit „Punkte an“ selbst ein und wieder aus.' };
  D.ALL_GOODS.push(D.HELPER);
  // Ab Kapitel 2 kostet die Brille mehr (Spieler 08.12.2026: „Punkte an soll im Level 2 mehr kosten und muss extra aktiviert werden“).
  D.HELPER_PRICE_LATER = 400;
  D.price = (s, g) => (g.id === 'punkte' && (s.chapter || 1) >= 2 ? D.HELPER_PRICE_LATER : g.price);

  const byId = (list, id) => list.find((x) => x.id === id);
  D.job = (id) => byId(D.JOBS, id);
  D.food = (id) => byId(D.FOOD, id) || byId(D.FOOD_LATER, id);
  D.good = (id) => byId(D.ALL_GOODS, id);
  D.chapter = (s) => D.CHAPTERS[Math.max(1, Math.min(D.LAST_CHAPTER, s.chapter | 0))];

  // ---------- Regeln ----------
  D.clamp = function (s) {
    s.satt = Math.max(0, Math.min(100, Math.round(s.satt)));
    s.kraft = Math.max(0, Math.min(100, Math.round(s.kraft)));
    s.coins = Math.max(0, Math.round(s.coins));
  };

  // Summe der Wirkungen aller gekauften Einrichtungsdinge (sie ziehen mit um).
  D.fx = function (s) {
    const f = { kraft: 0, hunger: 0, xp: false, pay: 0, morning: 0, weg: 0 };
    for (const g of D.ALL_GOODS) {
      if (!g.fx || !s.owned[g.id]) continue;
      if (g.fx.kraft) f.kraft += g.fx.kraft;
      if (g.fx.hunger) f.hunger += g.fx.hunger;
      if (g.fx.xp) f.xp = true;
      if (g.fx.pay) f.pay += g.fx.pay;
      if (g.fx.morning) f.morning += g.fx.morning;
      if (g.fx.weg) f.weg = Math.max(f.weg, g.fx.weg);
    }
    return f;
  };

  // Kurzer Text zur Wirkung eines Einrichtungsdings (für Karte und Meldung).
  D.fxText = function (g) {
    const f = g.fx;
    if (!f) return '';
    const out = [];
    if (f.kraft) out.push('Kraft +' + f.kraft + ' je Nacht');
    if (f.hunger) out.push('Satt sinkt um ' + -f.hunger + ' weniger');
    if (f.xp) out.push('Erfahrung zählt doppelt');
    if (f.pay) out.push('Lohn +' + Math.round(f.pay * 100) + ' %');
    if (f.morning) out.push('+' + f.morning + ' Münzen am Morgen');
    if (f.weg) out.push('Schicht kostet ' + f.weg + ' Kraft weniger');
    return out.join(' · ');
  };

  D.jobLevel = (s, job) => Math.min(3, Math.floor(((s.shifts[job.id] || 0) + ((s.xpBonus && s.xpBonus[job.id]) || 0)) / 5));
  D.payFor = (s, job, stars) =>
    Math.round(job.pay * D.STAR_SHARE[stars - 1] * (1 + 0.1 * D.jobLevel(s, job)) * (1 + D.fx(s).pay) * (s.kraft < D.TIRED_BELOW ? 0.75 : 1));

  // 'hidden' (nicht dran), 'locked' (Voraussetzung fehlt) oder 'open'.
  D.jobState = function (s, job) {
    const ch = s.chapter || 1;
    if (job.ch !== ch && job.ch !== ch - 1) return 'hidden';
    if (job.flag && !s.flags[job.flag]) return 'hidden';
    if (job.need && !s.owned[job.need]) return 'locked';
    return 'open';
  };

  D.sleepDelta = function (s) {
    if ((s.chapter || 1) >= 2) return D.chapter(s).kraft + D.fx(s).kraft;
    if (s.owned.zimmer) return 15;
    if (s.owned.zelt) return s.owned.schlafsack ? 13 : 10;
    if (s.owned.schlafsack) return 3;
    return -8;
  };
  D.sleepPlace = (s) => ((s.chapter || 1) >= 2 ? D.chapter(s).place
    : s.owned.zimmer ? 'in deinem Zimmer' : s.owned.zelt ? 'im Zelt' : s.owned.schlafsack ? 'im Schlafsack' : 'auf dem Karton');
  D.hungerPerNight = (s) => Math.max(10, D.HUNGER_PER_NIGHT + (s.flags.hund ? 5 : 0) + D.fx(s).hunger);
  // Die Nacht des Einzugs ist frei (die Kaution deckt sie).
  D.rentDue = (s) => ((s.chapter || 1) >= 2 && s.day !== s.chapterDay ? D.chapter(s).rent : 0);
  D.morningCoins = (s) => (s.flags.hund ? 3 : 0) + D.fx(s).morning;

  // Eine Nacht: Hunger, Kraft, Miete, Zusammenbruch, Münzen am Morgen. Gibt zurück, was passiert ist.
  D.night = function (s) {
    const d = D.sleepDelta(s);
    const place = D.sleepPlace(s);
    s.satt -= D.hungerPerNight(s);
    s.kraft = Math.min(100, s.kraft + d);
    const rent = D.rentDue(s);
    let rentMissed = false;
    if (rent) {
      if (s.coins >= rent) s.coins -= rent;
      else { s.coins = 0; s.kraft -= D.RENT_MISS_KRAFT; rentMissed = true; }
    }
    const collapsed = s.satt <= 0 || s.kraft <= 0;
    let lost = 0;
    s.day++;
    if (collapsed) {
      lost = s.flags.konto ? 0 : Math.round(s.coins * 0.2);
      s.coins -= lost;
      s.satt = 50;
      s.kraft = Math.max(s.kraft, 35);
      s.day++;
      s.stats.collapses++;
    }
    const dog = collapsed ? 0 : D.morningCoins(s);
    s.coins += dog;
    s.phase = 'morgen';
    D.clamp(s);
    return { collapsed: collapsed, lost: lost, dog: dog, d: d, place: place, rent: rent, rentMissed: rentMissed };
  };

  // Kraft, die eine Schicht kostet. Kapitel 1 bleibt frei (dort zählt der Schlafplatz); danach kostet großes Brett mehr.
  // Kapitel 2 kostet mehr (Spieler 08.12.2026: „Level 2 hat man automatisch mehr Kraft. Die Arbeit soll mehr Kraft kosten.“): kraftJob 9 statt 7 je Feld (7×7: 27 statt 21), Nacht +13 statt +14. Simulation: Kapitel 2 dauert dann etwa 35 statt 27 Tage.
  D.shiftKraft = (s, job) => ((s.chapter || 1) >= 2 ? Math.max(0, Math.max(0, job.size - 4) * (D.chapter(s).kraftJob || D.KRAFT_PER_SIZE) - D.fx(s).weg) : 0);
  // Das beste Fahrzeug, das man besitzt (oder null).
  D.vehicle = (s) => D.ALL_GOODS.filter((g) => g.fx && g.fx.weg && s.owned[g.id]).sort((a, b) => b.fx.weg - a.fx.weg)[0] || null;

  // Schicht geschafft (die Münzen bucht das Rätsel selbst).
  D.shiftDone = function (s, job, stars, pay) {
    s.kraft -= D.shiftKraft(s, job);
    s.shifts[job.id] = (s.shifts[job.id] || 0) + 1;
    if (D.fx(s).xp) {
      s.xpBonus = s.xpBonus || {};
      s.xpBonus[job.id] = (s.xpBonus[job.id] || 0) + 1;
    }
    s.stats.shifts++;
    s.stats.earned += pay;
    if (stars === 3) s.stats.perfect++;
    if (job.perkSatt) s.satt += job.perkSatt;
    s.phase = 'abend';
    s.board = null;
    D.clamp(s);
  };

  // ---------- Einkaufen ----------
  // Karten im Laden: Kapitel 1 wie bisher, danach nur Güter des laufenden Kapitels.
  D.shop = function (s) {
    if ((s.chapter || 1) === 1) return D.GOODS.concat([D.HELPER]);
    const C = D.chapter(s);
    return C.furnish.concat(D.extras(s), s.owned.punkte ? [] : [D.HELPER], [C.goal]);
  };
  // Extras des laufenden Kapitels, davor was aus früheren Kapiteln fehlt und weiter kaufbar ist (carry).
  D.extras = function (s) {
    const ch = Math.max(2, Math.min(D.LAST_CHAPTER, s.chapter | 0));
    const out = [];
    for (let c = 2; c < ch; c++) D.CHAPTERS[c].extra.forEach((g) => { if (g.carry && !s.owned[g.id]) out.push(g); });
    return out.concat(D.CHAPTERS[ch].extra);
  };
  // Was vorher da sein muss: das vorige Einrichtungsding oder das Ding aus `need`.
  D.prevOf = (g) => (g.kind === 'furnish' && g.index > 0 ? D.CHAPTERS[g.ch].furnish[g.index - 1] : g.need ? D.good(g.need) : null);
  // 'owned', 'later' (erst nach dem vorigen Ding) oder 'open'.
  D.goodState = function (s, g) {
    if (s.owned[g.id]) return 'owned';
    const prev = D.prevOf(g);
    if (prev && !s.owned[prev.id]) return 'later';
    return 'open';
  };
  D.homeStage = function (s) {
    const C = D.chapter(s);
    return C.furnish ? C.furnish.filter((g) => s.owned[g.id]).length : 0;
  };
  // Tage im laufenden Kapitel (Kapitel 1 zählt ab Tag 1, wie bisher).
  D.chapterDays = (s) => ((s.chapter || 1) === 1 ? s.day : Math.max(1, s.day - (s.chapterDay || s.day)));

  // Kaufen. Gibt null zurück, wenn es nicht geht, sonst { goal, from, days }.
  D.buy = function (s, g) {
    const price = D.price(s, g);
    if (D.goodState(s, g) !== 'open' || s.coins < price) return null;
    s.coins -= price;
    s.owned[g.id] = true;
    // Die Punkte der Brille sind nach dem Kauf aus; man schaltet sie im Rätsel selbst ein.
    if (g.id === 'punkte') s.autoMarks = false;
    const res = { goal: g.kind === 'goal', from: s.chapter || 1, days: D.chapterDays(s) };
    if (res.goal) {
      if (res.from < D.LAST_CHAPTER) {
        s.chapter = res.from + 1;
        s.chapterDay = s.day;
      } else {
        s.flags.finale = true;
      }
    }
    return res;
  };

  // ---------- Geschichte ----------
  // Kapitel 1: day = Spieltag. Ab Kapitel 2: ch + after = Tage seit Kapitelbeginn.
  // Option: label, need (Bedingung, sonst ausgegraut mit needText), show (sonst ausgeblendet), run, result.
  // Jede Ereigniskette hat immer mindestens eine Antwort ohne Bedingung.
  const intro = (c, extra) => ({
    id: 'k' + c + '_intro', ch: c, after: 0, title: 'Kapitel ' + c + ': ' + D.CHAPTERS[c].title,
    text: (s) => extra(s) + '\n\n' + D.CHAPTERS[c].rentLine.replace('{r}', D.CHAPTERS[c].rent) + ' Reicht das Geld nicht, schläfst du vor Sorgen schlecht.',
    options: [{ label: 'Los geht’s', run: () => {}, result: 'Unter „Zuhause“ findest du, was du als Nächstes einrichten kannst. Eins nach dem anderen.' }],
  });

  D.EVENTS = [
    // ----- Kapitel 2: Die Bruchbude -----
    intro(2, () => 'Die Kammer unterm Dach ist eng und schief. Der Putz hat Risse, die Scheibe einen Sprung, die Matratze liegt auf dem Boden. Aber das Dach ist dicht, und die Tür hat ein Schloss. Das Kerzenglas steht auf dem Fensterbrett.\n\nRichte dich Stück für Stück ein und spar auf die Kaution für eine richtige Wohnung.'),
    {
      id: 'k2_einzug', ch: 2, after: 1, title: 'Frau Szabo',
      text: 'Am ersten Morgen klopft die Vermieterin. Frau Szabo ist klein, hat Farbe an den Händen und einen Schlüsselbund, der klingt wie ein Glockenspiel. „Der Ofen zieht schlecht“, sagt sie. „Der Handwerker kommt in drei Wochen. Oder du machst es selbst, dann ziehe ich dir 20 von der Miete ab.“',
      options: [
        { label: 'Den Ofen selbst reinigen (Kraft −10)', run: (s) => { s.kraft -= 10; s.coins += 20; s.flags.ofen = true; },
          result: 'Du kriechst halb in den Ofen und holst Ruß heraus, eimerweise. Am Abend brennt das Feuer zum ersten Mal ohne Rauch. Frau Szabo legt dir 20 Münzen auf den Tisch. „Wer anpackt, bleibt“, sagt sie.' },
        { label: 'Auf den Handwerker warten', run: () => {},
          result: 'Drei Wochen lang schläfst du in zwei Pullovern. Frau Szabo bringt dir eine zweite Decke und sagt nichts dazu.' },
      ],
    },
    {
      id: 'k2_bohrer', ch: 2, after: 4, title: 'Der Nachbar',
      text: 'Nebenan bohrt jemand, seit sechs Uhr früh. Dann klopft es. Ein junger Mann steht in der Tür, Staub in den Haaren, ein Regal im Arm. „Entschuldige. Ich ziehe gerade ein und habe nur zwei Hände. Hältst du mal?“',
      options: [
        { label: 'Mit anpacken (Kraft −8)', run: (s) => { s.kraft -= 8; s.satt += 40; s.flags.nachbar = true; },
          result: 'Ihr schraubt bis zum Mittag. Am Abend steht ein Topf Gulasch vor deiner Tür, daneben ein Zettel: „Danke dir. Klopf, wenn du was brauchst.“\n\nSatt +40.' },
        { label: 'Freundlich um Ruhe bitten', run: (s) => { s.kraft += 5; },
          result: 'Er wird rot und entschuldigt sich. Ab acht Uhr ist es still, und du schläfst noch eine Stunde.' },
      ],
    },
    {
      id: 'k2_treppe', ch: 2, after: 8, cond: (s) => s.flags.hund, title: 'Knick und die Treppe',
      text: 'Die Treppe zum Dach ist steil und knarrt. Knick bleibt jeden Abend unten im Flur sitzen und sieht zu dir hinauf. Er traut sich nicht.',
      options: [
        { label: 'Ihn jeden Abend hinauftragen', run: (s) => { s.kraft -= 5; s.flags.tragen = true; },
          result: 'Er ist schwerer, als er aussieht. Nach einer Woche wartet er schon mit gespitzten Ohren auf der untersten Stufe, und nach zwei Wochen läuft er die Hälfte selbst.' },
        { label: 'Es ihm Stufe für Stufe zeigen (6 Münzen für Wurst)', need: (s) => s.coins >= 6, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 6; },
          result: 'Eine Stufe, ein Stück Wurst. Am vierten Abend steht er oben, zittert ein bisschen und wedelt trotzdem.' },
      ],
    },
    {
      id: 'k2_cafe', ch: 2, after: 12, title: 'Pavel im Café',
      text: (s) => (s.flags.musik
        ? 'Pavel spielt jetzt abends im Café am Markt. Er winkt dich zu sich auf die kleine Bühne. „Der Wirt sucht noch jemanden für die Abende. Spielst du mit?“'
        : 'Pavel spielt jetzt abends im Café am Markt. In der Pause setzt er sich zu dir. „Für das erste Lied ist es nie zu spät. Die alte Gitarre liegt noch bei mir. Nur die Saiten kosten 15.“'),
      options: [
        { label: 'Mitspielen', show: (s) => s.flags.musik, run: (s) => { s.coins += 20; s.flags.cafe = true; },
          result: 'Ihr spielt, bis der Wirt die Stühle hochstellt. Er drückt dir 20 Münzen in die Hand und fragt, ob du öfter kommst.\n\nNeue Arbeit: Musik im Café.' },
        { label: 'Die Gitarre nehmen und lernen (15 Münzen)', show: (s) => !s.flags.musik, need: (s) => s.coins >= 15, needText: 'dir fehlen Münzen',
          run: (s) => { s.coins -= 15; s.flags.musik = true; s.flags.cafe = true; },
          result: 'Pavel zeigt dir drei Griffe. „Der Rest kommt von allein.“ Nach ein paar Abenden sitzt das erste Lied, und der Wirt lässt dich mitspielen.\n\nNeue Arbeit: Musik im Café.' },
        { label: 'Nur zuhören', run: () => {},
          result: 'Du trinkst einen Tee und hörst zu, bis das Café schließt. Auf dem Heimweg summst du noch.' },
      ],
    },
    {
      id: 'k2_adler', ch: 2, after: 17, title: 'Frau Adler kommt vorbei',
      text: 'Frau Adler steht im Treppenhaus, ein wenig außer Atem, eine Tüte unter dem Arm. „Ich wollte sehen, wie du wohnst.“ Sie sieht sich um: die schiefe Decke, das kleine Fenster, das Kerzenglas auf dem Brett. Dann legt sie einen Umschlag auf den Tisch.',
      options: [
        { label: 'Den Umschlag annehmen', run: (s) => { s.coins += 40; s.flags.weitergeben = true; },
          result: 'Darin sind 40 Münzen. „Nicht zurückzahlen“, sagt sie. „Irgendwann gibst du es weiter. So geht das.“' },
        { label: 'Ihr den Umschlag zurückgeben', run: (s) => { s.satt += 30; s.kraft += 5; },
          result: 'Sie lacht. „Stolz steht dir.“ Dann packt sie die Tüte aus: Brot, Butter, ein Stück Kuchen. Ihr esst zusammen am Fenster.\n\nSatt +30.' },
      ],
    },

    // ----- Kapitel 3: Die Wohnung -----
    intro(3, () => 'Zwei Zimmer, die noch leer sind, und eine Küche mit Fenster. Das Kerzenglas hat seinen Platz auf dem Fensterbrett.\n\nRichte die Wohnung ein. Mit feiner Kleidung öffnet sich die Arbeit im Büro. Und spar auf die Anzahlung für ein Haus.'),
    {
      id: 'k3_besuch', ch: 3, after: 3, title: 'Der erste Besuch',
      text: 'Zum ersten Mal hast du einen Tisch, an dem mehr als eine Person sitzen kann. Es wird Zeit, jemanden einzuladen.',
      options: [
        { label: 'Pavel einladen und kochen (20 Münzen)', need: (s) => s.coins >= 20, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 20; s.kraft += 10; s.flags.pavelBesuch = true; },
          result: 'Pavel bringt die Gitarre mit, natürlich. Nach dem Essen spielt er leise, und unten auf der Straße bleiben Leute stehen. „Weißt du noch, unter der Brücke?“, fragt er. Du weißt es noch.\n\nKraft +10.' },
        { label: 'Frau Adler einladen', run: (s) => { s.satt += 40; s.flags.adlerBesuch = true; },
          result: 'Sie bringt einen Kuchen mit, der für sechs reicht, und nimmt die Hälfte nicht wieder mit. Lange sitzt sie am Fenster und sagt dann nur: „Hier ist es hell.“\n\nSatt +40.' },
      ],
    },
    {
      id: 'k3_amt', ch: 3, after: 8, title: 'Post vom Amt',
      text: 'Ein Brief vom Amt, mit Fenster im Umschlag. Dein Ausweis ist seit Jahren abgelaufen. Ohne Ausweis kein Konto, und ohne Konto liegt dein ganzes Geld in einer Dose im Schrank.',
      options: [
        { label: 'Hingehen und alles erledigen (40 Münzen)', need: (s) => s.coins >= 40, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 40; s.flags.konto = true; },
          result: 'Eine Nummer ziehen, warten, ein Foto, eine Unterschrift. Auf dem neuen Foto lächelst du. Das ist neu. Am Nachmittag eröffnest du ein Konto.\n\nWenn du einmal zusammenbrichst, verlierst du ab jetzt kein Geld mehr.' },
        { label: 'Den Brief erst einmal liegen lassen', run: () => {},
          result: 'Der Brief bleibt auf dem Tisch liegen. Kleiner wird er davon nicht.' },
      ],
    },
    {
      id: 'k3_bruecke', ch: 3, after: 13, title: 'Jemand von der Brücke',
      text: 'Vor deiner Haustür sitzt eine Frau mit einer Plastiktüte. Du kennst sie: Sie hat früher zwei Pfeiler weiter geschlafen. „Ich hab gehört, du wohnst jetzt hier“, sagt sie leise. „Ich will nichts geschenkt. Ich weiß nur nicht, wo ich anfangen soll.“',
      options: [
        { label: 'Ihr zeigen, wo es Arbeit gibt', run: (s) => { s.flags.geholfen = true; },
          result: 'Ihr geht zusammen zum Markt, zu Frau Adler, zur Krone. In der Krone suchen sie jemanden für die Küche. An der Tür dreht sie sich noch einmal um und hebt die Hand.' },
        { label: 'Ihr 50 Münzen für den Anfang geben', need: (s) => s.coins >= 50, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 50; s.flags.geholfen = true; },
          result: 'Sie nimmt das Geld nicht sofort. Dann doch. „Ich gebe es dir zurück“, sagt sie. „Nein“, sagst du. „Du gibst es weiter.“' },
        { label: 'Ihr ein paar Nächte das Sofa anbieten', run: (s) => { s.kraft -= 5; s.flags.geholfen = true; },
          result: 'Drei Nächte schläft sie auf deinem Sofa. Am vierten Morgen ist die Decke gefaltet, und auf dem Tisch liegt ein Zettel: „Danke. Ich habe ein Zimmer gefunden.“' },
      ],
    },
    {
      id: 'k3_amt2', ch: 3, after: 16, cond: (s) => !s.flags.konto, title: 'Noch einmal das Amt',
      text: 'Der Brief vom Amt liegt immer noch auf dem Tisch. Jetzt ist ein zweiter dazugekommen, mit rotem Stempel.',
      options: [
        { label: 'Hingehen und alles erledigen (40 Münzen)', need: (s) => s.coins >= 40, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 40; s.flags.konto = true; },
          result: 'Es dauert einen Vormittag. Auf dem neuen Foto lächelst du. Am Nachmittag eröffnest du ein Konto.\n\nWenn du einmal zusammenbrichst, verlierst du ab jetzt kein Geld mehr.' },
        { label: 'Weiter liegen lassen', run: () => {},
          result: 'Du legst ein Buch auf die beiden Briefe. Dann siehst du sie nicht mehr.' },
      ],
    },

    // ----- Kapitel 4: Das Haus -----
    intro(4, () => 'Ein kleines Haus am Stadtrand, mit einem Garten voller Unkraut und einem Apfelbaum. Das Kerzenglas steht auf dem Kaminsims.\n\nRichte das Haus ein und spar auf die Villa am Hang über dem Fluss.'),
    {
      id: 'k4_garten', ch: 4, after: 3, title: 'Der Ball über dem Zaun',
      text: (s) => 'Ein Ball fliegt über den Zaun und landet in deinen Beeten. Dahinter tauchen zwei Köpfe auf. „Dürfen wir den holen?“' + (s.flags.hund ? ' Knick hat ihn schon im Maul und wedelt.' : ''),
      options: [
        { label: 'Eine Tür in den Zaun bauen (30 Münzen)', need: (s) => s.coins >= 30, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 30; s.kraft += 8; s.flags.gartentuer = true; },
          result: 'Ab jetzt gehört der Garten zur Hälfte den Kindern. Abends sitzen sie auf deiner Treppe und fragen, wie es früher war. Du erzählst es ihnen, ohne etwas wegzulassen.\n\nKraft +8.' },
        { label: 'Den Ball zurückwerfen', run: () => {},
          result: 'Sie fangen ihn, rufen „Danke!“ und sind weg. Später hörst du sie hinter dem Zaun lachen.' },
      ],
    },
    {
      id: 'k4_foto', ch: 4, after: 11, title: 'Ein altes Foto',
      text: 'Beim Auspacken fällt ein Foto aus einem Buch. Darauf die Brücke, ein Karton, ein Kerzenglas und du, sehr dünn, mit hochgezogenen Schultern. Auf der Rückseite steht in krakeliger Schrift: „Damit du nicht vergisst, wo du warst. Pavel“.',
      options: [
        { label: 'Es rahmen und in den Flur hängen (10 Münzen)', need: (s) => s.coins >= 10, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 10; s.kraft += 5; s.flags.foto = true; },
          result: 'Jetzt hängt es im Flur. Jeden Morgen gehst du daran vorbei, und jeden Morgen gehst du ein bisschen aufrechter.' },
        { label: 'Es zurück ins Buch legen', run: () => {},
          result: 'Manches muss man nicht jeden Tag sehen. Aber du weißt jetzt, in welchem Buch es liegt.' },
      ],
    },
    {
      id: 'k4_szabo', ch: 4, after: 18, title: 'Ein Brief von Frau Szabo',
      text: 'Frau Szabo schreibt mit Füller und vielen Ausrufezeichen: Die Kammer unterm Dach steht leer! Ob du jemanden kennst, der ein Dach braucht! Die Kaution sei immer das Schwerste, das wisse sie ja.',
      options: [
        { label: 'Die Kaution für jemanden von der Brücke zahlen (80 Münzen)', need: (s) => s.coins >= 80, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 80; s.flags.kammer = true; },
          result: 'Eine Woche später schreibt sie wieder. Ein junger Mann wohnt jetzt oben. Den Ofen hat er selbst gereinigt.' },
        { label: 'Ihr raten, einen Zettel bei Frau Adler aufzuhängen', run: () => {},
          result: 'Der Zettel hängt drei Tage im Schaufenster der Bäckerei. Dann ist die Kammer vergeben.' },
      ],
    },
    {
      id: 'k4_knick', ch: 4, after: 25, cond: (s) => s.flags.hund, title: 'Knick wird alt',
      text: 'Knick kommt morgens nicht mehr so schnell hoch. Um die Schnauze ist er grau geworden. Die Tierärztin streicht ihm über den Kopf. „Er ist nicht krank. Er ist alt. Wärme, kurze Wege und viel Gesellschaft, dann hat er noch gute Jahre.“',
      options: [
        { label: 'Ein weiches Körbchen vor den Kamin stellen (40 Münzen)', need: (s) => s.coins >= 40, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 40; s.flags.korb = true; },
          result: 'Er dreht sich dreimal, seufzt und schläft. Wenn du abends liest, liegt sein Kopf auf deinem Fuß.' },
        { label: 'Ihm die alte Decke von der Brücke geben', run: () => {},
          result: 'Er schnuppert lange an der Decke. Dann legt er sich darauf, als wäre er endlich angekommen. Ihr geht jetzt kürzere Runden, dafür öfter.' },
      ],
    },

    // ----- Kapitel 5: Die Villa -----
    intro(5, () => 'Hoch über dem Fluss steht die Villa, mit Terrasse und hohen Fenstern. Das Kerzenglas steht im größten Fenster. Es ist das kleinste Licht im Haus und das wichtigste.\n\nAm Markt steht ein altes Haus leer, früher eine Pension. Frau Adler sagt: „Da könnten zwölf Leute schlafen, die heute draußen liegen.“ Darauf sparst du jetzt.'),
    {
      id: 'k5_fest', ch: 5, after: 5, title: 'Ein Fest',
      text: (s) => 'Die Villa ist groß, fast zu groß für eine Person' + (s.flags.hund ? ' und einen alten Hund' : '') + '. Du schreibst Einladungen: Pavel, Frau Adler, Frau Szabo, die Kinder aus dem alten Garten.',
      options: [
        { label: 'Ein großes Fest geben (150 Münzen)', need: (s) => s.coins >= 150, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 150; s.kraft += 15; s.satt += 40; s.flags.fest = true; },
          result: 'Pavel spielt, Frau Szabo tanzt mit Frau Adler, die Kinder rennen durch den Garten. Spät in der Nacht stehst du allein auf der Terrasse. Unten im Tal liegt die Stadt, und irgendwo darin die Brücke.\n\nKraft +15, Satt +40.' },
        { label: 'Einen großen Topf Suppe kochen und die Tür offen lassen', run: (s) => { s.satt += 30; s.kraft += 8; },
          result: 'Es kommen mehr Leute, als du eingeladen hast. Keiner geht hungrig nach Hause. Frau Adler sagt beim Abschied nur: „Genau so.“\n\nSatt +30, Kraft +8.' },
      ],
    },
    {
      id: 'k5_bruecke', ch: 5, after: 15, title: 'Zurück am Fluss',
      text: 'An einem kalten Abend gehst du den alten Weg am Fluss entlang. Unter der Brücke brennt ein kleines Feuer. Dort, wo dein Karton lag, liegen jetzt drei.',
      options: [
        { label: 'Hinuntergehen, mit Suppe und Decken (60 Münzen)', need: (s) => s.coins >= 60, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 60; s.flags.zurueck = true; },
          result: 'Sie kennen dich nicht. Aber als du erzählst, wo du früher geschlafen hast, rücken sie zusammen und machen dir Platz am Feuer. Du bleibst bis Mitternacht.' },
        { label: 'Oben auf der Brücke stehen bleiben', run: () => {},
          result: 'Du stehst lange am Geländer und siehst hinunter. Dann weißt du, wofür du ab jetzt sparst.' },
      ],
    },
    {
      id: 'k5_pavel', ch: 5, after: 26, title: 'Pavels Hut',
      text: 'Pavel hört mit der Straßenmusik auf. „Die Finger wollen nicht mehr so schnell“, sagt er und lacht dabei. Er hält dir seinen alten Hut hin, den, in dem früher die Münzen lagen.',
      options: [
        { label: 'Den Hut annehmen', run: (s) => { s.flags.hut = true; },
          result: '„Der hat mehr gesehen als wir beide zusammen“, sagt er. Der Hut bekommt einen Haken neben deiner Haustür.' },
        { label: 'Ihn bitten, im Haus am Markt zu spielen, wenn es so weit ist', run: (s) => { s.flags.pavelSpielt = true; },
          result: '„Für die Leute von der Straße?“ Er nickt langsam. „Dafür reichen die Finger noch lange.“' },
      ],
    },

    // ----- Kapitel 1: Raus von der Straße (unverändert) -----
    {
      id: 'hund', day: 3, title: 'Ein Besucher in der Nacht',
      text: (s) => 'Etwas Warmes drückt sich an deinen Rücken. Ein ' + D.DOGS[dogIdx(s)].story + ' mit einem Knickohr sieht erst dich an und dann deine Tasche.',
      options: [
        { label: 'Dein Essen mit ihm teilen', run: (s) => { s.satt = Math.max(5, s.satt - 15); s.flags.hund = true; },
          result: 'Er frisst, als hätte er tagelang nichts bekommen. Danach rollt er sich neben dir ein. Du nennst ihn Knick.\n\nAb jetzt sucht er morgens mit dir Flaschen (+3 Münzen am Tag). Dafür braucht ihr zusammen etwas mehr Essen.' },
        { label: 'Ihn wegschicken', run: () => {},
          result: 'Du hast selbst kaum genug. Der Hund trottet davon und sieht sich noch einmal um.' },
      ],
    },
    {
      id: 'brieftasche', day: 5, title: 'Die Brieftasche',
      text: 'Zwischen den Flaschen liegt eine Brieftasche. Darin sind 40 Münzen und ein Ausweis: „Marta Adler, Bäckerei am Markt“.',
      options: [
        { label: 'Zur Bäckerei bringen', run: (s) => { s.coins += 8; s.satt += 30; s.flags.ehrlich = true; },
          result: 'Frau Adler zählt nicht einmal nach. Sie drückt dir 8 Münzen und ein warmes Brot in die Hand. „Komm mal wieder vorbei“, sagt sie.' },
        { label: 'Das Geld behalten', run: (s) => { s.coins += 40; s.flags.behalten = true; },
          result: '40 Münzen. So viel hattest du lange nicht. Den Ausweis wirfst du in einen Briefkasten.' },
      ],
    },
    {
      id: 'pavel', day: 7, title: 'Pavel und die Gitarre',
      text: 'Am Markt spielt der alte Pavel Gitarre. Sein Hut ist voller Münzen. „Ich bring es dir bei“, sagt er. „15 Münzen für neue Saiten, die alte Gitarre schenke ich dir.“',
      options: [
        { label: '15 Münzen zahlen und lernen', need: (s) => s.coins >= 15, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 15; s.flags.musik = true; },
          result: 'Deine Finger tun weh, aber nach drei Abenden sitzt das erste Lied.\n\nNeue Arbeit: Straßenmusik.' },
        { label: 'Lieber sparen', run: () => {},
          result: 'Pavel nickt. „Ich bin jeden Tag hier.“' },
      ],
    },
    {
      id: 'adler', day: 9, cond: (s) => s.flags.ehrlich, title: 'Ein Angebot',
      text: 'Frau Adler steht unter der Brücke, mit einer Tüte Brötchen. „Mir fehlt morgens jemand in der Backstube. Ehrliche Leute sind selten. Willst du?“',
      options: [
        { label: 'Zusagen', run: (s) => { s.flags.baeckerei = true; s.satt += 25; },
          result: 'Ihr gebt euch die Hand.\n\nNeue Arbeit: Bäckerei-Aushilfe. Nach jeder Schicht gibt es Brot von gestern.' },
        { label: 'Ablehnen', run: (s) => { s.satt += 25; },
          result: '„Überleg es dir“, sagt sie und lässt die Brötchen da.' },
      ],
    },
    {
      id: 'gewissen', day: 9, cond: (s) => s.flags.behalten, title: 'Am Markt',
      text: 'An der Bäckerei hängt ein Zettel: „Aushilfe gesucht“. Hinter der Scheibe steht die Frau vom Ausweis. Sie sieht müde aus.',
      options: [
        { label: 'Hineingehen und die 40 Münzen zurückgeben', need: (s) => s.coins >= 40, needText: 'du hast keine 40 Münzen', run: (s) => { s.coins -= 40; s.flags.baeckerei = true; s.flags.ehrlich = true; },
          result: 'Sie schweigt lange. Dann sagt sie: „Dazu gehört Mut. Morgen um fünf in der Backstube.“\n\nNeue Arbeit: Bäckerei-Aushilfe.' },
        { label: 'Weitergehen', run: () => {},
          result: 'Du gehst schneller, bis der Markt hinter dir liegt.' },
      ],
    },
    {
      id: 'pavel2', day: 11, cond: (s) => !s.flags.musik, title: 'Pavel fragt noch einmal',
      text: '„Na, hast du es dir überlegt?“ Pavel hält dir die Gitarre hin. „15 Münzen für die Saiten.“',
      options: [
        { label: '15 Münzen zahlen und lernen', need: (s) => s.coins >= 15, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 15; s.flags.musik = true; },
          result: 'Nach drei Abenden sitzt das erste Lied.\n\nNeue Arbeit: Straßenmusik.' },
        { label: 'Nein, danke', run: () => {}, result: 'Pavel zuckt mit den Schultern und spielt weiter.' },
      ],
    },
    {
      id: 'regen', day: 12, cond: (s) => !s.owned.zimmer, title: 'Die kalte Nacht',
      text: 'Am Abend dreht der Wind. Der Regen kommt waagrecht unter die Brücke. In der Stadt gibt es eine Notunterkunft, das Bett kostet 6 Münzen.',
      options: [
        { label: 'In die Notunterkunft (6 Münzen)', need: (s) => s.coins >= 6, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 6; s.kraft += 12; },
          result: 'Ein Bett, eine Decke, eine heiße Dusche. Du schläfst zehn Stunden am Stück.' },
        { label: 'Draußen bleiben', run: (s) => { s.kraft -= s.owned.zelt ? 0 : s.owned.schlafsack ? 10 : 25; },
          result: (s) => (s.owned.zelt ? 'Das Zelt hält dicht. Du hörst dem Regen zu und schläfst ein.' : s.owned.schlafsack ? 'Der Schlafsack wird klamm. Am Morgen tut dir alles weh.' : 'Der Karton weicht auf. Du schläfst kaum und frierst bis in die Knochen.') },
      ],
    },
  ];

  D.eventText = (s, v) => (typeof v === 'function' ? v(s) : v);
  D.eventOptions = (s, ev) => ev.options.filter((o) => !o.show || o.show(s));
  D.dueEvent = (s) => D.EVENTS.find((ev) => !s.seen[ev.id] &&
    (ev.ch ? (s.chapter || 1) === ev.ch && s.day - (s.chapterDay || s.day) >= ev.after : s.day >= ev.day) &&
    (!ev.cond || ev.cond(s)));

  // ---------- Geschichten beim Erreichen eines Ziels ----------
  // Kapitel 1 erzählt life.js wie bisher. Für 2 bis 4: Umzug. Für 5: das Finale in drei Schritten.
  D.goalStory = function (s, from, days) {
    const dog = s.flags.hund;
    if (from === 2) return { title: 'Zwei Zimmer und ein Flur', text: 'Frau Szabo gibt dir zum Abschied die Hand und dann doch eine Umarmung. „Komm mich besuchen“, sagt sie.\n\nDie neue Wohnung hat zwei Zimmer, eine Küche mit Fenster und eine Heizung, die einfach warm wird. Das Kerzenglas packst du als Letztes ein und als Erstes wieder aus.\n\nKapitel 2 ist geschafft. Du hast ' + days + ' Tage gebraucht.' };
    if (from === 3) return { title: 'Ein Haus mit Garten', text: 'Die Bank nimmt die Anzahlung, den Rest zahlst du in Raten ab. Dafür bekommst du einen Schlüsselbund, ein Dach, das dir gehört, und einen Apfelbaum.' + (dog ? ' Knick rennt einmal ums Haus, dann gleich noch einmal.' : '') + '\n\nKapitel 3 ist geschafft. Du hast ' + days + ' Tage gebraucht.' };
    if (from === 4) return { title: 'Die Villa am Hang', text: 'Von der Terrasse aus siehst du die ganze Stadt: den Markt, die Krone, das Dach, unter dem deine Kammer war. Und wenn du genau hinsiehst, die Brücke.\n\nKapitel 4 ist geschafft. Du hast ' + days + ' Tage gebraucht.' };
    return null;
  };
  D.finale = function (s) {
    const f = s.flags;
    return [
      { title: 'Das Haus am Markt', button: 'Zur Brücke gehen',
        text: 'Das alte Haus am Markt gehört jetzt dir, und bald allen, die es brauchen: zwölf Betten, eine große Küche, ein Ofen, der zieht. Frau Szabo verwaltet die Schlüssel. Frau Adler bringt jeden Morgen Brot.' +
          (f.pavelSpielt ? ' Pavel spielt abends im Flur, wie versprochen.' : ' Pavel kommt abends mit der Gitarre vorbei.') +
          (f.geholfen ? ' Und die Frau, die früher zwei Pfeiler weiter geschlafen hat, kocht.' : '') +
          '\n\nEines fehlt noch.' },
      { title: 'Ein Licht mehr', button: 'Das Kerzenglas hinstellen',
        text: 'Am Abend nimmst du das alte Kerzenglas vom Fenster und gehst den Weg am Fluss entlang' + (f.hund ? ', Knick langsam neben dir' : '') + '. Unter der Brücke sitzt eine junge Person auf einem Karton, die Knie an die Brust gezogen. Sie sieht auf, müde und misstrauisch.' },
      { title: 'Lichterfeld', button: 'Weiter',
        text: 'Du zündest die Kerze an und stellst das Glas neben sie. „Am Markt gibt es ein Haus“, sagst du. „Die Tür ist offen. Und wenn du lieber hier bleibst: Das Licht gehört dir.“\n\nSie sieht lange in die kleine Flamme. Dann nickt sie.\n\nAuf dem Heimweg drehst du dich einmal um. Unter der Brücke brennt ein Licht.\n\nVon der Brücke bis hierher hast du ' + s.day + ' Tage gebraucht. Das Spiel geht weiter: Arbeite, wohne, lebe, so lange du magst.' },
    ];
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.LFData = D;
})(typeof self !== 'undefined' ? self : this);
