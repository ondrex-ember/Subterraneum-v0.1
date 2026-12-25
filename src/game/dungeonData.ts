import { createMonasteryFloor, HOME_POS } from './monasteryData';
import { DungeonEnemy, DungeonTile, FloorId, FloorMap, TileKind } from './types';

function makeTile(kind: TileKind, extra?: Partial<DungeonTile>): DungeonTile {
  return { kind, ...extra };
}

/** Deterministic PRNG (Mulberry32) so dynamic dungeon wings are reproducible and testable */
export function createSeededRng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function gridFromAscii(
  rows: string[],
  wallKind: 'wall' | 'bush_wall',
  customMap: Record<string, () => DungeonTile>
): DungeonTile[][] {
  return rows.map((row) =>
    row.split('').map((ch) => {
      if (ch === '#') return makeTile(wallKind);
      if (ch === '.') return makeTile('floor');
      if (customMap[ch]) return customMap[ch]();
      return makeTile('floor');
    })
  );
}

function emptyExplored(w: number, h: number): boolean[][] {
  return Array.from({ length: h }, () => Array.from({ length: w }, () => false));
}

/**
 * Generates a small procedural side-wing inside Floor 2 (columns 7..9, rows 1..5)
 * connected to the persistent anchor corridor at (6, 3).
 * Guarantees connectivity + places a randomized gas pocket or water puddle + bonus loot.
 */
export function carveProceduralWing(floor2: FloorMap, seed: number): void {
  const rng = createSeededRng(seed);
  const variant = Math.floor(rng() * 3);

  // Reset wing area (x: 7..9, y: 1..5) to walls first
  for (let y = 1; y <= 5; y++) {
    for (let x = 7; x <= 9; x++) {
      floor2.tiles[y][x] = makeTile('wall', { procedural: true });
    }
  }

  // Always connect entrance at (7, 3) from anchor corridor (6, 3)
  floor2.tiles[3][7] = makeTile('floor', { procedural: true });

  if (variant === 0) {
    // Upper flooded bend
    floor2.tiles[2][7] = makeTile('water', { procedural: true });
    floor2.tiles[1][7] = makeTile('floor', { procedural: true });
    floor2.tiles[1][8] = makeTile('floor', { procedural: true });
    floor2.tiles[1][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Žíla antimonitu (pro tiskařskou slitinu)',
        item: 'antimony',
        amount: 2,
        collected: false,
      },
    });
    floor2.tiles[3][8] = makeTile('gas', { procedural: true });
    floor2.tiles[4][8] = makeTile('floor', { procedural: true });
  } else if (variant === 1) {
    // Lower gas bypass
    floor2.tiles[4][7] = makeTile('floor', { procedural: true });
    floor2.tiles[5][7] = makeTile('water', { procedural: true });
    floor2.tiles[5][8] = makeTile('floor', { procedural: true });
    floor2.tiles[4][8] = makeTile('gas', { procedural: true });
    floor2.tiles[3][8] = makeTile('floor', { procedural: true });
    floor2.tiles[3][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Žíla antimonitu a starý svitek',
        item: 'antimony',
        amount: 2,
        collected: false,
      },
    });
  } else {
    // Twin loop around central stone pillar
    floor2.tiles[2][7] = makeTile('floor', { procedural: true });
    floor2.tiles[2][8] = makeTile('gas', { procedural: true });
    floor2.tiles[2][9] = makeTile('floor', { procedural: true });
    floor2.tiles[3][9] = makeTile('water', { procedural: true });
    floor2.tiles[4][9] = makeTile('alcove', {
      procedural: true,
      loot: {
        id: 'proc_antimony',
        label: 'Důlní skrýš s antimonitem',
        item: 'antimony',
        amount: 2,
        collected: false,
      },
    });
    floor2.tiles[4][8] = makeTile('floor', { procedural: true });
    floor2.tiles[4][7] = makeTile('floor', { procedural: true });
  }
}

