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
  // Bilder img/iso/ding_<id>.webp (Bogen 3 vom 08.12.2026, Job 191faebe).
  D.FOOD_LATER = [
    { id: 'stulle', name: 'Kaffee und Butterbrot', price: 6, satt: 25, kraft: 3 },
    { id: 'eintopf', name: 'Eintopf vom Herd', price: 12, satt: 55, kraft: 6 },
    { id: 'pasta', name: 'Nudeln mit Salat', price: 20, satt: 85, kraft: 12 },
  ];
  D.foods = (s) => ((s.chapter || 1) >= 2 ? D.FOOD_LATER : D.FOOD);

  // Energie (Spieler 09.12.2026: „Es muss auch eine Möglichkeit geben nur Energie zu kaufen“): nur Kraft, kein Satt.
  // Etwa eine Münze je Kraft: teurer als eine Nacht Schlaf (gratis), je Kraft aber noch besser als Essen (dort kommt Kraft nebenbei).
  // Zuerst war es etwa eine halbe Münze je Kraft; Spieler am 09.12.2026: „Energie soll das doppelte kosten wie jetzt“, darum verdoppelt.
  // Gegen den Lohnabzug bei Erschöpfung (unter 30 Kraft nur 75 % Lohn) lohnt der Kauf jetzt erst ab Kapitel 3 (Abzug dort 25 bis 92 Münzen gegen 16 bis 30 für die Energie); in Kapitel 1 und 2 (Abzug 3 bis 15) lohnt er dafür nicht mehr. Sonst vor allem eine Versicherung gegen den Zusammenbruch.
  // Bild: Thermoskanne (img/iso/ding_thermos.webp) mit Blitz-Marke. Ab Kapitel 2 größere Mengen, weil die Arbeit mehr Kraft kostet.
  D.ENERGY = [
    { id: 'kaffee', name: 'Kaffee aus der Kanne', price: 10, kraft: 10 },
    { id: 'kaffee_stark', name: 'Starker Kaffee', price: 18, kraft: 20 },
  ];
  D.ENERGY_LATER = [
    { id: 'espresso', name: 'Kaffee vom Herd', price: 16, kraft: 15 },
    { id: 'drink', name: 'Energydrink', price: 30, kraft: 30 },
  ];
  D.energies = (s) => ((s.chapter || 1) >= 2 ? D.ENERGY_LATER : D.ENERGY);
  D.energy = (id) => byId(D.ENERGY, id) || byId(D.ENERGY_LATER, id);
  // Energie kaufen: Münzen ab, Kraft hinauf (höchstens 100), Satt bleibt. Gibt die gewonnene Kraft zurück, 0 wenn es nicht geht (zu wenig Münzen oder Kraft schon voll).
  // Zählt nicht als Essen: die Tagesaufgabe „Iss etwas Warmes“ bleibt offen.
  D.buyEnergy = function (s, e) {
    if (!e || s.coins < e.price || s.kraft >= 100) return 0;
    const before = s.kraft;
    s.coins -= e.price;
    s.kraft = Math.min(100, s.kraft + e.kraft);
    return s.kraft - before;
  };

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

  // ---------- Aufwerten (Spieler 09.12.2026: „Inventar aufleveln, dann schaut es besser aus und bessere Stats“) ----------
  // Jedes Ding unten gibt es in drei Stufen. Stufe 1 ist das Ding selbst (Name, Text und Wirkung stehen oben bei den Gütern); hier stehen Stufe 2 und 3:
  // Name, Text (ohne Zahlen, die rechnet das Fenster aus) und die volle Wirkung der Stufe (ersetzt die davor, Schreibweise wie `fx` oben).
  // Preis: Stufe 2 = 1,5 × Grundpreis, Stufe 3 = 3 × Grundpreis, auf 5 gerundet (D.upPrice). Spielstand: save.up = { id: Stufe } (fehlt = Stufe 1).
  // Bilder: img/iso/up_<id>_<Stufe>.webp (dieselbe Zeichnung in drei Ausbaustufen, Stufe 1 bis 3).
  // Aufwerten ist freiwillig: die Wirkung steigt je Stufe nur wenig (Kraft +1, Lohn +2 %, Morgenmünzen +2, Erfahrung +1 je Schicht, Satt −1 mehr gespart,
  // Fahrzeug +1 bis +2), der Preis ist hoch. Es ist die Geldsenke für Spieler, die schon alles haben (Rechnung: tools/simulate.js, Abschnitt „Aufwerten“).
  D.UP_MULT = [1.5, 3];
  D.UPS = {
    // Kapitel 1 (Schuhe: nur Kraft, Handy: Lohn; die Dinge selbst haben oben keine Wirkung)
    schuhe: [
      { name: 'Lederstiefel', fx: { kraft: 1 }, text: 'Gut genähte dunkelbraune Stiefel mit roten Schnürsenkeln. Du läufst weit, ohne müde zu werden.' },
      { name: 'Wanderstiefel', fx: { kraft: 2 }, text: 'Hohe Stiefel mit dicken Sohlen und gepolsterten Schäften. Kein Weg ist dir mehr zu weit.' },
    ],
    schlafsack: [
      { name: 'Dicker Schlafsack', fx: { kraft: 2 }, text: 'Waldgrün, dick gesteppt, mit Kapuze und Kordel. Die Kälte bleibt draußen.' },
      { name: 'Expeditionsschlafsack', fx: { kraft: 3 }, text: 'Ein Mumienschlafsack mit Kapuze und dicken Kammern. Selbst Frost kann dir nichts mehr.' },
    ],
    zelt: [
      { name: 'Großes Zelt', fx: { kraft: 2 }, text: 'Olivgrün, mit kleinem Vordach, zwei Fenstern und einer warmen Laterne. Du kannst aufrecht sitzen.' },
      { name: 'Kabinenzelt', fx: { kraft: 4 }, text: 'Ein sandfarbenes Zelt mit Veranda, Teppich, Vorhängen und Laterne. Fast schon ein Haus.' },
    ],
    handy: [
      { name: 'Neues Handy', fx: { pay: 0.03 }, text: 'Klarer Bildschirm, stabile Hülle, endlich guter Empfang. Du verpasst keinen Anruf mehr.' },
      { name: 'Modernes Smartphone', fx: { pay: 0.06 }, text: 'Ein glattes Smartphone mit riesigem Bildschirm. Die Aufträge finden dich von allein.' },
    ],
    // Kapitel 2
    k2_bett: [
      { name: 'Eichenbett', fx: { kraft: 4 }, text: 'Ein stabiles Eichenbett mit geschnitzter Lehne, dicker Matratze und zwei Kissen. Du schläfst tiefer.' },
      { name: 'Himmelbett', fx: { kraft: 5 }, text: 'Ein Himmelbett aus dunklem Nussholz mit Vorhängen und schwerer Steppdecke. Du wachst auf wie neu.' },
    ],
    k2_tisch: [
      { name: 'Küchentisch mit Herd', fx: { hunger: -6 }, text: 'Ein fester Tisch, zwei Stühle und ein richtiger Zweiplattenherd. Es gibt öfter was Warmes.' },
      { name: 'Küchenzeile', fx: { hunger: -7 }, text: 'Eine kleine Küche mit Kupfertöpfen, Regal und Esstisch. Ein richtiges Essen, das ewig vorhält.' },
    ],
    k2_lampe: [
      { name: 'Messinglampe', fx: { xp: 2 }, text: 'Eine Stehlampe aus Messing mit Faltenschirm. Das Licht ist wärmer, du liest länger.' },
      { name: 'Bogenlampe', fx: { xp: 3 }, text: 'Eine große Bogenlampe mit Glaskugel auf schwerem Marmorfuß. Du lernst jeden Abend dazu.' },
    ],
    k2_vorhang: [
      { name: 'Wollvorhänge', fx: { kraft: 3 }, text: 'Dicke blaue Vorhänge mit Blumenmuster und zwei Pflanzen auf der Fensterbank. Es bleibt dunkel und still.' },
      { name: 'Samtvorhänge mit Palme', fx: { kraft: 4 }, text: 'Schwere Samtvorhänge mit Quasten und eine hohe Palme. Der Morgen kann kommen, du schläfst weiter.' },
    ],
    k2_kette: [
      { name: 'Bunte Lichterkette', fx: { morning: 5 }, text: 'Bunte Glühbirnen in Gold, Rosa und Blau, dreimal durch den Raum gehängt. Der Morgen fängt schön an.' },
      { name: 'Lichtervorhang', fx: { morning: 7 }, text: 'Ein Vorhang aus hunderten winzigen goldenen Lichtern. Du gehst gern in den Tag.' },
    ],
    fahrrad: [
      { name: 'Stadtrad', fx: { weg: 5 }, text: 'Himmelblau, mit Weidenkorb, Ledersattel und Lampe. Der Weg fliegt dahin.' },
      { name: 'Reiserad', fx: { weg: 6 }, text: 'Cremefarben, mit Gepäckträger, Holzkiste voller Blumen und Chromklingel. Jeder Weg ist ein Ausflug.' },
    ],
    // Kapitel 3
    k3_sofa: [
      { name: 'Dreisitzer-Sofa', fx: { kraft: 4 }, text: 'Ein breites Sofa in warmem Blaugrün mit vier dicken Kissen und einer Decke. Hier kann man liegen.' },
      { name: 'Chesterfield-Sofa', fx: { kraft: 5 }, text: 'Ein Chesterfield aus kastanienbraunem Leder mit Messingnieten. Du sinkst ein und bist sofort zu Hause.' },
    ],
    k3_regal: [
      { name: 'Hohes Bücherregal', fx: { pay: 0.07 }, text: 'Ein hohes Eichenregal bis zur Decke, voller Bücher, mit Globus. Du lernst jeden Abend mehr.' },
      { name: 'Bibliothek mit Leiter', fx: { pay: 0.09 }, text: 'Ein dunkles Mahagoniregal mit Rolleiter, Lederbänden und Messinglampe. Du weißt fast alles.' },
    ],
    k3_esstisch: [
      { name: 'Eichentisch mit Lampe', fx: { hunger: -6 }, text: 'Ein ovaler Eichentisch, vier gepolsterte Stühle und eine Lampe mit gelbem Glas. Ihr esst gern hier.' },
      { name: 'Festtafel', fx: { hunger: -7 }, text: 'Eine lange Tafel mit sechs Stühlen, Läufer, Kerzen und einer Kristalllampe. Jedes Essen wird ein Fest.' },
    ],
    k3_pflanzen: [
      { name: 'Pflanzengruppe', fx: { pay: 0.07 }, text: 'Drei große Pflanzen auf einem Holzständer, darüber zwei Bilder. Die Wohnung atmet.' },
      { name: 'Zimmergarten', fx: { pay: 0.09 }, text: 'Geigenfeige und Farn auf einem Stufenständer, darüber drei Bilder in Goldrahmen. Ein kleiner Garten im Haus.' },
    ],
    // Kapitel 4
    k4_kamin: [
      { name: 'Steinkamin', fx: { kraft: 4 }, text: 'Ein Kamin aus Naturstein mit Eichenbalken, Funkenschutz und Holzkorb. Das Feuer brennt ruhiger.' },
      { name: 'Marmorkamin', fx: { kraft: 5 }, text: 'Ein weißer Marmorkamin mit Spiegel darüber, Messingzange und Kupferkorb. Das Feuer füllt den ganzen Raum.' },
    ],
    k4_sessel: [
      { name: 'Samtsessel', fx: { pay: 0.07 }, text: 'Ein tiefer grüner Samtsessel mit Fußhocker auf einem dicken Teppich. Hier planst du in Ruhe.' },
      { name: 'Ledersessel mit Prachtteppich', fx: { pay: 0.09 }, text: 'Ein gesteppter Ledersessel mit Messingnieten, Hocker und schwerem Teppich in Rot, Blau und Gold. Hier fallen die besten Entscheidungen.' },
    ],
    k4_buecher: [
      { name: 'Bücherwand mit Leiter', fx: { pay: 0.07 }, text: 'Eine hohe Eichenwand mit Rolleiter, Globus und Tischlampe. Hunderte Bücher.' },
      { name: 'Bibliothek', fx: { pay: 0.09 }, text: 'Eine ganze Bibliothek aus dunklem Holz mit Messingleiter, Ledersessel und Globus. Du weißt mehr als alle.' },
    ],
    k4_laternen: [
      { name: 'Gartenlaternen', fx: { hunger: -6 }, text: 'Drei Laternen aus schwarzem Schmiedeeisen mit Glas, an einer Steinkante. Der Garten leuchtet.' },
      { name: 'Prunklaternen', fx: { hunger: -7 }, text: 'Vier verzierte Laternen entlang eines Gartenwegs. Abends sieht der Garten aus wie im Märchen.' },
    ],
    auto_alt: [
      { name: 'Repariertes Auto', fx: { weg: 10 }, text: 'Frisch lackiert, glänzende Stoßstangen, keine Rostflecken mehr. Der Motor schnurrt.' },
      { name: 'Oldtimer', fx: { weg: 12 }, text: 'Ein liebevoll restaurierter Oldtimer in Creme und Dunkelgrün mit Weißwandreifen. Alle schauen hin.' },
    ],
    // Kapitel 5
    k5_leuchter: [
      { name: 'Kronleuchter aus Messing', fx: { pay: 0.07 }, text: 'Acht Kerzenlichter und kleine Glastropfen an Messingarmen. Die Halle glänzt.' },
      { name: 'Kristall-Kronleuchter', fx: { pay: 0.09 }, text: 'Zwei Etagen, zwölf Lichter, hunderte Kristalle. Wer das sieht, redet gern über Geschäfte.' },
    ],
    k5_fluegel: [
      { name: 'Konzertflügel', fx: { kraft: 4 }, text: 'Ein schwarz glänzender Konzertflügel mit offenem Deckel und Lederbank. Der Klang trägt bis ins Treppenhaus.' },
      { name: 'Weißer Prunkflügel', fx: { kraft: 5 }, text: 'Ein weißer Flügel mit goldenen Beinen und Samtbank. Du spielst, und das ganze Haus hört zu.' },
    ],
    k5_terrasse: [
      { name: 'Terrasse mit Brüstung', fx: { hunger: -6 }, text: 'Eine Steinbrüstung, drei Messinglaternen und zwei Lorbeerbäumchen. Das Frühstück schmeckt besser.' },
      { name: 'Prunkterrasse', fx: { hunger: -7 }, text: 'Weiße Brüstung, ein kleiner Eisentisch mit zwei Stühlen, vier goldene Laternen. Der Fluss liegt dir zu Füßen.' },
    ],
    k5_fest: [
      { name: 'Festtafel mit Kerzen', fx: { pay: 0.07 }, text: 'Eine lange Tafel mit sechs Kerzengläsern, Obst und Blumen, darüber Lichter. Alle sind eingeladen.' },
      { name: 'Festbankett', fx: { pay: 0.09 }, text: 'Weißes Tischtuch, zehn Kerzen, goldene Teller, Gläser und große Blumen. Ein Fest, das niemand vergisst.' },
    ],
    auto_neu: [
      { name: 'Edle Limousine', fx: { weg: 14 }, text: 'Silbergrau, mit Chrom und Leichtmetallrädern. Du fährst vor, und die Leute drehen sich um.' },
      { name: 'Luxuslimousine', fx: { weg: 16 }, text: 'Lang, tiefschwarz, mit Chrom und goldenen Zierleisten. Du kommst an wie jemand, der es geschafft hat.' },
    ],
  };
  // Stufe eines Dings (1 bis 3). Nur gekaufte Dinge mit Aufwertung haben mehr als Stufe 1.
  D.upLevel = function (s, g) {
    if (!D.UPS[g.id] || !s.owned[g.id]) return 1;
    const l = (s.up && s.up[g.id]) | 0;
    return l >= 3 ? 3 : l <= 1 ? 1 : l;
  };
  // Das Ding mit Name, Text und Wirkung seiner Stufe (Stufe 1: das Ding selbst).
  D.atLevel = function (s, g) {
    const l = D.upLevel(s, g);
    if (l === 1) return g;
    const u = D.UPS[g.id][l - 2];
    return Object.assign({}, g, { name: u.name, text: u.text, fx: u.fx });
  };
  D.upPrice = (g, level) => Math.round((g.price * D.UP_MULT[level - 2]) / 5) * 5;
  // Nächste Stufe: { level, name, text, fx, price } oder null (nicht gekauft, nicht aufwertbar oder schon Stufe 3).
  D.upNext = function (s, g) {
    const defs = D.UPS[g.id];
    if (!defs || !s.owned[g.id]) return null;
    const l = D.upLevel(s, g);
    if (l >= 3) return null;
    const u = defs[l - 1];
    return { level: l + 1, name: u.name, text: u.text, fx: u.fx, price: D.upPrice(g, l + 1) };
  };
  // Aufwerten. Gibt null zurück, wenn es nicht geht (nicht gekauft, schon Stufe 3, zu wenig Münzen), sonst { level, price, name }.
  D.upgrade = function (s, g) {
    const nx = D.upNext(s, g);
    if (!nx || s.coins < nx.price) return null;
    s.coins -= nx.price;
    s.up = Object.assign({}, s.up, { [g.id]: nx.level });
    return { level: nx.level, price: nx.price, name: nx.name };
  };

  // ---------- Regeln ----------
  D.clamp = function (s) {
    s.satt = Math.max(0, Math.min(100, Math.round(s.satt)));
    s.kraft = Math.max(0, Math.min(100, Math.round(s.kraft)));
    s.coins = Math.max(0, Math.round(s.coins));
  };

  // Summe der Wirkungen aller gekauften Einrichtungsdinge (sie ziehen mit um).
  // Seit 09.12.2026 zählt die Stufe des Dings (D.atLevel); `xp` ist die Zahl der zusätzlichen Erfahrungspunkte je Schicht (0 = keine, Stehlampe 1, aufgewertet 2 oder 3).
  D.fx = function (s) {
    const f = { kraft: 0, hunger: 0, xp: 0, pay: 0, morning: 0, weg: 0 };
    for (const g0 of D.ALL_GOODS) {
      if (!s.owned[g0.id]) continue;
      const g = D.atLevel(s, g0);
      if (!g.fx) continue;
      if (g.fx.kraft) f.kraft += g.fx.kraft;
      if (g.fx.hunger) f.hunger += g.fx.hunger;
      if (g.fx.xp) f.xp = Math.max(f.xp, g.fx.xp === true ? 1 : g.fx.xp);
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
    if (f.xp) out.push('Erfahrung zählt ' + ['doppelt', 'dreifach', 'vierfach'][(f.xp === true ? 1 : f.xp) - 1]);
    if (f.pay) out.push('Lohn +' + Math.round(f.pay * 100) + ' %');
    if (f.morning) out.push('+' + f.morning + ' Münzen am Morgen');
    if (f.weg) out.push('Schicht kostet ' + f.weg + ' Kraft weniger');
    return out.join(' · ');
  };

  D.jobLevel = (s, job) => Math.min(3, Math.floor(((s.shifts[job.id] || 0) + ((s.xpBonus && s.xpBonus[job.id]) || 0)) / 5));
  D.payFor = (s, job, stars) =>
    // 08.12.2026 (Wunsch „mehr Inhalt in Kapitel 1“): am Tag des kaputten Pfandautomaten gibt es für Flaschen nur den halben Lohn.
    Math.round(job.pay * D.STAR_SHARE[stars - 1] * (1 + 0.1 * D.jobLevel(s, job)) * (1 + D.fx(s).pay) * (s.kraft < D.TIRED_BELOW ? 0.75 : 1) *
      (job.id === 'flaschen' && s.flags && s.flags.pfandDay === s.day ? 0.5 : 1));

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
    // Kapitel 1: dazu die Aufwertungen von Schuhen, Schlafsack und Zelt (ohne Aufwertung ist die Summe 0).
    const up = D.fx(s).kraft;
    if (s.owned.zimmer) return 15 + up;
    if (s.owned.zelt) return (s.owned.schlafsack ? 13 : 10) + up;
    if (s.owned.schlafsack) return 3 + up;
    return -8 + up;
  };
  D.sleepPlace = (s) => ((s.chapter || 1) >= 2 ? D.chapter(s).place
    : s.owned.zimmer ? 'in deinem Zimmer' : s.owned.zelt ? 'im Zelt' : s.owned.schlafsack ? 'im Schlafsack' : 'auf dem Karton');
  // 08.12.2026: die Thermoskanne vom Flohmarkt (kleines Erlebnis) hält warm: Satt sinkt nachts um 3 weniger.
  D.hungerPerNight = (s) => Math.max(10, D.HUNGER_PER_NIGHT + (s.flags.hund ? 5 : 0) + D.fx(s).hunger - (s.flags.thermos ? 3 : 0));
  // Die Nacht des Einzugs ist frei (die Kaution deckt sie).
  D.rentDue = (s) => ((s.chapter || 1) >= 2 && s.day !== s.chapterDay ? D.chapter(s).rent : 0);
  D.morningCoins = (s) => (s.flags.hund ? 3 : 0) + D.fx(s).morning;

  // Eine Nacht: Hunger, Kraft, Miete, Zusammenbruch, Münzen am Morgen. Gibt zurück, was passiert ist.
  D.night = function (s) {
    // 08.12.2026 (Wunsch „mehr Inhalt“): Tagesaufgabe „Spar heute“ wird vor der Nacht geprüft.
    const daily = D.dailyCheck(s, { type: 'sleep', coins: s.coins });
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
    // 08.12.2026: Zinsen aufs Sparbuch (ab Kapitel 2), neue Kurse (ab Kapitel 3), Einnahme der eigenen Firma (ab Kapitel 3).
    const zins = D.interest(s);
    const news = D.stockTick(s);
    const firma = collapsed ? 0 : D.firmaMorning(s);
    s.coins += firma;
    s.phase = 'morgen';
    D.clamp(s);
    return { collapsed: collapsed, lost: lost, dog: dog, d: d, place: place, rent: rent, rentMissed: rentMissed, daily: daily, zins: zins, news: news, firma: firma };
  };

  // Kraft, die eine Schicht kostet. Kapitel 1 bleibt frei (dort zählt der Schlafplatz); danach kostet großes Brett mehr.
  // Kapitel 2 kostet mehr (Spieler 08.12.2026: „Level 2 hat man automatisch mehr Kraft. Die Arbeit soll mehr Kraft kosten.“): kraftJob 9 statt 7 je Feld (7×7: 27 statt 21), Nacht +13 statt +14. Simulation: Kapitel 2 dauert dann etwa 35 statt 27 Tage.
  D.shiftKraft = (s, job) => ((s.chapter || 1) >= 2 ? Math.max(0, Math.max(0, job.size - 4) * (D.chapter(s).kraftJob || D.KRAFT_PER_SIZE) - D.fx(s).weg) : 0);
  // Das beste Fahrzeug, das man besitzt (oder null).
  D.vehicle = (s) => D.ALL_GOODS.filter((g) => g.fx && g.fx.weg && s.owned[g.id]).sort((a, b) => b.fx.weg - a.fx.weg)[0] || null;

  // Schicht geschafft (die Münzen bucht das Rätsel selbst).
  // extra (neu 08.12.2026, darf fehlen): { elapsed: Sekunden, crosses: Zahl der Kreuze am Ende } für die Tagesaufgaben.
  // Gibt zurück: { daily: Belohnung der Tagesaufgabe (0 = keine), find: Fundstück oder null, count: Fundstücke gesamt, album: Album gerade voll }.
  D.shiftDone = function (s, job, stars, pay, extra) {
    s.kraft -= D.shiftKraft(s, job);
    s.shifts[job.id] = (s.shifts[job.id] || 0) + 1;
    const xp = D.fx(s).xp;
    if (xp) {
      s.xpBonus = s.xpBonus || {};
      s.xpBonus[job.id] = (s.xpBonus[job.id] || 0) + xp;
    }
    s.stats.shifts++;
    s.stats.earned += pay;
    if (stars === 3) s.stats.perfect++;
    if (job.perkSatt) s.satt += job.perkSatt;
    s.phase = 'abend';
    s.board = null;
    extra = extra || {};
    const res = { daily: D.dailyCheck(s, { type: 'shift', stars: stars, jobId: job.id, size: job.size, elapsed: extra.elapsed, crosses: extra.crosses }) };
    Object.assign(res, D.findAfterShift(s, job));
    D.clamp(s);
    return res;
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
    // Neue Kleidung (Stufe) kaufen heißt: sie anziehen (wear = null: die höchste gekaufte Stufe, wie früher).
    if (g.id === 'kleidung' || g.id === 'fein' || g.id === 'tasche' || g.id === 'schirm') s.wear = null;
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

  // ---------- Looks und getragene Kleidung (09.12.2026, Spieler: „Mützen, Jacken oder Farben … dann erstell diese mit banana 3“) ----------
  // Die Stufen der Kleidung (alt → sauber → fein → tasche → schirm) kommen aus den Gütern. Dazu sechs Looks nur zum Schönsein (kein Vorteil, nur Münzen);
  // Bilder img/iso/figur_<n>_<id>.webp (neun Figuren je Look). Was die Figur trägt, steht in `wear`: null = die höchste gekaufte Stufe (wie früher),
  // sonst eine Stufe oder ein gekaufter Look. Preise etwa zwei bis drei Arbeitstage des Kapitels (Einnahmen Kapitel 2 bis 5: 54, 137, 306, 556 je Tag).
  D.STAGES = ['alt', 'sauber', 'fein', 'tasche', 'schirm'];
  D.STAGE_GOOD = { sauber: 'kleidung', fein: 'fein', tasche: 'tasche', schirm: 'schirm' };
  D.LOOKS = [
    { id: 'muetze', name: 'Strickmütze', price: 90, ch: 2, text: 'Dicke Wolle mit einer kleinen Bommel. Die Ohren bleiben warm.' },
    { id: 'regen', name: 'Regenmantel', price: 140, ch: 2, text: 'Wasserdicht, mit Kapuze und glänzenden Gummistiefeln. Regen darf kommen.' },
    { id: 'sommer', name: 'Sommerlook', price: 260, ch: 3, text: 'Strohhut und luftiges Leinenhemd. Fast wie Urlaub.' },
    { id: 'leder', name: 'Lederjacke', price: 380, ch: 3, text: 'Schwarzes Leder mit silbernem Reißverschluss. Wer sie trägt, wirkt cool.' },
    { id: 'winter', name: 'Wintermantel', price: 700, ch: 4, text: 'Dick und lang, mit weichem Kragen. Hier friert niemand.' },
    { id: 'fest', name: 'Festanzug', price: 1200, ch: 5, text: 'Dunkelblau mit Weste und Fliege, für die großen Anlässe.' },
  ];
  // Größenfaktor je Figur und Look (Mützen und Hüte machen das Bild höher; die Körpergröße bleibt gleich). Erzeugt von tools/kleider_bauen.js.
  D.LOOK_S = {"1":{"muetze":[1.0343,0],"regen":[1,0],"sommer":[1.0186,0.0084],"leder":[1,0.0017],"winter":[1,0.0017],"fest":[1,0]},"2":{"muetze":[1.0843,0.0016],"regen":[1,0.0005],"sommer":[1.0357,0.0356],"leder":[1,0],"winter":[1,0],"fest":[1,0]},"3":{"fest":[1.01,0],"muetze":[1.0214,0.0001],"regen":[1,0],"sommer":[1.0071,0.0028],"leder":[1,0.0006],"winter":[1.0014,0.0028]},"4":{"leder":[1,0],"muetze":[1.0643,0.0003],"regen":[1,0.002],"sommer":[1.0357,0.0497],"winter":[1,0.0025],"fest":[1,0.0003]},"5":{"muetze":[1.0471,0],"regen":[1,0],"sommer":[1.0229,0.0255],"leder":[1,0],"winter":[1,0],"fest":[1.0014,0]},"6":{"muetze":[1.0614,0.0013],"regen":[1,0.0069],"sommer":[1.0314,0.0467],"leder":[1,0.0007],"winter":[1,0.0001],"fest":[1,0]},"7":{"muetze":[1.04,0],"regen":[1,0.0012],"sommer":[1.0343,0.032],"leder":[1,0],"winter":[1,0.0029],"fest":[1,0]},"8":{"muetze":[1.0371,0],"regen":[1,0],"sommer":[1.0186,0.0409],"leder":[1,0],"winter":[1,0.0025],"fest":[1,0]},"9":{"muetze":[1.0486,0.0012],"regen":[1,0],"sommer":[1.02,0.0114],"leder":[1,0],"winter":[1,0],"fest":[1,0]}}; // KLEIDER_S
  D.look = (id) => D.LOOKS.find((l) => l.id === id) || null;
  D.hasLook = (s, id) => !!(s.looks && s.looks[id]);
  D.stageOwned = (s, id) => id === 'alt' || !!(D.STAGE_GOOD[id] && s.owned[D.STAGE_GOOD[id]]);
  D.topStage = (s) => (s.owned.fein && s.owned.tasche ? (s.owned.schirm ? 'schirm' : 'tasche') : s.owned.fein ? 'fein' : s.owned.kleidung ? 'sauber' : 'alt');
  // Gehört dir das? (Stufe oder Look)
  D.ownsWear = (s, id) => (D.STAGES.indexOf(id) >= 0 ? D.stageOwned(s, id) : !!D.look(id) && D.hasLook(s, id));
  // Was die Figur gerade trägt: die gewählte Kleidung, wenn sie dir gehört, sonst die höchste gekaufte Stufe.
  D.worn = (s) => (s.wear && D.ownsWear(s, s.wear) ? s.wear : D.topStage(s));
  D.wear = function (s, id) {
    if (!D.ownsWear(s, id)) return false;
    s.wear = id;
    return true;
  };
  // Zustand eines Looks: owned (gehört dir), soon (kommt in einem späteren Kapitel), open (kaufbar)
  D.lookState = (s, l) => (D.hasLook(s, l.id) ? 'owned' : l.ch > (s.chapter || 1) ? 'soon' : 'open');
  D.buyLook = function (s, l) {
    if (D.lookState(s, l) !== 'open' || s.coins < l.price) return null;
    s.coins -= l.price;
    s.looks = Object.assign({}, s.looks, { [l.id]: true });
    s.wear = l.id;
    return { id: l.id, price: l.price };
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

  // =====================================================================================================
  // 08.12.2026 – Mehr Inhalt in Kapitel 1, Geld anlegen, eigene Firma (Plan: wissen/Plan_Wirtschaft_und_Kapitel1.md)
  // Spieler: „Level 1 gehören noch Sachen eingefügt damit es nicht zu schnell langweilig wird.“, „Später eigene Firma gründen können.“,
  // „Investition machen können.“ Alles nur Ergänzungen: Spielstände ohne die neuen Felder laufen weiter (s.daily, s.finds, s.bank, s.firma, s.eventDay).
  // =====================================================================================================

  // Feste Zufallszahl 0 bis 1 aus beliebigen Angaben (Tag, Name …): gleiche Angaben, gleiche Zahl. Nie Math.random, damit Neuladen nichts ändert.
  D.rnd = function () {
    const str = Array.prototype.join.call(arguments, '|');
    let h = 2166136261;
    for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 15; h = Math.imul(h, 2246822507); h ^= h >>> 13; h = Math.imul(h, 3266489909); h ^= h >>> 16;
    return (h >>> 0) / 4294967296;
  };
  const chOf = (s) => Math.max(1, Math.min(D.LAST_CHAPTER, s.chapter | 0 || 1));

  // ---------- A1. Tagesaufgabe ----------
  // Jeden Morgen eine kleine Aufgabe, fest aus Tag und Kapitel. Belohnung einmal je Tag; unerfüllt verfällt sie ohne Strafe.
  // Plan nannte 6/12/25/45/70; die Simulation zeigte dann Kapitel 1 und 2 um 3 bis 5 Tage schneller (Ziel: höchstens 2), darum gesenkt (08.12.2026).
  D.DAILY_REWARD = [8, 15, 30, 50, 80]; // Münzen je Kapitel 1 bis 5
  D.dailyReward = (s) => D.DAILY_REWARD[chOf(s) - 1];
  const round5 = (v) => Math.max(5, Math.round(v / 5) * 5);
  D.openJobs = (s) => D.JOBS.filter((j) => D.jobState(s, j) === 'open');
  // „Spar heute“: etwa zwei Tageslöhne der besten offenen Arbeit.
  D.dailySave = (s) => round5(2 * Math.max(...D.openJobs(s).map((j) => j.pay)));
  D.daily = function (s) {
    if (s.daily && s.daily.day === s.day) return s.daily;
    const ids = ['stern3', 'schnell', 'warm'];
    const open = D.openJobs(s).sort((a, b) => b.pay - a.pay);
    if (open.length >= 2) ids.push('arbeit');
    ids.push('spar');
    if (s.day >= 6) ids.push('kreuz');
    const id = ids[Math.floor(D.rnd('tag', s.day, chOf(s)) * ids.length)];
    const d = { day: s.day, id: id, done: false };
    if (id === 'arbeit') d.job = open[1 + Math.floor(D.rnd('tagjob', s.day) * (open.length - 1))].id; // nie die bestbezahlte
    if (id === 'spar') d.amount = D.dailySave(s);
    s.daily = d;
    return d;
  };
  D.dailyText = function (s) {
    const d = D.daily(s);
    switch (d.id) {
      case 'stern3': return 'Eine Schicht mit drei Sternen';
      case 'schnell': return 'Eine Schicht ohne Fehler und Tipp in unter ' + (chOf(s) <= 1 ? 3 : 5) + ' Minuten';
      case 'warm': return 'Iss heute etwas Warmes';
      case 'arbeit': return 'Arbeite heute als ' + (D.job(d.job) ? D.job(d.job).name : '…');
      case 'spar': return 'Spar heute: Geh mit mindestens ' + d.amount + ' Münzen schlafen';
      default: return 'Eine Schicht ohne ein einziges Kreuz';
    }
  };
  // Aufgabe erfüllt: Münzen gutschreiben (einmal je Tag). Gibt die Belohnung zurück, sonst 0.
  D.dailyDone = function (s) {
    const d = D.daily(s);
    if (d.done) return 0;
    d.done = true;
    const r = D.dailyReward(s);
    s.coins += r;
    if (s.stats) s.stats.daily = (s.stats.daily || 0) + 1;
    return r;
  };
  // ev: { type: 'shift', stars, jobId, size, elapsed, crosses } | { type: 'eat', index } | { type: 'sleep', coins }
  D.dailyCheck = function (s, ev) {
    const d = D.daily(s);
    if (d.done) return 0;
    let ok = false;
    if (ev.type === 'shift') {
      if (d.id === 'stern3') ok = ev.stars === 3;
      else if (d.id === 'schnell') ok = ev.stars === 3 && typeof ev.elapsed === 'number' && ev.elapsed < (ev.size <= 6 ? 180 : 300);
      else if (d.id === 'arbeit') ok = ev.jobId === d.job;
      else if (d.id === 'kreuz') ok = ev.crosses === 0;
    } else if (ev.type === 'eat') ok = d.id === 'warm' && ev.index >= 1;
    else if (ev.type === 'sleep') ok = d.id === 'spar' && ev.coins >= d.amount;
    return ok ? D.dailyDone(s) : 0;
  };

  // ---------- A2. Kleine Erlebnisse in Kapitel 1 ----------
  // Gleiche Form wie D.EVENTS. Wirkungen klein (±2 bis ±10).
  D.SMALL_EVENTS = [
    {
      id: 's_flohmarkt', title: 'Flohmarkt am Fluss', cond: (s) => !s.flags.thermos,
      text: 'Am Flussweg breitet jemand Decken aus: alte Teller, Bücher, eine Thermoskanne mit Beule. „Acht Münzen“, sagt die Frau dahinter. „Die hält Suppe stundenlang warm.“',
      options: [
        { label: 'Die Thermoskanne kaufen (8 Münzen)', need: (s) => s.coins >= 8, needText: 'dir fehlen Münzen', run: (s) => { s.coins -= 8; s.flags.thermos = true; },
          result: 'Sie ist verbeult, aber dicht. Abends füllst du sie mit heißem Wasser und trinkst nachts davon. Satt sinkt nachts um 3 weniger.' },
        { label: 'Nur ein bisschen stöbern', run: () => {},
          result: 'Du hältst ein altes Buch in der Hand, legst es wieder hin und gehst weiter. Aber schön war es.' },
      ],
    },
    {
      id: 's_tourist', title: 'Wohin geht’s zum Dom?',
      text: 'Ein Mann mit einem großen Rucksack hält dir einen zerknitterten Stadtplan hin. „Entschuldigung, wo ist der Dom?“ Er sieht ziemlich verloren aus.',
      options: [
        { label: 'Den Weg erklären', run: (s) => { s.coins += 3; },
          result: 'Du zeichnest ihm den Weg in die Luft. Er bedankt sich dreimal und drückt dir 3 Münzen in die Hand.' },
        { label: 'Ein Stück mitgehen', run: (s) => { s.kraft += 2; },
          result: 'Ihr geht am Fluss entlang. Er erzählt von seiner Heimat, du von den besten Bänken der Stadt. Die frische Luft tut gut: Kraft +2.' },
      ],
    },
    {
      id: 's_strassenfest', title: 'Straßenfest',
      text: 'Auf dem Marktplatz stehen Girlanden und lange Tische. „Heute gibt es Gratissuppe für alle!“, ruft jemand durch ein Megafon. Eine Schlange hat sich schon gebildet.',
      options: [
        { label: 'Anstellen und eine Schüssel holen', run: (s) => { s.satt += 20; },
          result: 'Kürbissuppe mit Brot, heiß und dick. Du isst im Stehen und hörst der Blasmusik zu. Satt +20.' },
        { label: 'Anderen den Vortritt lassen und nur zuhören', run: (s) => { s.kraft += 4; },
          result: 'Du lehnst dich an einen Laternenpfahl und hörst der Musik zu, bis die Tuba einmal danebenliegt. Du musst lachen. Kraft +4.' },
      ],
    },
    {
      id: 's_pfand', title: 'Der Pfandautomat streikt',
      text: 'Am Supermarkt hängt ein Zettel am Pfandautomaten: „Außer Betrieb“. Hinter dir wächst die Schlange, und dein Sack klappert.',
      options: [
        { label: 'Zum Automaten am anderen Markt laufen (Kraft −5)', run: (s) => { s.kraft -= 5; },
          result: 'Der Weg ist lang, aber der andere Automat spuckt brav Bons aus. Heute gibt es den vollen Lohn für die Flaschen.' },
        { label: 'Die Flaschen heute für halben Lohn beim Kioskmann lassen', run: (s) => { s.flags.pfandDay = s.day; },
          result: 'Der Kioskmann nimmt alles, rechnet aber nur die Hälfte. „Ich muss auch sehen, wo ich bleibe“, sagt er. Heute bringen Flaschen nur den halben Lohn.' },
      ],
    },
    {
      id: 's_lied', title: 'Pavel übt ein neues Lied', cond: (s) => s.day >= 7,
      text: 'Pavel sitzt auf seiner Kiste am Markt und zupft immer wieder dieselben vier Töne. „Das Lied will noch nicht“, murmelt er. „Hör mal zu und sag, wie es klingt.“',
      options: [
        { label: 'Zuhören und ehrlich sagen, wie es klingt', run: (s) => { s.kraft += 5; },
          result: 'Beim dritten Mal sitzt der Übergang. Pavel grinst, und du gehst mit der Melodie im Kopf nach Hause. Kraft +5.' },
        { label: 'Leise mitsummen', run: (s) => { s.kraft += 5; },
          result: 'Erst summst du schief, dann richtig. Pavel nickt im Takt. Es fühlt sich an wie Dazugehören. Kraft +5.' },
      ],
    },
    {
      id: 's_schuh', title: 'Knick bringt einen Schuh', cond: (s) => s.flags.hund,
      text: 'Knick kommt aus den Büschen am Fluss, stolz wie ein König. Im Maul trägt er einen einzelnen braunen Schuh. Ein guter Schuh, kaum abgelaufen. Irgendwer vermisst ihn bestimmt.',
      options: [
        { label: 'Den Besitzer suchen', run: (s) => { s.coins += 5; },
          result: 'Eine Frau am Kiosk erkennt den Schuh sofort: ihr Sohn hat ihn beim Angeln verloren. Sie schenkt dir 5 Münzen. Du fühlst dich den ganzen Tag ein bisschen größer, und Knick auch.' },
        { label: 'Den Schuh behalten', run: () => {},
          result: 'Ein einzelner Schuh nützt dir wenig. Du stellst ihn unter die Brücke. Knick sieht dich lange an, als wüsste er, dass das nicht ganz richtig war.' },
      ],
    },
    {
      id: 's_regenbogen', title: 'Regenbogen über dem Fluss',
      text: 'Nach einem kurzen Schauer reißt der Himmel auf. Über dem Fluss steht ein Regenbogen, ganz deutlich, mit beiden Enden im Wasser. Ein paar Leute bleiben stehen.',
      options: [
        { label: 'Stehen bleiben und schauen', run: (s) => { s.kraft += 3; },
          result: 'Du siehst zu, bis die Farben blasser werden. Es kostet nichts und tut trotzdem gut. Kraft +3.' },
        { label: 'Schnell weiter, die Pfandflaschen warten', run: (s) => { s.coins += 2; },
          result: 'Im Gras hinter der Brücke liegen zwei Flaschen, die der Regen freigespült hat. +2 Münzen.' },
      ],
    },
    {
      id: 's_enten', title: 'Enten am Ufer',
      text: 'Zwei Kinder stehen am Wasser und füttern Enten, mit Brötchen, die eigentlich für sie gedacht waren. Eine Ente hat keinen Anteil bekommen und sieht dich an.',
      options: [
        { label: 'Dein Brötchen mit den Kindern teilen (Satt −5)', run: (s) => { s.satt = Math.max(5, s.satt - 5); s.kraft += 6; },
          result: 'Die Kinder lachen und zeigen dir, wie man die Brocken wirft. Ihr nennt die Ente „Herr Müller“. Kraft +6.' },
        { label: 'Das Brötchen selbst essen', run: (s) => { s.satt += 5; },
          result: 'Du isst es langsam auf. Die Ente sieht zu, wie du kaust. Satt +5.' },
      ],
    },
    {
      id: 's_zeitung', title: 'Eine liegengelassene Zeitung',
      text: 'Auf einer Bank liegt eine Zeitung von heute, kaum benutzt. Auf der letzten Seite steht eine kleine Anzeige: „Kleine Hilfsdienste gesucht, bar auf die Hand.“',
      options: [
        { label: 'Hingehen und fragen', run: (s) => { s.coins += 4; s.kraft -= 2; },
          result: 'Du trägst zwei Kisten in einen Keller. Der Mann drückt dir 4 Münzen in die Hand. Kraft −2, aber der Tag fängt gut an.' },
        { label: 'Die Zeitung als Unterlage für die Nacht mitnehmen', run: (s) => { s.kraft += 2; },
          result: 'Zwischen Karton und Boden hält das Papier erstaunlich warm. Kraft +2.' },
      ],
    },
  ];
  // Ein kleines Erlebnis an einem Morgen: nur Kapitel 1, ab Tag 2, mit 40 % Wahrscheinlichkeit (fest aus dem Tag), nur eines je Tag.
  // s.eventDay = Tag, an dem schon ein Erlebnis beantwortet wurde (setzt D.pick).
  D.smallEvent = function (s) {
    if ((s.chapter || 1) !== 1 || s.day < 2 || s.eventDay === s.day) return null;
    if (D.rnd('klein', s.day) >= 0.4) return null;
    const list = D.SMALL_EVENTS.filter((ev) => !s.seen[ev.id] && (!ev.cond || ev.cond(s)));
    if (!list.length) return null;
    return list[Math.floor(D.rnd('klein2', s.day) * list.length)];
  };
  // Eine Antwort auswählen und merken (für Anzeige und Simulation gleich).
  D.pick = function (s, ev, o) {
    o.run(s);
    s.seen[ev.id] = true;
    s.eventDay = s.day;
  };
  // Was am Morgen als Erstes kommt: Geschichte, dann Firmen-Erlebnis, dann kleines Erlebnis.
  D.morningEvent = (s) => D.dueEvent(s) || D.firmEvent(s) || D.smallEvent(s);

  // ---------- A3. Fundstücke am Fluss (Sammelalbum, Kapitel 1) ----------
  // Bilder img/iso/fund_<id>.webp; fehlt eins, zeigt das Spiel einen farbigen Kreis mit dem Anfangsbuchstaben (letter, color).
  D.FINDS = [
    { id: 'murmel', name: 'Glasmurmel', letter: 'G', color: '#6aa9d6', text: 'Blau mit einem weißen Wirbel, wie ein kleiner Planet.' },
    { id: 'schluessel', name: 'Alter Messingschlüssel', letter: 'S', color: '#c9a23a', text: 'Wozu er wohl einmal gepasst hat?' },
    { id: 'muenze', name: 'Alte Münze', letter: 'M', color: '#b9b3a0', text: 'So eine gibt es schon lange nicht mehr.' },
    { id: 'muschel', name: 'Flussmuschel', letter: 'F', color: '#e7b9a4', text: 'Hält man sie ans Ohr, rauscht der Fluss.' },
    { id: 'soldat', name: 'Zinnsoldat', letter: 'Z', color: '#6f8f4f', text: 'Klein, grün und ziemlich tapfer.' },
    { id: 'postkarte', name: 'Alte Postkarte', letter: 'P', color: '#d98d7a', text: 'Eine Stadt am Meer. Die Schrift ist verblasst.' },
  ];
  D.ALBUM_BONUS = 25; // Plan: 40; gesenkt wegen Simulation (Kapitel 1 sonst zu schnell)
  D.findCount = (s) => D.FINDS.filter((f) => s.finds && s.finds[f.id]).length;
  // Nach einer geschafften Schicht in Kapitel 1: Chance auf das nächste fehlende Fundstück (25 %, bei Flaschen sammeln 50 %), fest aus Tag und Arbeit.
  D.findAfterShift = function (s, job) {
    if ((s.chapter || 1) !== 1) return {};
    if (D.rnd('fund', s.day, job.id) >= (job.id === 'flaschen' ? 0.5 : 0.25)) return {};
    s.finds = s.finds || {};
    const f = D.FINDS.find((x) => !s.finds[x.id]);
    if (!f) return {};
    s.finds[f.id] = true;
    const count = D.findCount(s);
    let album = false;
    if (count === D.FINDS.length && !s.flags.album) { s.flags.album = true; s.coins += D.ALBUM_BONUS; album = true; }
    return { find: f, count: count, album: album };
  };

  // ---------- B. Geld anlegen ----------
  D.bank = function (s) {
    const b = s.bank = s.bank || {};
    if (typeof b.spar !== 'number') b.spar = 0;
    if (typeof b.zinsen !== 'number') b.zinsen = 0;
    b.anteile = b.anteile || {}; b.kurse = b.kurse || {}; b.hist = b.hist || {};
    if (typeof b.news !== 'string') b.news = '';
    return b;
  };
  D.canBank = (s) => (s.chapter || 1) >= 2;     // Sparbuch ab Kapitel 2
  D.canShares = (s) => (s.chapter || 1) >= 3;   // Anteile ab Kapitel 3
  D.SPAR_KEEP = 20;                             // „alles einzahlen“ lässt so viele Münzen in der Tasche
  D.deposit = function (s, amount) {
    const b = D.bank(s);
    const a = Math.max(0, Math.min(Math.floor(amount), s.coins));
    s.coins -= a; b.spar += a;
    return a;
  };
  D.depositAll = (s) => D.deposit(s, s.coins - D.SPAR_KEEP);
  D.withdraw = function (s, amount) {
    const b = D.bank(s);
    const a = Math.max(0, Math.min(Math.floor(amount), b.spar));
    s.coins += a; b.spar -= a;
    return a;
  };
  // Zins jede Nacht: 5 % (Spieler 08.12.2026; abgerundet, ab 20 Münzen mindestens 1). Das Sparbuch geht beim Zusammenbruch nicht verloren.
  // Obergrenze (Spieler 08.12.2026): Zinsen nur auf die ersten 1000 Münzen, höchstens 50 je Nacht.
  D.ZINS = 0.05;
  D.ZINS_MAX = 1000;
  D.interest = function (s) {
    if (!D.canBank(s)) return 0;
    const b = D.bank(s);
    let i = Math.floor(Math.min(b.spar, D.ZINS_MAX) * D.ZINS);
    if (b.spar >= 20) i = Math.max(1, i);
    b.spar += i;
    b.zinsen = i;
    return i;
  };
  // Anteile an drei Läden. lo/hi: Spanne der Kursänderung je Nacht in Prozent.
  D.SHARES = [
    { id: 'baeckerei', name: 'Bäckerei Adler', start: 50, lo: -1, hi: 2, text: 'Ruhig: der Kurs ändert sich nachts nur wenig.' },
    { id: 'cafe', name: 'Café am Markt', start: 80, lo: -4, hi: 5, text: 'Mittel: mal ein bisschen mehr, mal weniger.' },
    { id: 'werkstatt', name: 'Fahrradwerkstatt', start: 40, lo: -9, hi: 10, text: 'Wild: kann stark steigen und stark fallen.' },
  ];
  D.SHARE_FEE = 0.02;
  D.SHARE_FLOOR = 0.3;   // Kurs nie unter 30 % vom Startpreis
  D.NEWS = [
    { id: 'cafe', pct: 15, text: 'Das Café hat einen neuen Koch: Kurs +15 %' },
    { id: 'werkstatt', pct: -30, text: 'In der Werkstatt hat es gebrannt: Kurs −30 %' },
    { id: 'baeckerei', pct: 10, text: 'Frau Adler hat einen zweiten Laden eröffnet: Kurs +10 %' },
    { id: 'cafe', pct: -10, text: 'Im Café ist der große Ofen kaputt: Kurs −10 %' },
    { id: 'werkstatt', pct: 20, text: 'Die Werkstatt hat einen Auftrag der Stadt bekommen: Kurs +20 %' },
    { id: 'baeckerei', pct: -6, text: 'Mehl wird teurer: Kurs −6 %' },
  ];
  D.share = (id) => byId(D.SHARES, id);
  // Kurs, mit dem gehandelt wird (ganze Münzen, mindestens 1).
  D.kurs = (s, id) => { const k = D.bank(s).kurse[id]; return Math.max(1, Math.round(typeof k === 'number' ? k : D.share(id).start)); };
  // Verlauf der letzten Tage (für die Strichlinie) und Veränderung seit gestern in Prozent.
  D.kursHist = (s, id) => { const h = D.bank(s).hist[id]; return h && h.length ? h : [D.share(id).start]; };
  D.kursChange = (s, id) => { const h = D.kursHist(s, id); return h.length < 2 ? 0 : (h[h.length - 1] / h[h.length - 2] - 1) * 100; };
  // Jede Nacht neue Kurse (ab Kapitel 3). Gibt eine Nachricht zurück oder null.
  D.stockTick = function (s) {
    if (!D.canShares(s)) return null;
    const b = D.bank(s);
    let news = null;
    if (D.rnd('news', s.day) < 1 / 14) news = D.NEWS[Math.floor(D.rnd('news2', s.day) * D.NEWS.length)];
    D.SHARES.forEach((sh) => {
      const prev = typeof b.kurse[sh.id] === 'number' ? b.kurse[sh.id] : sh.start;
      if (!b.hist[sh.id] || !b.hist[sh.id].length) b.hist[sh.id] = [prev];
      let pct = sh.lo + (sh.hi - sh.lo) * D.rnd('kurs', s.day, sh.id);
      if (news && news.id === sh.id) pct += news.pct;
      const k = Math.round(Math.max(sh.start * D.SHARE_FLOOR, prev * (1 + pct / 100)) * 100) / 100;
      b.kurse[sh.id] = k;
      b.hist[sh.id].push(k);
      if (b.hist[sh.id].length > 10) b.hist[sh.id].shift();
    });
    if (news) { b.news = news.text; b.newsDay = s.day; }
    return news ? news.text : null;
  };
  D.sharesOwned = (s, id) => D.bank(s).anteile[id] || 0;
  // Kaufen: n ganze Anteile zum Kurs. Gibt die Kosten zurück oder null.
  D.buyShare = function (s, id, n) {
    n = n || 1;
    if (!D.canShares(s) || !D.share(id)) return null;
    const cost = D.kurs(s, id) * n;
    if (s.coins < cost) return null;
    s.coins -= cost;
    const b = D.bank(s);
    b.anteile[id] = (b.anteile[id] || 0) + n;
    return cost;
  };
  // Verkaufen: Gebühr 2 % (abgerundet, mindestens 1). Gibt { gross, fee } zurück oder null.
  D.sellShare = function (s, id, n) {
    n = n || 1;
    if (!D.canShares(s) || D.sharesOwned(s, id) < n) return null;
    const gross = D.kurs(s, id) * n;
    const fee = Math.max(1, Math.floor(gross * D.SHARE_FEE));
    s.coins += gross - fee;
    D.bank(s).anteile[id] -= n;
    return { gross: gross, fee: fee };
  };
  D.sharesValue = (s) => D.SHARES.reduce((sum, sh) => sum + D.sharesOwned(s, sh.id) * D.kurs(s, sh.id), 0);

  // ---------- C. Eigene Firma ----------
  // jobs: Arbeiten, zu denen die Art passt (+20 % Einnahme, wenn man diese Arbeit am meisten gemacht hat).
  D.FIRMEN = [
    { id: 'imbiss', name: 'Imbisswagen', text: 'Ein gelber Wagen mit Klappe, Suppentopf und Markise. Passt zur Arbeit in der Küche.', jobs: ['kueche', 'koch', 'kuechenleitung', 'lokal'] },
    { id: 'maler', name: 'Malerbetrieb', text: 'Eine kleine Werkstatt mit Leiter und Farbeimern. Passt zum Handwerk.', jobs: ['maler', 'handwerk', 'meister', 'betrieb'] },
    { id: 'musik', name: 'Musikcafé', text: 'Ein kleines Café mit Bühne, warmen Lampen und einem Klavier. Passt zur Musik.', jobs: ['musik', 'cafe', 'konzert', 'band', 'tournee'], flag: 'musik', flagText: 'Dafür musst du Gitarre spielen können' },
  ];
  D.FIRMA_FOUND = 700;
  // Stufe 1 = Gründung. cost: was Stufe n kostet; inc: Einnahme je Morgen.
  D.FIRMA_LEVELS = [{ cost: 700, inc: 20 }, { cost: 600, inc: 50 }, { cost: 1400, inc: 90 }, { cost: 2800, inc: 140 }] // Plan: 25/55/95/150; gesenkt wegen Simulation;
  D.FIRMA_BONUS = 0.2;
  D.canFirma = (s) => (s.chapter || 1) >= 3;
  D.firmaArt = (s) => (s.firma ? byId(D.FIRMEN, s.firma.id) : null);
  // Passt die Art zu der Arbeit, die man am meisten gemacht hat? („Du kennst dich aus: +20 %“)
  D.firmaKnows = function (s) {
    const art = D.firmaArt(s);
    if (!art) return false;
    let best = null, most = 0;
    Object.keys(s.shifts || {}).forEach((id) => { if (s.shifts[id] > most) { most = s.shifts[id]; best = id; } });
    return !!best && art.jobs.indexOf(best) >= 0;
  };
  D.firmaIncome = function (s) {
    if (!s.firma) return 0;
    const lv = Math.max(1, Math.min(D.FIRMA_LEVELS.length, s.firma.level | 0));
    return Math.round(D.FIRMA_LEVELS[lv - 1].inc * (D.firmaKnows(s) ? 1 + D.FIRMA_BONUS : 1));
  };
  // Gründen: einmal wählen, später nicht wechseln. Gibt true zurück, wenn es geklappt hat.
  D.foundFirma = function (s, id) {
    const art = byId(D.FIRMEN, id);
    if (!art || s.firma || !D.canFirma(s) || s.coins < D.FIRMA_FOUND) return false;
    if (art.flag && !s.flags[art.flag]) return false;
    s.coins -= D.FIRMA_FOUND;
    s.firma = { id: id, level: 1, since: s.day, ev: 0, once: 0 };
    return true;
  };
  D.firmaNext = (s) => (s.firma && s.firma.level < D.FIRMA_LEVELS.length ? D.FIRMA_LEVELS[s.firma.level] : null);
  D.upgradeFirma = function (s) {
    const next = D.firmaNext(s);
    if (!next || s.coins < next.cost) return false;
    s.coins -= next.cost;
    s.firma.level++;
    return true;
  };
  // Einnahme am Morgen (in D.night): Stufeneinnahme plus einmalige Wirkung eines Firmen-Erlebnisses (s.firma.once, kann auch negativ sein).
  D.firmaMorning = function (s) {
    if (!s.firma) return 0;
    const total = Math.max(0, D.firmaIncome(s) + (s.firma.once || 0));
    s.firma.once = 0;
    return total;
  };
  // Etwa alle 10 Tage ein Erlebnis mit Entscheidung (fest aus dem Tag): erst Großauftrag, dann Lieferant, abwechselnd.
  D.firmEvent = function (s) {
    const f = s.firma;
    if (!f || s.eventDay === s.day || Math.floor((s.day - f.since) / 10) <= (f.ev || 0)) return null;
    const art = D.firmaArt(s);
    const inc = D.firmaIncome(s);
    const done = () => { f.ev = (f.ev || 0) + 1; };
    if ((f.ev || 0) % 2 === 0) {
      const what = f.id === 'imbiss' ? 'Die Stadt feiert ein Fest und fragt, ob dein Imbisswagen den ganzen Tag Essen verkauft.'
        : f.id === 'maler' ? 'Ein Hotel will alle Flure auf einmal streichen lassen, und zwar schnell.'
        : 'Eine Hochzeitsgesellschaft sucht Musik für einen ganzen Abend.';
      return {
        id: 'firma_' + (f.ev || 0) + '_gross', title: 'Ein Großauftrag',
        text: what + ' Das wäre das Dreifache von einem normalen Tag, aber auch viel Arbeit für dich allein.',
        options: [
          { label: 'Annehmen (Kraft −15)', run: (st) => { st.kraft -= 15; f.once = (f.once || 0) + 2 * inc; done(); },
            result: 'Es wird ein langer Tag. Am Abend bist du müde und stolz. Morgen früh kommt das Dreifache der normalen Einnahme.' },
          { label: 'Höflich ablehnen', run: () => { done(); },
            result: '„Ein andermal gern“, sagst du. Du schläfst gut, und dein ' + art.name + ' bleibt so, wie du ihn magst.' },
        ],
      };
    }
    return {
      id: 'firma_' + (f.ev || 0) + '_lieferant', title: 'Der Lieferant ist zu spät',
      text: 'Der Lieferant ruft an: Er steckt im Stau, und ohne seine Ware kann dein ' + art.name + ' morgen nicht richtig öffnen.',
      options: [
        { label: 'Selbst losfahren und abholen (Kraft −8)', run: (st) => { st.kraft -= 8; done(); },
          result: 'Du fährst quer durch die Stadt, packst Kisten ein und bist rechtzeitig zurück. Der Laden läuft, als wäre nichts gewesen.' },
        { label: 'Warten (morgen fällt die Einnahme aus)', run: () => { f.once = (f.once || 0) - inc; done(); },
          result: 'Du wartest. Die Ware kommt erst am Abend. Morgen früh bleibt die Kasse leer, danach läuft alles wieder.' },
      ],
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.LFData = D;
})(typeof self !== 'undefined' ? self : this);
