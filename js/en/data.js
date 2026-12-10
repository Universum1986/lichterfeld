// ERZEUGT von tools/sprache.js aus js/data.js – nicht von Hand ändern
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
    { name: 'Sand-colored dog', story: 'skinny, sand-colored dog', h: 360, isoH: 180, isoStandH: 250 },
    { name: 'Small black dog', story: 'small white-chested black dog', h: 280, isoH: 125, isoStandH: 170 },
    { name: 'Big silver-gray dog', story: 'big, shaggy gray dog', h: 400, isoH: 250, isoStandH: 380 },
  ];
  const dogIdx = (s) => Math.max(0, Math.min(D.DOGS.length - 1, s.dog | 0));

  // ---------- Arbeit (ch = Kapitel; angezeigt werden Jobs des laufenden und des vorigen Kapitels) ----------
  // Reihenfolge nicht ändern: der Platz in der Liste steckt im Startwert des Rätsels.
  D.JOBS = [
    { id: 'flaschen', ch: 1, name: 'Collect bottles', text: 'Look for deposit bottles by the river.', size: 5, pay: 12 },
    { id: 'zeitung', ch: 1, name: 'Deliver newspapers', text: 'Early start, lots of stairs.', size: 5, pay: 18, need: 'schuhe', needText: 'Needs sturdy shoes' },
    { id: 'musik', ch: 1, name: 'Street music', text: 'With Pavel’s guitar at the market square.', size: 5, pay: 21, flag: 'musik' },
    { id: 'teller', ch: 1, name: 'Dishwasher', text: 'In the kitchen of the Crown Inn.', size: 6, pay: 27, need: 'kleidung', needText: 'Needs clean clothes' },
    { id: 'baeckerei', ch: 1, name: 'Bakery helper', text: 'At Mrs. Adler’s. Bread afterward.', size: 6, pay: 30, flag: 'baeckerei', perkSatt: 20 },
    { id: 'lager', ch: 1, name: 'Warehouse helper', text: 'Shift plan comes by phone.', size: 7, pay: 40, need: 'handy', needText: 'Needs a phone' },

    { id: 'kueche', ch: 2, name: 'Kitchen helper', text: 'Chopping vegetables at the Crown, now with a contract.', size: 7, pay: 50 },
    { id: 'maler', ch: 2, name: 'Painter’s helper', text: 'Painting stairwells in the old town.', size: 7, pay: 54 },
    { id: 'kellner', ch: 2, name: 'Waiting tables', text: 'Carrying trays at the Market Café.', size: 7, pay: 58, need: 'kleidung', needText: 'Needs clean clothes' },
    { id: 'cafe', ch: 2, name: 'Music at the café', text: 'Evenings with Pavel on the little stage.', size: 7, pay: 60, flag: 'cafe' },

    { id: 'koch', ch: 3, name: 'Restaurant cook', text: 'Your own station at the stove.', size: 8, pay: 100 },
    { id: 'handwerk', ch: 3, name: 'Carpentry', text: 'Laying floors, fitting doors.', size: 8, pay: 105 },
    { id: 'buero', ch: 3, name: 'Office', text: 'A desk with your name on it.', size: 8, pay: 122, need: 'fein', needText: 'Needs nice clothes' },
    { id: 'konzert', ch: 3, name: 'Concerts', text: 'Small halls, full rows.', size: 8, pay: 114, flag: 'musik' },

    { id: 'kuechenleitung', ch: 4, name: 'Head chef', text: 'A whole kitchen follows your lead.', size: 9, pay: 190 },
    { id: 'meister', ch: 4, name: 'Master workshop', text: 'Apprentices look over your shoulder.', size: 9, pay: 198 },
    { id: 'abteilung', ch: 4, name: 'Department head', text: 'Twelve people, one shared goal.', size: 9, pay: 226, need: 'fein', needText: 'Needs nice clothes' },
    { id: 'band', ch: 4, name: 'Band', text: 'Your own band at the town festivals.', size: 9, pay: 212, flag: 'musik' },

    { id: 'lokal', ch: 5, name: 'Your own restaurant', text: 'Your name is over the door.', size: 9, pay: 320 },
    { id: 'betrieb', ch: 5, name: 'Your own workshop', text: 'A workshop with eight people.', size: 9, pay: 332 },
    { id: 'firma', ch: 5, name: 'Your own company', text: 'An office looking out over the river.', size: 9, pay: 370, need: 'fein', needText: 'Needs nice clothes' },
    { id: 'tournee', ch: 5, name: 'Your own tour', text: 'Town to town, with Pavel’s songs.', size: 9, pay: 350, flag: 'musik' },
  ];

  D.FOOD = [
    { id: 'broetchen', name: 'Bread roll', price: 4, satt: 20, kraft: 0 },
    { id: 'suppe', name: 'Hot soup', price: 8, satt: 45, kraft: 2 },
    { id: 'essen', name: 'Warm meal', price: 15, satt: 80, kraft: 8 },
  ];
  // Ab Kapitel 2 anderes Essen (Spieler 08.12.2026: „Level 2 soll auch anderes Essen haben.“): mehr Kraft, weil die Arbeit mehr kostet.
  // Bilder img/iso/ding_<id>.webp (Bogen 3 vom 08.12.2026, Job 191faebe).
  D.FOOD_LATER = [
    { id: 'stulle', name: 'Coffee and a sandwich', price: 6, satt: 25, kraft: 3 },
    { id: 'eintopf', name: 'Stew from the stove', price: 12, satt: 55, kraft: 6 },
    { id: 'pasta', name: 'Pasta with salad', price: 20, satt: 85, kraft: 12 },
  ];
  D.foods = (s) => ((s.chapter || 1) >= 2 ? D.FOOD_LATER : D.FOOD);

  // Energie (Spieler 09.12.2026: „Es muss auch eine Möglichkeit geben nur Energie zu kaufen“): nur Kraft, kein Satt.
  // Etwa eine Münze je Kraft: teurer als eine Nacht Schlaf (gratis), je Kraft aber noch besser als Essen (dort kommt Kraft nebenbei).
  // Zuerst war es etwa eine halbe Münze je Kraft; Spieler am 09.12.2026: „Energie soll das doppelte kosten wie jetzt“, darum verdoppelt.
  // Gegen den Lohnabzug bei Erschöpfung (unter 30 Kraft nur 75 % Lohn) lohnt der Kauf jetzt erst ab Kapitel 3 (Abzug dort 25 bis 92 Münzen gegen 16 bis 30 für die Energie); in Kapitel 1 und 2 (Abzug 3 bis 15) lohnt er dafür nicht mehr. Sonst vor allem eine Versicherung gegen den Zusammenbruch.
  // Bild: Thermoskanne (img/iso/ding_thermos.webp) mit Blitz-Marke. Ab Kapitel 2 größere Mengen, weil die Arbeit mehr Kraft kostet.
  D.ENERGY = [
    { id: 'kaffee', name: 'Coffee from the pot', price: 10, kraft: 10 },
    { id: 'kaffee_stark', name: 'Strong coffee', price: 18, kraft: 20 },
  ];
  D.ENERGY_LATER = [
    { id: 'espresso', name: 'Stovetop coffee', price: 16, kraft: 15 },
    { id: 'drink', name: 'Energy drink', price: 30, kraft: 30 },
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
    { id: 'schuhe', name: 'Sturdy shoes', price: 25, text: 'Now you can deliver newspapers. That pays more than bottles.' },
    { id: 'schlafsack', name: 'Sleeping bag', price: 30, text: 'You sleep warmer. Your Energy no longer drops at night, it rises a little.' },
    { id: 'kleidung', name: 'Clean clothes', price: 40, text: 'Laundry, a shower, fresh clothes. Unlocks kitchen work.' },
    { id: 'handy', name: 'Used phone', price: 60, text: 'People can reach you. Unlocks warehouse work.' },
    { id: 'zelt', name: 'Tent', price: 90, text: 'A roof of your own. Your Energy rises clearly every night.' },
    { id: 'zimmer', name: 'Deposit for a room', price: 250, text: 'A room with a door and a key. That completes Chapter 1.', goal: true },
  ];

  // ---------- Kapitel 2 bis 5 ----------
  // furnish: feste Reihenfolge (das nächste erst nach dem vorigen). fx = Wirkung, gilt ab Kauf für immer:
  //   kraft: Kraft je Nacht · hunger: Satt-Verlust je Nacht · xp: Erfahrung zählt doppelt · pay: Lohn-Aufschlag · morning: Münzen jeden Morgen
  //   weg: Kraft, die eine Schicht weniger kostet (Fahrzeuge; es zählt nur das beste)
  // need: Id eines Dings, das vorher da sein muss (extra) · carry: bleibt in späteren Kapiteln kaufbar, wenn es fehlt
  D.CHAPTERS = {
    1: { title: 'Off the Street', goal: 'zimmer' },
    2: {
      title: 'The Shabby Attic', place: 'in your little attic room', rent: 8, rentName: 'Rent', kraft: 13, kraftJob: 9,
      rentLine: 'Rent of {r} coins is due every night.', rentMiss: 'There wasn’t enough money for the rent. Mrs. Szabo took what there was.',
      furnish: [
        { id: 'k2_bett', name: 'Wooden bed', price: 70, fx: { kraft: 3 }, text: 'An old wooden bed from the curb, freshly sanded. No more sleeping on the floor: Energy +3 every night.' },
        { id: 'k2_tisch', name: 'Table and hot plate', price: 90, fx: { hunger: -5 }, text: 'A table, a chair and a hot plate. You cook for yourself, and it lasts longer: Fed drops 5 less at night.' },
        { id: 'k2_lampe', name: 'Floor lamp', price: 110, fx: { xp: true }, text: 'One more light. In the evenings you read library books on your trade: every shift counts double for experience.' },
        { id: 'k2_vorhang', name: 'Curtains and a plant', price: 130, fx: { kraft: 2 }, text: 'Curtains against the harsh morning light and a plant on the windowsill: Energy +2 every night.' },
        { id: 'k2_kette', name: 'String lights', price: 150, fx: { morning: 3 }, text: 'String lights along the sloped ceiling, one more light. Flop sleeps under them and wakes up lively: 3 more coins every morning.' },
      ],
      extra: [
        { id: 'fahrrad', name: 'Used bike', price: 50, fx: { weg: 4 }, text: 'An old bike with a new light and a bell that still rings. The way to work almost rides itself: each shift costs 4 less Energy.' },
      ],
      goal: { id: 'wohnung', name: 'Deposit for the apartment', price: 850, text: 'A real apartment with two rooms and heating that actually gets warm. That completes Chapter 2.' },
    },
    3: {
      title: 'The Apartment', place: 'in your apartment', rent: 20, rentName: 'Rent', kraft: 18,
      rentLine: 'Rent of {r} coins is due every night.', rentMiss: 'There wasn’t enough money for the rent.',
      furnish: [
        { id: 'k3_sofa', name: 'Sofa', price: 240, fx: { kraft: 3 }, text: 'A soft sofa with a wool blanket. In the evenings you can really unwind: Energy +3 every night.' },
        { id: 'k3_regal', name: 'Bookshelf', price: 300, fx: { pay: 0.05 }, text: 'A shelf full of books, with one more light beside it. You learn in the evenings: pay +5%.' },
        { id: 'k3_esstisch', name: 'Dining table with lamp', price: 360, fx: { hunger: -5 }, text: 'A table for guests, with a warm lamp above it. Eating together means eating better: Fed drops 5 less at night.' },
        { id: 'k3_pflanzen', name: 'Plants and pictures', price: 420, fx: { pay: 0.05 }, text: 'Big plants and pictures on the walls. The apartment feels like you, and you enjoy going to work: pay +5%.' },
      ],
      extra: [
        { id: 'fein', name: 'Nice clothes', price: 280, carry: true, text: 'Well-cut clothes that really fit you. They unlock office work, and you walk through town differently.' },
      ],
      goal: { id: 'haus', name: 'Down payment on a house', price: 1800, text: 'A small house with a garden on the edge of town. You pay off the rest in installments. That completes Chapter 3.' },
    },
    4: {
      title: 'The House', place: 'in your house', rent: 45, rentName: 'House payments', kraft: 24,
      rentLine: 'House payments of {r} coins are due every night.', rentMiss: 'There wasn’t enough money for the house payments.',
      furnish: [
        { id: 'k4_kamin', name: 'Fireplace', price: 700, fx: { kraft: 3 }, text: 'A fire in the fireplace, one more light. The evenings are warm: Energy +3 every night.' },
        { id: 'k4_sessel', name: 'Wingback chair and rug', price: 850, fx: { pay: 0.05 }, text: 'A deep armchair by the fire and a thick rug. Here you calmly plan the next day: pay +5%.' },
        { id: 'k4_buecher', name: 'Wall of books', price: 1000, fx: { pay: 0.05 }, text: 'A whole wall of books, with a reading lamp in front. You keep learning, and it shows: pay +5%.' },
        { id: 'k4_laternen', name: 'Garden lanterns', price: 1150, fx: { hunger: -5 }, text: 'Lanterns among the trees outside the window. You often eat in the garden now, with vegetables from your own beds: Fed drops 5 less at night.' },
      ],
      extra: [
        { id: 'tasche', name: 'Leather bag', price: 220, need: 'fein', carry: true, fx: { pay: 0.05 }, text: 'A dark leather shoulder bag, sturdy enough for a notebook and light enough for every day. Arrive like that and people take you seriously: pay +5%.' },
        { id: 'auto_alt', name: 'Old car', price: 600, fx: { weg: 8 }, text: 'An old car with rust spots and an engine that starts every time. No more rain, no more long walks: each shift costs 8 less Energy. It replaces the bike.' },
      ],
      goal: { id: 'villa', name: 'Buy the villa', price: 5000, text: 'The villa on the hill above the river, with a terrace and tall windows. That completes Chapter 4.' },
    },
    5: {
      title: 'The Villa', place: 'in the villa', rent: 80, rentName: 'Upkeep', kraft: 24,
      rentLine: 'Upkeep for the villa, {r} coins, is due every night.', rentMiss: 'There wasn’t enough money for the villa’s upkeep.',
      furnish: [
        { id: 'k5_leuchter', name: 'Chandelier', price: 1500, fx: { pay: 0.05 }, text: 'A hundred little lights in the hall. Welcome guests here and business goes well: pay +5%.' },
        { id: 'k5_fluegel', name: 'Grand piano', price: 1800, fx: { kraft: 3 }, text: 'A black grand piano by the window. In the evenings you play a few of Pavel’s songs and sleep soundly: Energy +3 every night.' },
        { id: 'k5_terrasse', name: 'Terrace lanterns', price: 2100, fx: { hunger: -5 }, text: 'Lanterns in the windows to the terrace, high above the river. You eat breakfast outside: Fed drops 5 less at night.' },
        { id: 'k5_fest', name: 'Candlelit party', price: 2400, fx: { pay: 0.05 }, text: 'String lights like back in the attic room, candle jars on the piano, and a party for everyone who helped you. Afterward, everyone recommends you: pay +5%.' },
      ],
      extra: [
        { id: 'schirm', name: 'Umbrella', price: 400, need: 'tasche', fx: { kraft: 2 }, text: 'A black umbrella with a wooden handle. Let it rain, you still arrive dry and sleep better: Energy +2 every night.' },
        { id: 'auto_neu', name: 'Nice car', price: 2000, fx: { weg: 12 }, text: 'A quiet, shiny car that smells of leather. You get home in the evening like someone with energy to spare: each shift costs 12 less Energy. It replaces the old car.' },
      ],
      goal: { id: 'lichthaus', name: 'A House for the Street', price: 10200, text: 'The old house on the market square, once a guesthouse: twelve beds for people who sleep under the bridge today. This is how you pass the light on.' },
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
  D.HELPER = { id: 'punkte', name: 'Glasses', price: 200, ch: 1, kind: 'help', gain: 'In the puzzle, dots show by themselves where no light can go',
    text: 'Good glasses from the optician. Without them you have to cross out every square yourself. After buying, the dots are off: in the puzzle, turn them on and off with “Dots on”.' };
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
      { name: 'Leather boots', fx: { kraft: 1 }, text: 'Well-stitched dark brown boots with red laces. You walk far without getting tired.' },
      { name: 'Hiking boots', fx: { kraft: 2 }, text: 'Tall boots with thick soles and padded shafts. No distance is too far now.' },
    ],
    schlafsack: [
      { name: 'Thick sleeping bag', fx: { kraft: 2 }, text: 'Forest green, thickly quilted, with a hood and drawstring. The cold stays out.' },
      { name: 'Expedition sleeping bag', fx: { kraft: 3 }, text: 'A mummy bag with a hood and thick baffles. Not even frost can touch you.' },
    ],
    zelt: [
      { name: 'Big tent', fx: { kraft: 2 }, text: 'Olive green, with a small awning, two windows and a warm lantern. You can sit up straight.' },
      { name: 'Cabin tent', fx: { kraft: 4 }, text: 'A sand-colored tent with a porch, rug, curtains and lantern. Almost a house.' },
    ],
    handy: [
      { name: 'New phone', fx: { pay: 0.03 }, text: 'Clear screen, sturdy case, good reception at last. You never miss a call.' },
      { name: 'Modern smartphone', fx: { pay: 0.06 }, text: 'A sleek smartphone with a huge screen. Jobs find you on their own.' },
    ],
    // Kapitel 2
    k2_bett: [
      { name: 'Oak bed', fx: { kraft: 4 }, text: 'A solid oak bed with a carved headboard, thick mattress and two pillows. You sleep deeper.' },
      { name: 'Canopy bed', fx: { kraft: 5 }, text: 'A dark walnut canopy bed with curtains and a heavy quilt. You wake up like new.' },
    ],
    k2_tisch: [
      { name: 'Kitchen table and stove', fx: { hunger: -6 }, text: 'A sturdy table, two chairs and a real two-burner stove. More warm meals.' },
      { name: 'Kitchenette', fx: { hunger: -7 }, text: 'A little kitchen with copper pots, a shelf and a dining table. A proper meal that lasts forever.' },
    ],
    k2_lampe: [
      { name: 'Brass lamp', fx: { xp: 2 }, text: 'A brass floor lamp with a pleated shade. The light is warmer, you read longer.' },
      { name: 'Arc lamp', fx: { xp: 3 }, text: 'A big arc lamp with a glass globe on a heavy marble base. You learn something every evening.' },
    ],
    k2_vorhang: [
      { name: 'Wool curtains', fx: { kraft: 3 }, text: 'Thick blue floral curtains and two plants on the windowsill. It stays dark and quiet.' },
      { name: 'Velvet curtains and palm', fx: { kraft: 4 }, text: 'Heavy velvet curtains with tassels and a tall palm. Let morning come, you sleep on.' },
    ],
    k2_kette: [
      { name: 'Colorful string lights', fx: { morning: 5 }, text: 'Bulbs in gold, pink and blue, strung across the room three times. Mornings start nicely.' },
      { name: 'Curtain of lights', fx: { morning: 7 }, text: 'A curtain of hundreds of tiny golden lights. You’re happy to start the day.' },
    ],
    fahrrad: [
      { name: 'City bike', fx: { weg: 5 }, text: 'Sky blue, with a wicker basket, leather saddle and lamp. The ride flies by.' },
      { name: 'Touring bike', fx: { weg: 6 }, text: 'Cream-colored, with a rack, a wooden crate of flowers and a chrome bell. Every ride is an outing.' },
    ],
    // Kapitel 3
    k3_sofa: [
      { name: 'Three-seat sofa', fx: { kraft: 4 }, text: 'A wide sofa in warm teal with four plump cushions and a blanket. Made for lying down.' },
      { name: 'Chesterfield sofa', fx: { kraft: 5 }, text: 'A chestnut leather Chesterfield with brass studs. You sink in and feel right at home.' },
    ],
    k3_regal: [
      { name: 'Tall bookshelf', fx: { pay: 0.07 }, text: 'A tall oak shelf up to the ceiling, full of books, with a globe. You learn more every evening.' },
      { name: 'Library with ladder', fx: { pay: 0.09 }, text: 'A dark mahogany shelf with a rolling ladder, leather-bound books and a brass lamp. You know almost everything.' },
    ],
    k3_esstisch: [
      { name: 'Oak table with lamp', fx: { hunger: -6 }, text: 'An oval oak table, four padded chairs and a lamp with yellow glass. You all love eating here.' },
      { name: 'Banquet table', fx: { hunger: -7 }, text: 'A long table with six chairs, a runner, candles and a crystal lamp. Every meal is a feast.' },
    ],
    k3_pflanzen: [
      { name: 'Plant group', fx: { pay: 0.07 }, text: 'Three big plants on a wooden stand, two pictures above. The apartment breathes.' },
      { name: 'Indoor garden', fx: { pay: 0.09 }, text: 'A fiddle-leaf fig and ferns on a tiered stand, three gold-framed pictures above. A little garden indoors.' },
    ],
    // Kapitel 4
    k4_kamin: [
      { name: 'Stone fireplace', fx: { kraft: 4 }, text: 'A natural stone fireplace with an oak beam, spark screen and log basket. The fire burns more calmly.' },
      { name: 'Marble fireplace', fx: { kraft: 5 }, text: 'A white marble fireplace with a mirror above, brass tongs and a copper basket. The fire fills the whole room.' },
    ],
    k4_sessel: [
      { name: 'Velvet armchair', fx: { pay: 0.07 }, text: 'A deep green velvet armchair with a footstool on a thick rug. Here you plan in peace.' },
      { name: 'Leather chair and grand rug', fx: { pay: 0.09 }, text: 'A tufted leather armchair with brass studs, a footstool and a heavy rug in red, blue and gold. The best decisions are made here.' },
    ],
    k4_buecher: [
      { name: 'Book wall with ladder', fx: { pay: 0.07 }, text: 'A tall oak wall with a rolling ladder, globe and desk lamp. Hundreds of books.' },
      { name: 'Library', fx: { pay: 0.09 }, text: 'A whole library in dark wood with a brass ladder, leather armchair and globe. You know more than anyone.' },
    ],
    k4_laternen: [
      { name: 'Garden lanterns', fx: { hunger: -6 }, text: 'Three black wrought-iron lanterns with glass, along a stone edge. The garden glows.' },
      { name: 'Grand lanterns', fx: { hunger: -7 }, text: 'Four ornate lanterns along a garden path. At night the garden looks like a fairy tale.' },
    ],
    auto_alt: [
      { name: 'Repaired car', fx: { weg: 10 }, text: 'Fresh paint, shiny bumpers, no more rust spots. The engine purrs.' },
      { name: 'Vintage car', fx: { weg: 12 }, text: 'A lovingly restored vintage car in cream and dark green with whitewall tires. Everyone looks.' },
    ],
    // Kapitel 5
    k5_leuchter: [
      { name: 'Brass chandelier', fx: { pay: 0.07 }, text: 'Eight candle lights and little glass drops on brass arms. The hall gleams.' },
      { name: 'Crystal chandelier', fx: { pay: 0.09 }, text: 'Two tiers, twelve lights, hundreds of crystals. Anyone who sees it is happy to talk business.' },
    ],
    k5_fluegel: [
      { name: 'Concert grand', fx: { kraft: 4 }, text: 'A glossy black concert grand with an open lid and a leather bench. The sound carries into the stairwell.' },
      { name: 'White grand piano', fx: { kraft: 5 }, text: 'A white grand piano with golden legs and a velvet bench. You play, and the whole house listens.' },
    ],
    k5_terrasse: [
      { name: 'Terrace with railing', fx: { hunger: -6 }, text: 'A stone railing, three brass lanterns and two little bay trees. Breakfast tastes better.' },
      { name: 'Grand terrace', fx: { hunger: -7 }, text: 'White railing, a small iron table with two chairs, four golden lanterns. The river lies at your feet.' },
    ],
    k5_fest: [
      { name: 'Candlelit feast table', fx: { pay: 0.07 }, text: 'A long table with six candle jars, fruit and flowers, lights strung above. Everyone is invited.' },
      { name: 'Grand banquet', fx: { pay: 0.09 }, text: 'White tablecloth, ten candles, golden plates, glasses and big flowers. A party no one forgets.' },
    ],
    auto_neu: [
      { name: 'Fine sedan', fx: { weg: 14 }, text: 'Silver-gray, with chrome and alloy wheels. You pull up, and people turn to look.' },
      { name: 'Luxury limousine', fx: { weg: 16 }, text: 'Long, jet-black, with chrome and gold trim. You arrive like someone who made it.' },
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
    if (f.kraft) out.push('Energy +' + f.kraft + ' per night');
    if (f.hunger) out.push('Fed drops ' + -f.hunger + ' less');
    if (f.xp) out.push('Experience counts ' + ['double', 'triple', 'quadruple'][(f.xp === true ? 1 : f.xp) - 1]);
    if (f.pay) out.push('Pay +' + Math.round(f.pay * 100) + ' %');
    if (f.morning) out.push('+' + f.morning + ' coins in the morning');
    if (f.weg) out.push('Shifts cost ' + f.weg + ' less Energy');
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
    : s.owned.zimmer ? 'in your room' : s.owned.zelt ? 'in the tent' : s.owned.schlafsack ? 'in the sleeping bag' : 'on the cardboard');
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
    { id: 'muetze', name: 'Knit cap', price: 60, ch: 1, text: 'Thick wool with a little pom-pom. Your ears stay warm.' },
    { id: 'regen', name: 'Raincoat', price: 100, ch: 1, text: 'Waterproof, with a hood and shiny rubber boots. Let it rain.' },
    { id: 'sommer', name: 'Summer look', price: 260, ch: 3, text: 'Straw hat and an airy linen shirt. Almost like a vacation.' },
    { id: 'leder', name: 'Leather jacket', price: 380, ch: 3, text: 'Black leather with a silver zipper. Whoever wears it looks cool.' },
    { id: 'winter', name: 'Winter coat', price: 700, ch: 4, text: 'Thick and long, with a soft collar. No one freezes here.' },
    { id: 'fest', name: 'Formal suit', price: 1200, ch: 4, text: 'Navy blue with a vest and bow tie, for the big occasions.' },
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
    id: 'k' + c + '_intro', ch: c, after: 0, title: 'Chapter ' + c + ': ' + D.CHAPTERS[c].title,
    text: (s) => extra(s) + '\n\n' + D.CHAPTERS[c].rentLine.replace('{r}', D.CHAPTERS[c].rent) + ' If the money runs short, worry keeps you up at night.',
    options: [{ label: 'Let’s go', run: () => {}, result: 'Under “Home” you’ll find what to set up next. One thing at a time.' }],
  });

  D.EVENTS = [
    // ----- Kapitel 2: Die Bruchbude -----
    intro(2, () => 'The attic room is cramped and crooked. The plaster is cracked, the window pane too, and the mattress lies on the floor. But the roof doesn’t leak, and the door has a lock. The candle jar sits on the windowsill.\n\nFurnish it bit by bit and save up for the deposit on a real apartment.'),
    {
      id: 'k2_einzug', ch: 2, after: 1, title: 'Mrs. Szabo',
      text: 'On the first morning the landlady knocks. Mrs. Szabo is small, with paint on her hands and a bunch of keys that jingles like a glockenspiel. “The stove doesn’t draw well,” she says. “The repairman comes in three weeks. Or you fix it yourself, and I’ll take 20 off your rent.”',
      options: [
        { label: 'Clean the stove yourself (Energy −10)', run: (s) => { s.kraft -= 10; s.coins += 20; s.flags.ofen = true; },
          result: 'You crawl halfway into the stove and scoop out soot by the bucket. That evening the fire burns without smoke for the first time. Mrs. Szabo puts 20 coins on your table. “Those who pitch in, stay,” she says.' },
        { label: 'Wait for the repairman', run: () => {},
          result: 'For three weeks you sleep in two sweaters. Mrs. Szabo brings you a second blanket and says nothing about it.' },
      ],
    },
    {
      id: 'k2_bohrer', ch: 2, after: 4, title: 'The neighbor',
      text: 'Someone next door has been drilling since six in the morning. Then a knock. A young man stands at the door, dust in his hair, a shelf in his arms. “Sorry. I’m just moving in and only have two hands. Could you hold this?”',
      options: [
        { label: 'Lend a hand (Energy −8)', run: (s) => { s.kraft -= 8; s.satt += 40; s.flags.nachbar = true; },
          result: 'You two work until noon. That evening there’s a pot of goulash outside your door, with a note: “Thanks. Knock if you need anything.”\n\nFed +40.' },
        { label: 'Politely ask for quiet', run: (s) => { s.kraft += 5; },
          result: 'He blushes and apologizes. From eight o’clock on it’s quiet, and you sleep another hour.' },
      ],
    },
    {
      id: 'k2_treppe', ch: 2, after: 8, cond: (s) => s.flags.hund, title: 'Flop and the stairs',
      text: 'The stairs to the attic are steep and creaky. Every evening Flop sits down in the hallway and looks up at you. He doesn’t dare.',
      options: [
        { label: 'Carry him up every evening', run: (s) => { s.kraft -= 5; s.flags.tragen = true; },
          result: 'He’s heavier than he looks. After a week he’s waiting on the bottom step with his ears up, and after two weeks he climbs half the way himself.' },
        { label: 'Teach him step by step (6 coins for sausage)', need: (s) => s.coins >= 6, needText: 'not enough coins', run: (s) => { s.coins -= 6; },
          result: 'One step, one piece of sausage. On the fourth evening he stands at the top, trembling a little and wagging anyway.' },
      ],
    },
    {
      id: 'k2_cafe', ch: 2, after: 12, title: 'Pavel at the café',
      text: (s) => (s.flags.musik
        ? 'Pavel now plays evenings at the Market Café. He waves you up onto the little stage. “The owner still needs someone for the evenings. Will you play?”'
        : 'Pavel now plays evenings at the Market Café. During the break he sits down with you. “It’s never too late for the first song. The old guitar is still at my place. Only the strings cost 15.”'),
      options: [
        { label: 'Play along', show: (s) => s.flags.musik, run: (s) => { s.coins += 20; s.flags.cafe = true; },
          result: 'You play until the owner puts the chairs up. He presses 20 coins into your hand and asks if you’ll come more often.\n\nNew work: Music at the café.' },
        { label: 'Take the guitar and learn (15 coins)', show: (s) => !s.flags.musik, need: (s) => s.coins >= 15, needText: 'not enough coins',
          run: (s) => { s.coins -= 15; s.flags.musik = true; s.flags.cafe = true; },
          result: 'Pavel shows you three chords. “The rest comes on its own.” After a few evenings you’ve got the first song down, and the owner lets you play along.\n\nNew work: Music at the café.' },
        { label: 'Just listen', run: () => {},
          result: 'You drink a tea and listen until the café closes. You’re still humming on the way home.' },
      ],
    },
    {
      id: 'k2_adler', ch: 2, after: 17, title: 'Mrs. Adler drops by',
      text: 'Mrs. Adler stands in the stairwell, a little out of breath, a bag under her arm. “I wanted to see how you live.” She looks around: the slanted ceiling, the small window, the candle jar on the sill. Then she puts an envelope on the table.',
      options: [
        { label: 'Accept the envelope', run: (s) => { s.coins += 40; s.flags.weitergeben = true; },
          result: 'Inside are 40 coins. “Don’t pay it back,” she says. “Someday you’ll pass it on. That’s how it works.”' },
        { label: 'Give the envelope back', run: (s) => { s.satt += 30; s.kraft += 5; },
          result: 'She laughs. “Pride suits you.” Then she unpacks the bag: bread, butter, a piece of cake. You eat together by the window.\n\nFed +30.' },
      ],
    },

    // ----- Kapitel 3: Die Wohnung -----
    intro(3, () => 'Two rooms, still empty, and a kitchen with a window. The candle jar has its spot on the windowsill.\n\nFurnish the apartment. Nice clothes open up office work. And save up for the down payment on a house.'),
    {
      id: 'k3_besuch', ch: 3, after: 3, title: 'The first visit',
      text: 'For the first time you have a table that seats more than one. Time to invite someone.',
      options: [
        { label: 'Invite Pavel and cook (20 coins)', need: (s) => s.coins >= 20, needText: 'not enough coins', run: (s) => { s.coins -= 20; s.kraft += 10; s.flags.pavelBesuch = true; },
          result: 'Pavel brings his guitar, of course. After dinner he plays softly, and people stop on the street below. “Remember under the bridge?” he asks. You remember.\n\nEnergy +10.' },
        { label: 'Invite Mrs. Adler', run: (s) => { s.satt += 40; s.flags.adlerBesuch = true; },
          result: 'She brings a cake big enough for six and leaves half of it with you. She sits by the window for a long time, then just says: “It’s bright here.”\n\nFed +40.' },
      ],
    },
    {
      id: 'k3_amt', ch: 3, after: 8, title: 'Mail from city hall',
      text: 'A letter from city hall, in a window envelope. Your ID expired years ago. No ID, no bank account, and without an account all your money sits in a tin in the cupboard.',
      options: [
        { label: 'Go and sort it all out (40 coins)', need: (s) => s.coins >= 40, needText: 'not enough coins', run: (s) => { s.coins -= 40; s.flags.konto = true; },
          result: 'Take a number, wait, a photo, a signature. In the new photo you’re smiling. That’s new. In the afternoon you open a bank account.\n\nFrom now on, if you ever collapse, you won’t lose any money.' },
        { label: 'Leave the letter for now', run: () => {},
          result: 'The letter stays on the table. It doesn’t get any smaller.' },
      ],
    },
    {
      id: 'k3_bruecke', ch: 3, after: 13, title: 'Someone from the bridge',
      text: 'A woman with a plastic bag is sitting outside your front door. You know her: she used to sleep two pillars over. “I heard you live here now,” she says quietly. “I don’t want handouts. I just don’t know where to start.”',
      options: [
        { label: 'Show her where to find work', run: (s) => { s.flags.geholfen = true; },
          result: 'You walk together to the market, to Mrs. Adler, to the Krone. The Krone needs someone in the kitchen. At the door she turns around once more and raises her hand.' },
        { label: 'Give her 50 coins to get started', need: (s) => s.coins >= 50, needText: 'not enough coins', run: (s) => { s.coins -= 50; s.flags.geholfen = true; },
          result: 'She doesn’t take the money right away. Then she does. “I’ll pay you back,” she says. “No,” you say. “You’ll pass it on.”' },
        { label: 'Offer her the couch for a few nights', run: (s) => { s.kraft -= 5; s.flags.geholfen = true; },
          result: 'She sleeps on your couch for three nights. On the fourth morning the blanket is folded, and there’s a note on the table: “Thank you. I found a room.”' },
      ],
    },
    {
      id: 'k3_amt2', ch: 3, after: 16, cond: (s) => !s.flags.konto, title: 'City hall again',
      text: 'The letter from city hall is still on the table. Now a second one has joined it, with a red stamp.',
      options: [
        { label: 'Go and sort it all out (40 coins)', need: (s) => s.coins >= 40, needText: 'not enough coins', run: (s) => { s.coins -= 40; s.flags.konto = true; },
          result: 'It takes a morning. In the new photo you’re smiling. In the afternoon you open a bank account.\n\nFrom now on, if you ever collapse, you won’t lose any money.' },
        { label: 'Keep ignoring it', run: () => {},
          result: 'You put a book on top of both letters. Then you can’t see them anymore.' },
      ],
    },

    // ----- Kapitel 4: Das Haus -----
    intro(4, () => 'A small house on the edge of town, with a garden full of weeds and an apple tree. The candle jar sits on the mantelpiece.\n\nFurnish the house and save up for the villa on the hill above the river.'),
    {
      id: 'k4_garten', ch: 4, after: 3, title: 'The ball over the fence',
      text: (s) => 'A ball flies over the fence and lands in your flower beds. Two heads pop up behind it. “Can we get it?”' + (s.flags.hund ? ' Flop already has it in his mouth and is wagging.' : ''),
      options: [
        { label: 'Put a gate in the fence (30 coins)', need: (s) => s.coins >= 30, needText: 'not enough coins', run: (s) => { s.coins -= 30; s.kraft += 8; s.flags.gartentuer = true; },
          result: 'From now on, half the garden belongs to the kids. In the evenings they sit on your steps and ask what it was like back then. You tell them, leaving nothing out.\n\nEnergy +8.' },
        { label: 'Throw the ball back', run: () => {},
          result: 'They catch it, shout “Thanks!” and are gone. Later you hear them laughing behind the fence.' },
      ],
    },
    {
      id: 'k4_foto', ch: 4, after: 11, title: 'An old photo',
      text: 'While you unpack, a photo falls out of a book. It shows the bridge, a cardboard box, a candle jar and you, very thin, shoulders hunched. On the back, in scrawly handwriting: “So you don’t forget where you were. Pavel”.',
      options: [
        { label: 'Frame it and hang it in the hallway (10 coins)', need: (s) => s.coins >= 10, needText: 'not enough coins', run: (s) => { s.coins -= 10; s.kraft += 5; s.flags.foto = true; },
          result: 'Now it hangs in the hallway. Every morning you walk past it, and every morning you walk a little taller.' },
        { label: 'Put it back in the book', run: () => {},
          result: 'Some things you don’t need to see every day. But now you know which book it’s in.' },
      ],
    },
    {
      id: 'k4_szabo', ch: 4, after: 18, title: 'A letter from Mrs. Szabo',
      text: 'Mrs. Szabo writes with a fountain pen and lots of exclamation marks: The attic room is empty! Do you know anyone who needs a roof! The deposit is always the hardest part, she knows that.',
      options: [
        { label: 'Pay the deposit for someone from the bridge (80 coins)', need: (s) => s.coins >= 80, needText: 'not enough coins', run: (s) => { s.coins -= 80; s.flags.kammer = true; },
          result: 'A week later she writes again. A young man lives upstairs now. He cleaned the stove himself.' },
        { label: 'Suggest she put up a notice at Mrs. Adler’s', run: () => {},
          result: 'The notice hangs in the bakery window for three days. Then the room is taken.' },
      ],
    },
    {
      id: 'k4_knick', ch: 4, after: 25, cond: (s) => s.flags.hund, title: 'Flop is getting old',
      text: 'Flop doesn’t get up so fast in the mornings anymore. His muzzle has gone gray. The vet strokes his head. “He’s not sick. He’s old. Warmth, short walks and lots of company, and he still has good years ahead.”',
      options: [
        { label: 'Put a soft dog bed by the fireplace (40 coins)', need: (s) => s.coins >= 40, needText: 'not enough coins', run: (s) => { s.coins -= 40; s.flags.korb = true; },
          result: 'He turns three times, sighs and falls asleep. When you read in the evening, his head rests on your foot.' },
        { label: 'Give him the old blanket from the bridge', run: () => {},
          result: 'He sniffs the blanket for a long time. Then he lies down on it, as if he has finally arrived. You take shorter walks now, but more often.' },
      ],
    },

    // ----- Kapitel 5: Die Villa -----
    intro(5, () => 'High above the river stands the villa, with a terrace and tall windows. The candle jar sits in the biggest window. It’s the smallest light in the house, and the most important.\n\nAt the market square an old house stands empty, once a guesthouse. Mrs. Adler says: “Twelve people who sleep outside tonight could sleep there.” That’s what you’re saving for now.'),
    {
      id: 'k5_fest', ch: 5, after: 5, title: 'A party',
      text: (s) => 'The villa is big, almost too big for one person' + (s.flags.hund ? ' and an old dog' : '') + '. You write invitations: Pavel, Mrs. Adler, Mrs. Szabo, the kids from the old garden.',
      options: [
        { label: 'Throw a big party (150 coins)', need: (s) => s.coins >= 150, needText: 'not enough coins', run: (s) => { s.coins -= 150; s.kraft += 15; s.satt += 40; s.flags.fest = true; },
          result: 'Pavel plays, Mrs. Szabo dances with Mrs. Adler, the kids run through the garden. Late at night you stand alone on the terrace. Down in the valley lies the town, and somewhere in it, the bridge.\n\nEnergy +15, Fed +40.' },
        { label: 'Cook a big pot of soup and leave the door open', run: (s) => { s.satt += 30; s.kraft += 8; },
          result: 'More people come than you invited. No one goes home hungry. As she leaves, Mrs. Adler just says: “Exactly like this.”\n\nFed +30, Energy +8.' },
      ],
    },
    {
      id: 'k5_bruecke', ch: 5, after: 15, title: 'Back by the river',
      text: 'One cold evening you walk the old path along the river. Under the bridge a small fire is burning. Where your cardboard used to lie, there are three now.',
      options: [
        { label: 'Go down with soup and blankets (60 coins)', need: (s) => s.coins >= 60, needText: 'not enough coins', run: (s) => { s.coins -= 60; s.flags.zurueck = true; },
          result: 'They don’t know you. But when you tell them where you used to sleep, they move closer and make room for you by the fire. You stay until midnight.' },
        { label: 'Stay up on the bridge', run: () => {},
          result: 'You stand at the railing for a long time, looking down. Then you know what you’re saving for from now on.' },
      ],
    },
    {
      id: 'k5_pavel', ch: 5, after: 26, title: 'Pavel’s hat',
      text: 'Pavel is giving up street music. “My fingers won’t go that fast anymore,” he says, laughing. He holds out his old hat, the one the coins used to land in.',
      options: [
        { label: 'Accept the hat', run: (s) => { s.flags.hut = true; },
          result: '“This hat has seen more than the two of us put together,” he says. The hat gets a hook next to your front door.' },
        { label: 'Ask him to play at the House on the Market Square when it’s ready', run: (s) => { s.flags.pavelSpielt = true; },
          result: '“For the people from the street?” He nods slowly. “For that, my fingers will last a long time.”' },
      ],
    },

    // ----- Kapitel 1: Raus von der Straße (unverändert) -----
    {
      id: 'hund', day: 3, title: 'A visitor in the night',
      text: (s) => 'Something warm presses against your back. A ' + D.DOGS[dogIdx(s)].story + ' with a floppy ear looks first at you, then at your bag.',
      options: [
        { label: 'Share your food with him', run: (s) => { s.satt = Math.max(5, s.satt - 15); s.flags.hund = true; },
          result: 'He eats as if he hasn’t had anything in days. Then he curls up next to you. You name him Flop.\n\nFrom now on he hunts for bottles with you in the mornings (+3 coins a day). In return, the two of you need a bit more food.' },
        { label: 'Send him away', run: () => {},
          result: 'You barely have enough yourself. The dog trots off and looks back once more.' },
      ],
    },
    {
      id: 'brieftasche', day: 5, title: 'The wallet',
      text: 'Among the bottles lies a wallet. Inside are 40 coins and an ID: “Marta Adler, Bakery at the market square”.',
      options: [
        { label: 'Take it to the bakery', run: (s) => { s.coins += 8; s.satt += 30; s.flags.ehrlich = true; },
          result: 'Mrs. Adler doesn’t even count it. She presses 8 coins and a warm loaf of bread into your hand. “Come by again sometime,” she says.' },
        { label: 'Keep the money', run: (s) => { s.coins += 40; s.flags.behalten = true; },
          result: '40 coins. You haven’t had that much in a long time. You drop the ID into a mailbox.' },
      ],
    },
    {
      id: 'pavel', day: 7, title: 'Pavel and the guitar',
      text: 'Old Pavel plays guitar at the market square. His hat is full of coins. “I’ll teach you,” he says. “15 coins for new strings, and the old guitar is yours.”',
      options: [
        { label: 'Pay 15 coins and learn', need: (s) => s.coins >= 15, needText: 'not enough coins', run: (s) => { s.coins -= 15; s.flags.musik = true; },
          result: 'Your fingers hurt, but after three evenings you’ve got the first song down.\n\nNew work: Street music.' },
        { label: 'Save instead', run: () => {},
          result: 'Pavel nods. “I’m here every day.”' },
      ],
    },
    {
      id: 'adler', day: 9, cond: (s) => s.flags.ehrlich, title: 'An offer',
      text: 'Mrs. Adler is standing under the bridge with a bag of rolls. “I need someone in the bakery in the mornings. Honest people are rare. Are you in?”',
      options: [
        { label: 'Accept', run: (s) => { s.flags.baeckerei = true; s.satt += 25; },
          result: 'You shake hands.\n\nNew work: Bakery helper. After every shift you get yesterday’s bread.' },
        { label: 'Decline', run: (s) => { s.satt += 25; },
          result: '“Think it over,” she says, and leaves the rolls with you.' },
      ],
    },
    {
      id: 'gewissen', day: 9, cond: (s) => s.flags.behalten, title: 'At the market square',
      text: 'A sign hangs on the bakery: “Help wanted”. Behind the glass stands the woman from the ID. She looks tired.',
      options: [
        { label: 'Go in and return the 40 coins', need: (s) => s.coins >= 40, needText: 'you don’t have 40 coins', run: (s) => { s.coins -= 40; s.flags.baeckerei = true; s.flags.ehrlich = true; },
          result: 'She is silent for a long time. Then she says: “That takes courage. Five o’clock tomorrow morning, in the bakery.”\n\nNew work: Bakery helper.' },
        { label: 'Keep walking', run: () => {},
          result: 'You walk faster until the market square is behind you.' },
      ],
    },
    {
      id: 'pavel2', day: 11, cond: (s) => !s.flags.musik, title: 'Pavel asks again',
      text: '“So, have you thought about it?” Pavel holds out the guitar. “15 coins for the strings.”',
      options: [
        { label: 'Pay 15 coins and learn', need: (s) => s.coins >= 15, needText: 'not enough coins', run: (s) => { s.coins -= 15; s.flags.musik = true; },
          result: 'After three evenings you’ve got the first song down.\n\nNew work: Street music.' },
        { label: 'No, thanks', run: () => {}, result: 'Pavel shrugs and keeps playing.' },
      ],
    },
    {
      id: 'regen', day: 12, cond: (s) => !s.owned.zimmer, title: 'The cold night',
      text: 'In the evening the wind turns. The rain blows sideways under the bridge. In town there’s a shelter; a bed costs 6 coins.',
      options: [
        { label: 'Go to the shelter (6 coins)', need: (s) => s.coins >= 6, needText: 'not enough coins', run: (s) => { s.coins -= 6; s.kraft += 12; },
          result: 'A bed, a blanket, a hot shower. You sleep ten hours straight.' },
        { label: 'Stay outside', run: (s) => { s.kraft -= s.owned.zelt ? 0 : s.owned.schlafsack ? 10 : 25; },
          result: (s) => (s.owned.zelt ? 'The tent stays dry. You listen to the rain and fall asleep.' : s.owned.schlafsack ? 'The sleeping bag gets damp. In the morning everything hurts.' : 'The cardboard goes soggy. You barely sleep and are chilled to the bone.') },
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
    if (from === 2) return { title: 'Two rooms and a hallway', text: 'Mrs. Szabo shakes your hand goodbye, and then hugs you after all. “Come visit me,” she says.\n\nThe new apartment has two rooms, a kitchen with a window and heating that simply works. You pack the candle jar last and unpack it first.\n\nChapter 2 is done. It took you ' + days + ' days.' };
    if (from === 3) return { title: 'A House with a Garden', text: 'The bank takes the down payment, and you pay off the rest in installments. In return you get a bunch of keys, a roof that belongs to you, and an apple tree.' + (dog ? ' Flop runs once around the house, then right away a second time.' : '') + '\n\nChapter 3 complete. It took you ' + days + ' days.' };
    if (from === 4) return { title: 'The Villa on the Hill', text: 'From the terrace you can see the whole town: the market, the Crown, the roof your little room was under. And if you look closely, the bridge.\n\nChapter 4 complete. It took you ' + days + ' days.' };
    return null;
  };
  D.finale = function (s) {
    const f = s.flags;
    return [
      { title: 'The House on the Market Square', button: 'Go to the bridge',
        text: 'The old house at the market square is yours now, and soon it belongs to everyone who needs it: twelve beds, a big kitchen, a stove that draws well. Mrs. Szabo keeps the keys. Mrs. Adler brings bread every morning.' +
          (f.pavelSpielt ? ' Pavel plays in the hallway in the evenings, just as he promised.' : ' Pavel drops by in the evenings with his guitar.') +
          (f.geholfen ? ' And the woman who used to sleep two pillars down does the cooking.' : '') +
          '\n\nOne thing is still missing.' },
      { title: 'One More Light', button: 'Set down the candle jar',
        text: 'In the evening you take the old candle jar from the window and walk the path along the river' + (f.hund ? ', Flop slowly by your side' : '') + '. Under the bridge, a young person sits on a piece of cardboard, knees pulled to their chest. They look up, tired and wary.' },
      { title: 'Lichterfeld', button: 'Continue',
        text: 'You light the candle and set the jar down beside them. “There’s a house at the market square,” you say. “The door is open. And if you’d rather stay here: the light is yours.”\n\nThey look into the little flame for a long time. Then they nod.\n\nOn your way home, you turn around once. Under the bridge, a light is burning.\n\nFrom the bridge to here, it took you ' + s.day + ' days. The game goes on: work, make a home, live, for as long as you like.' },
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
      case 'stern3': return 'A shift with three stars';
      case 'schnell': return 'A shift with no mistakes or hints in under ' + (chOf(s) <= 1 ? 3 : 5) + ' minutes';
      case 'warm': return 'Eat something warm today';
      case 'arbeit': return 'Today’s job: ' + (D.job(d.job) ? D.job(d.job).name : '…');
      case 'spar': return 'Save today: go to bed with at least ' + d.amount + ' coins';
      default: return 'A shift without a single cross';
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
      id: 's_flohmarkt', title: 'Flea Market by the River', cond: (s) => !s.flags.thermos,
      text: 'On the river path, someone is spreading out blankets: old plates, books, a dented thermos. “Eight coins,” says the woman behind them. “It keeps soup warm for hours.”',
      options: [
        { label: 'Buy the thermos (8 coins)', need: (s) => s.coins >= 8, needText: 'not enough coins', run: (s) => { s.coins -= 8; s.flags.thermos = true; },
          result: 'It’s dented, but it doesn’t leak. In the evening you fill it with hot water and sip from it at night. Fed drops 3 less each night.' },
        { label: 'Just browse a little', run: () => {},
          result: 'You pick up an old book, put it back down and walk on. But it was nice.' },
      ],
    },
    {
      id: 's_tourist', title: 'Which Way to the Cathedral?',
      text: 'A man with a big backpack holds out a crumpled city map. “Excuse me, where is the cathedral?” He looks pretty lost.',
      options: [
        { label: 'Explain the way', run: (s) => { s.coins += 3; },
          result: 'You trace the way in the air for him. He thanks you three times and presses 3 coins into your hand.' },
        { label: 'Walk with him a bit', run: (s) => { s.kraft += 2; },
          result: 'You walk along the river together. He tells you about his home, you tell him about the best benches in town. The fresh air feels good: Energy +2.' },
      ],
    },
    {
      id: 's_strassenfest', title: 'Street Festival',
      text: 'The market square is full of garlands and long tables. “Free soup for everyone today!” someone calls through a megaphone. A line has already formed.',
      options: [
        { label: 'Get in line for a bowl', run: (s) => { s.satt += 20; },
          result: 'Pumpkin soup with bread, hot and thick. You eat standing up and listen to the brass band. Fed +20.' },
        { label: 'Let others go first and just listen', run: (s) => { s.kraft += 4; },
          result: 'You lean against a lamppost and listen to the music until the tuba hits a wrong note. You can’t help laughing. Energy +4.' },
      ],
    },
    {
      id: 's_pfand', title: 'The Bottle Machine Is Broken',
      text: 'At the supermarket, a note on the bottle return machine says: “Out of order.” The line behind you grows, and your bag clinks.',
      options: [
        { label: 'Walk to the machine at the other market (Energy −5)', run: (s) => { s.kraft -= 5; },
          result: 'It’s a long walk, but the other machine prints out the receipts just fine. Today you get full pay for the bottles.' },
        { label: 'Leave the bottles with the kiosk man for half pay', run: (s) => { s.flags.pfandDay = s.day; },
          result: 'The kiosk man takes everything but only pays half. “I’ve got to get by too,” he says. Today bottles only bring half pay.' },
      ],
    },
    {
      id: 's_lied', title: 'Pavel Practices a New Song', cond: (s) => s.day >= 7,
      text: 'Pavel sits on his crate at the market, plucking the same four notes over and over. “The song won’t come yet,” he mutters. “Have a listen and tell me how it sounds.”',
      options: [
        { label: 'Listen and say honestly how it sounds', run: (s) => { s.kraft += 5; },
          result: 'On the third try, the transition works. Pavel grins, and you walk home with the tune in your head. Energy +5.' },
        { label: 'Hum along quietly', run: (s) => { s.kraft += 5; },
          result: 'First you hum off-key, then on key. Pavel nods along to the beat. It feels like belonging. Energy +5.' },
      ],
    },
    {
      id: 's_schuh', title: 'Flop Brings a Shoe', cond: (s) => s.flags.hund,
      text: 'Flop trots out of the bushes by the river, proud as a king. In his mouth is a single brown shoe. A good shoe, barely worn. Someone must be missing it.',
      options: [
        { label: 'Look for the owner', run: (s) => { s.coins += 5; },
          result: 'A woman at the kiosk recognizes the shoe right away: her son lost it while fishing. She gives you 5 coins. All day you feel a little taller, and so does Flop.' },
        { label: 'Keep the shoe', run: () => {},
          result: 'A single shoe isn’t much use to you. You put it under the bridge. Flop gives you a long look, as if he knows that wasn’t quite right.' },
      ],
    },
    {
      id: 's_regenbogen', title: 'Rainbow over the River',
      text: 'After a short shower, the sky clears. A rainbow stands over the river, crisp and clear, both ends in the water. A few people stop to look.',
      options: [
        { label: 'Stop and watch', run: (s) => { s.kraft += 3; },
          result: 'You watch until the colors fade. It costs nothing and still does you good. Energy +3.' },
        { label: 'Hurry on, the bottles are waiting', run: (s) => { s.coins += 2; },
          result: 'In the grass behind the bridge lie two bottles the rain has washed free. +2 coins.' },
      ],
    },
    {
      id: 's_enten', title: 'Ducks on the Riverbank',
      text: 'Two kids stand by the water feeding the ducks with bread rolls that were really meant for them. One duck didn’t get any and is looking at you.',
      options: [
        { label: 'Share your roll with the kids (Fed −5)', run: (s) => { s.satt = Math.max(5, s.satt - 5); s.kraft += 6; },
          result: 'The kids laugh and show you how to toss the crumbs. Together you name the duck “Mr. Müller.” Energy +6.' },
        { label: 'Eat the roll yourself', run: (s) => { s.satt += 5; },
          result: 'You eat it slowly. The duck watches you chew. Fed +5.' },
      ],
    },
    {
      id: 's_zeitung', title: 'A Forgotten Newspaper',
      text: 'On a bench lies today’s paper, barely read. On the last page is a small ad: “Odd jobs wanted, cash in hand.”',
      options: [
        { label: 'Go and ask', run: (s) => { s.coins += 4; s.kraft -= 2; },
          result: 'You carry two crates down into a basement. The man presses 4 coins into your hand. Energy −2, but the day is off to a good start.' },
        { label: 'Take the paper along to sleep on tonight', run: (s) => { s.kraft += 2; },
          result: 'Between the cardboard and the ground, the paper keeps you surprisingly warm. Energy +2.' },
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
    { id: 'murmel', name: 'Glass marble', letter: 'G', color: '#6aa9d6', text: 'Blue with a white swirl, like a tiny planet.' },
    { id: 'schluessel', name: 'Old brass key', letter: 'S', color: '#c9a23a', text: 'What might it once have opened?' },
    { id: 'muenze', name: 'Old coin', letter: 'M', color: '#b9b3a0', text: 'Nobody has used these in a long time.' },
    { id: 'muschel', name: 'River shell', letter: 'F', color: '#e7b9a4', text: 'Hold it to your ear and you hear the river.' },
    { id: 'soldat', name: 'Tin soldier', letter: 'Z', color: '#6f8f4f', text: 'Small, green and pretty brave.' },
    { id: 'postkarte', name: 'Old postcard', letter: 'P', color: '#d98d7a', text: 'A town by the sea. The writing has faded.' },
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
    { id: 'baeckerei', name: 'Adler Bakery', start: 50, lo: -1, hi: 2, text: 'Calm: the price changes only a little each night.' },
    { id: 'cafe', name: 'Market Café', start: 80, lo: -4, hi: 5, text: 'Medium: sometimes a bit more, sometimes less.' },
    { id: 'werkstatt', name: 'Bike Workshop', start: 40, lo: -9, hi: 10, text: 'Wild: can rise a lot and fall a lot.' },
  ];
  D.SHARE_FEE = 0.02;
  D.SHARE_FLOOR = 0.3;   // Kurs nie unter 30 % vom Startpreis
  D.NEWS = [
    { id: 'cafe', pct: 15, text: 'The café has a new cook: price +15%' },
    { id: 'werkstatt', pct: -30, text: 'There was a fire at the workshop: price −30%' },
    { id: 'baeckerei', pct: 10, text: 'Mrs. Adler opened a second shop: price +10%' },
    { id: 'cafe', pct: -10, text: 'The big oven at the café is broken: price −10%' },
    { id: 'werkstatt', pct: 20, text: 'The workshop got a contract from the town: price +20%' },
    { id: 'baeckerei', pct: -6, text: 'Flour is getting pricier: price −6%' },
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
    { id: 'imbiss', name: 'Food truck', text: 'A yellow truck with a serving hatch, a soup pot and an awning. Goes with kitchen work.', jobs: ['kueche', 'koch', 'kuechenleitung', 'lokal'] },
    { id: 'maler', name: 'Painting business', text: 'A small workshop with a ladder and paint buckets. Goes with the trades.', jobs: ['maler', 'handwerk', 'meister', 'betrieb'] },
    { id: 'musik', name: 'Music café', text: 'A small café with a stage, warm lamps and a piano. Goes with music.', jobs: ['musik', 'cafe', 'konzert', 'band', 'tournee'], flag: 'musik', flagText: 'You need to be able to play guitar for this' },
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
      const what = f.id === 'imbiss' ? 'The town is holding a festival and asks if your food truck can sell food all day.'
        : f.id === 'maler' ? 'A hotel wants all its hallways painted at once, and quickly.'
        : 'A wedding party is looking for music for a whole evening.';
      return {
        id: 'firma_' + (f.ev || 0) + '_gross', title: 'A Big Order',
        text: what + ' That would be three times a normal day, but also a lot of work for you alone.',
        options: [
          { label: 'Accept (Energy −15)', run: (st) => { st.kraft -= 15; f.once = (f.once || 0) + 2 * inc; done(); },
            result: 'It’s a long day. By evening you’re tired and proud. Tomorrow morning brings three times the normal income.' },
          { label: 'Politely decline', run: () => { done(); },
            result: '“Another time, gladly,” you say. You sleep well, and your ' + art.name + ' stays just the way you like it.' },
        ],
      };
    }
    return {
      id: 'firma_' + (f.ev || 0) + '_lieferant', title: 'The Supplier Is Late',
      text: 'The supplier calls: he’s stuck in traffic, and without his delivery your ' + art.name + ' can’t open properly tomorrow.',
      options: [
        { label: 'Drive over and pick it up yourself (Energy −8)', run: (st) => { st.kraft -= 8; done(); },
          result: 'You drive across town, load up the crates and make it back in time. The business runs as if nothing happened.' },
        { label: 'Wait (no income tomorrow)', run: () => { f.once = (f.once || 0) - inc; done(); },
          result: 'You wait. The delivery only arrives in the evening. Tomorrow morning the till stays empty, then everything runs again.' },
      ],
    };
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = D;
  else root.LFData = D;
})(typeof self !== 'undefined' ? self : this);