export function createInitialFloors(seed: number): Record<FloorId, FloorMap> {
  // ── FLOOR 0: Chronicon Surface (Křoviny za klášterem, Olomouc 1465) ─────────
  const floor0Rows = [
    '#########',
    '###.M.###',
    '##.....##',
    '##.#.#.##',
    '#.......#',
    '##.#.#.##',
    '##..H..##',
    '#########',
  ];
  const floor0Tiles = gridFromAscii(floor0Rows, 'bush_wall', {
    H: () =>
      makeTile('hatch_down', {
        note: {
          title: 'Tajný výlez v trní',
          body: 'Maskovaný dubový poklop z časů opata Bertolda (1241). Vede zpět do klášterního sklepení.',
        },
      }),
    M: () =>
      makeTile('shrine', {
        note: {
          title: 'Boží muka u stezky k Moravě · Chronicon 1465',
          latin: 'CUSTODI NOS DOMINE IN VIA',
          body: 'Za křovinami se otevírá olomoucký kraj. Na obzoru kouří uhlířovy milíře a u cesty jsou čerstvé vlčí stopy — znamení, že zima tlačí smečky k řece.',
        },
        loot: {
          id: 'shrine_pouch',
          label: 'Zapomenutý měšec a suchá louč',
          item: 'torches',
          amount: 2,
          collected: false,
        },
      }),
  });

  // ── FLOOR 1: Staré sklepy a Bertoldova chodba (1204–1241) ───────────────────
  // Spawn at (3, 8) facing North straight down a clear vaulted stone corridor!
  const floor1Rows = [
    '###########',
    '#U..#..D..#',
    '###.#.###.#',
    '#K..L.....#',
    '###.#.###.#',
    '#...#...A.#',
    '###.#.###.#',
    '#I..S.....#',
    '###.#######',
    '###########',
  ];
  const floor1Tiles = gridFromAscii(floor1Rows, 'wall', {
    U: () =>
      makeTile('hatch_up', {
        note: {
          title: 'Bertoldův únikový žebřík (1241)',
          body: 'Vede vzhůru z podzemí do hustých křovin za klášterní zdí — přímo na okraj světa Chroniconu.',
        },
      }),
    D: () =>
      makeTile('stairs_down', {
        note: {
          title: 'Schody do zatopené krypty (1419)',
          body: 'Kamenné stupně klesají do chladného podzemí pod starým kostelem. Zdola stoupá vlhkost a slabý zápach zatuchliny.',
        },
      }),
    L: () =>
      makeTile('door_locked', {
        lockDc: 13,
        note: {
          title: 'Kovaná sklepní mříž',
          body: 'Těžký železný zámek brání průchodu do východního křídla. Lze odemknout klíčem, vypáčit (SIL) nebo otevřít paklíčem (OBR).',
        },
      }),
    S: () =>
      makeTile('secret_wall', {
        secretDc: 12,
        note: {
          title: 'Uvolněná vápencová cihla',
          body: 'Spára kolem tohoto kamene je podezřele čistá a za stěnou zní dutá ozvěna.',
        },
      }),
    K: () =>
      makeTile('alcove', {
        loot: {
          id: 'cellar_key_alcove',
          label: 'Zrezivělý klíč od mříže a zásoba loučí',
          item: 'cellar_key',
          amount: 1,
          collected: false,
        },
      }),
    A: () =>
      makeTile('alcove', {
        loot: {
          id: 'secret_cache_f1',
          label: 'Zazděný měšec s groši a antimonitem',
          item: 'antimony',
          amount: 1,
          collected: false,
        },
      }),
    I: () =>
      makeTile('inscription', {
        note: {
          title: 'Nápis opata Bertolda (L. P. 1241)',
          latin: 'MURUS NOSTER DOMINUS · QUOD SUB TERRA LATET, SALVAT',
          body: '„Když strach z Tatarů dolehl na Moravu, prokopali jsme chodbu severně do trní a zazdili poklad za pátým kamenem.“',
        },
      }),
  });

  // ── FLOOR 2: Zatopená krypta a Husitská skrýš (1419–1434) ───────────────────
  // Anchor corridors on x: 1..6; procedural side-wing carved on x: 7..9!
  const floor2Rows = [
    '###########',
    '#U..W..####',
    '###.W..####',
    '#I.....####',
    '#.###G.####',
    '#.F.#..####',
    '#####.#####',
    '#####..X###',
    '###########',
  ];

  const floor2Tiles = gridFromAscii(floor2Rows, 'wall', {
    U: () =>
      makeTile('stairs_up', {
        note: {
          title: 'Schody zpět do starých sklepů',
          body: 'Kamenné schodiště vede zpět do 1. patra (Bertoldova chodba).',
        },
      }),
    W: () => makeTile('water'),
    G: () => makeTile('gas'),
    I: () =>
      makeTile('inscription', {
        note: {
          title: 'Kryptogram z husitského obležení (1428)',
          latin: 'IGNIS QUI NON EXTINGUITUR · CARBUNCULUS',
          body: '„Zhasne-li svíce a plamen zmodrá, ustup před zátuchem. Za jižní mříží spí žíla, u níž bratr Blažej roku 1189 spatřil nehasnoucí uhlík.“',
        },
      }),
    F: () =>
      makeTile('alcove', {
        loot: {
          id: 'forbidden_folio_f2',
          label: 'Zakázané folium pro Scrinium Abbatis',
          item: 'forbidden_folio',
          amount: 1,
          collected: false,
        },
      }),
    X: () =>
      makeTile('sealed_deep', {
        note: {
          title: 'Zapečetěná brána do 3. patra · Žíla Carbunculi',
          latin: 'HIC FINIS EST PROTOTYPI · GRADUS III',
          body: 'Masivní železem pobitá brána s vyrytým znamením uhlíku. Zpoza spár sálá zvláštní teplo — tady bude navazovat 3. úroveň hlubin v plné verzi Scriptoria.',
        },
      }),
  });

  // The added route is separate from the original shrine, wolf and cellar hatch.
  floor0Tiles[HOME_POS.garden.y][HOME_POS.garden.x] = makeTile('monastery_up', {
    note: {
      title: 'Schodiště do kláštera',
      body: 'Kamenné schody vedou do Foculu a přilehlé kuchyně.',
    },
  });

  const floor0: FloorMap = {
    id: 0,
    name: 'Křoviny za klášterem',
    subtitle: 'Okraj světa Chronicon · Olomoucko 1465',
    era: 'L. P. 1465 · Soumrak',
    isOutdoors: true,
    width: floor0Tiles[0].length,
    height: floor0Tiles.length,
    tiles: floor0Tiles,
    explored: emptyExplored(floor0Tiles[0].length, floor0Tiles.length),
    entryFromBelow: { x: 4, y: 6, dir: 0 },
  };

  // Return ladder at the original start of the dungeon; the old grove hatch stays independent.
  floor1Tiles[HOME_POS.cellar.y][HOME_POS.cellar.x] = makeTile('foculus_up', {
    note: {
      title: 'Žebřík do Foculu',
      body: 'Pod moravským poklopem vede žebřík přímo zpět do klášterního sálu.',
    },
  });

  const floor1: FloorMap = {
    id: 1,
    name: 'Staré sklepy a Bertoldova chodba',
    subtitle: 'Patro I · Sklepení pod kostelem',
    era: '1204–1241',
    isOutdoors: false,
    width: floor1Tiles[0].length,
    height: floor1Tiles.length,
    tiles: floor1Tiles,
    explored: emptyExplored(floor1Tiles[0].length, floor1Tiles.length),
    entryFromAbove: { x: 1, y: 1, dir: 1 },
    entryFromBelow: { x: 7, y: 1, dir: 2 },
  };

  const floor2: FloorMap = {
    id: 2,
    name: 'Zatopená krypta a Husitská skrýš',
    subtitle: 'Patro II · Hlubší klenby a dynamická žíla',
    era: '1419–1434',
    isOutdoors: false,
    width: floor2Tiles[0].length,
    height: floor2Tiles.length,
    tiles: floor2Tiles,
    explored: emptyExplored(floor2Tiles[0].length, floor2Tiles.length),
    entryFromAbove: { x: 1, y: 1, dir: 1 },
  };

  // Carve the dynamic seeded side-wing in Floor 2
  carveProceduralWing(floor2, seed);

  return { [-1]: createMonasteryFloor(), 0: floor0, 1: floor1, 2: floor2 };
}

export function createInitialEnemies(): DungeonEnemy[] {
  return [
    {
      id: 'smuggler_vit',
      name: 'Pašerák Vít',
      subtitle: 'Dezertér se sklepním lupem',
      sprite: 'smuggler',
      floor: 1,
      x: 3,
      y: 3,
      hp: 26,
      maxHp: 26,
      ac: 12,
      atkBonus: 3,
      xpReward: 65,
      lootText: '18 grošů a dýmová šiška',
      lootGrose: 18,
      lootItem: 'smokePellets',
      lootItemAmount: 1,
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'heavy',
          label: 'Napřahuje okovaný cep',
          damageRange: [6, 10],
          detail: 'Těžký úder · oslepení nebo rozhození půlí zranění',
          disruptable: true,
        },
        {
          kind: 'quick',
          label: 'Rychlý výpad dýkou',
          damageRange: [4, 7],
          detail: 'Chytrý výpad · míří na Písaře (blokuje Štítová hradba)',
          targetsWeakest: true,
        },
        {
          kind: 'drain_light',
          label: 'Míří na tvou pochodeň',
          damageRange: [3, 5],
          detail: '−12 % světla · míří na oslabeného člena',
          lightDrain: 12,
          targetsWeakest: true,
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'humanoid',
        abilities: { sil: 13, obr: 14, odo: 12, int: 10, mou: 9, cha: 11 },
        moraleDc: 12,
        fleeHpRatio: 0.4,
        resistances: [],
        vulnerabilities: [],
        traitLabel: 'Vyjednávání · Míří na slabšího',
      },
    },
    {
      id: 'wolf_morava',
      name: 'Vlk z moravské nivy',
      subtitle: 'Hladový samotář z Chroniconu',
      sprite: 'wolf',
      floor: 0,
      x: 4,
      y: 2,
      hp: 22,
      maxHp: 22,
      ac: 13,
      atkBonus: 4,
      xpReward: 70,
      lootText: 'Vlčí trofej (6 grošů) a 2 obvazy z poutnického tlumoku',
      lootGrose: 6,
      lootItem: 'bandages',
      lootItemAmount: 2,
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'howl',
          label: 'Tiché zavrčení · chystá skok',
          damageRange: [3, 5],
          detail: '−8 Klidu (záchrana VUL DC 11 → −4) · posílí další útok (+3 HP a Výhoda)',
          calmLoss: 8,
          saveDc: 11,
          empowersNextAttack: true,
        },
        {
          kind: 'heavy',
          label: 'Skok po hrdle',
          damageRange: [7, 11],
          detail: 'Prudký výpad · oslepení nebo rozhození půlí zranění',
          disruptable: true,
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'beast',
        abilities: { sil: 14, obr: 15, odo: 12, int: 2, mou: 10, cha: 6 },
        moraleDc: 12,
        fleeHpRatio: 0.35,
        resistances: [],
        vulnerabilities: ['fire'],
        traitLabel: 'Bojí se ohně · Při zranění prchá',
      },
    },
    {
      id: 'wraith_censer',
      name: 'Strážce kadidelnice',
      subtitle: 'Přízrak v mlze krypty · Carbunculus',
      sprite: 'wraith',
      floor: 2,
      x: 5,
      y: 7,
      hp: 34,
      maxHp: 34,
      ac: 13,
      atkBonus: 4,
      xpReward: 110,
      lootText: 'Vzácný antimonit, 12 grošů a volná cesta k bráně III. patra',
      lootGrose: 12,
      lootItem: 'antimony',
      lootItemAmount: 1,
      conditions: [],
      conditionDurations: {},
      intentIndex: 0,
      intents: [
        {
          kind: 'curse',
          label: 'Šeptající chlad krypty',
          damageRange: [4, 7],
          detail: 'míří na Písaře · −12 Klidu (záchrana VUL DC 13 → −6)',
          calmLoss: 12,
          saveDc: 13,
          targetsWeakest: true,
        },
        {
          kind: 'drain_light',
          label: 'Dusivý dým z kadidelnice',
          damageRange: [5, 8],
          detail: '−15 % světla · zakalí výhled (Nevýh. na 1 kolo)',
          lightDrain: 15,
          cloudsVision: true,
          targetsWeakest: true,
        },
        {
          kind: 'heavy',
          label: 'Úder žhnoucím řetězem',
          damageRange: [8, 12],
          detail: 'Silná rána · oslepení nebo rozhození půlí zranění',
          disruptable: true,
        },
      ],
      defeated: false,
      moraleState: 'steady',
      dnd: {
        archetype: 'undead',
        abilities: { sil: 12, obr: 13, odo: 14, int: 13, mou: 12, cha: 14 },
        moraleDc: 11,
        fleeHpRatio: 0.25,
        resistances: ['steel'],
        vulnerabilities: ['sacred'],
        traitLabel: 'Odolnost: Ocel · Slabina: Modlitba',
      },
    },
  ];
}
