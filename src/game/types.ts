import type { FacilityId, MonasteryState } from './monasteryData';

export type Direction = 0 | 1 | 2 | 3; // 0 = N, 1 = E, 2 = S, 3 = W

export type FloorId = -1 | 0 | 1 | 2; // 0 = Chronicon Surface, 1 = Cellar 1241, 2 = Flooded Crypt 1419

export type TileKind =
  | 'floor'
  | 'wall'
  | 'bush_wall'
  | 'door_locked'
  | 'door_open'
  | 'secret_wall'
  | 'secret_open'
  | 'hatch_up'
  | 'hatch_down'
  | 'stairs_down'
  | 'stairs_up'
  | 'alcove'
  | 'inscription'
  | 'water'
  | 'gas'
  | 'shrine'
  | 'sealed_deep'
  | 'fixture'
  | 'monastery_up'
  | 'monastery_down'
  | 'foculus_up';

export type EnemySpriteId = 'smuggler' | 'wolf' | 'wraith';

export type EnemyCondition = 'unbalanced' | 'blinded' | 'bleeding' | 'guarded';

export type EnemyIntentKind = 'heavy' | 'quick' | 'drain_light' | 'howl' | 'curse';

export interface EnemyIntent {
  kind: EnemyIntentKind;
  label: string;
  damageRange: [number, number];
  detail: string;
}

export interface DungeonEnemy {
  id: string;
  name: string;
  subtitle: string;
  sprite: EnemySpriteId;
  floor: FloorId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ac: number;
  atkBonus: number;
  xpReward: number;
  lootText: string;
  lootItem?: keyof BeltStock | 'cellar_key' | 'antimony' | 'forbidden_folio';
  conditions: EnemyCondition[];
  intentIndex: number;
  intents: EnemyIntent[];
  defeated: boolean;
}

export interface TileNote {
  title: string;
  body: string;
  latin?: string;
  facility?: FacilityId;
}

export interface TileLoot {
  id: string;
  label: string;
  item: keyof BeltStock | 'cellar_key' | 'antimony' | 'forbidden_folio' | 'grose';
  amount: number;
  collected: boolean;
}

export interface DungeonTile {
  kind: TileKind;
  facility?: FacilityId;
  wallFacility?: {face:Direction;facility:FacilityId};
  note?: TileNote;
  loot?: TileLoot;
  lockDc?: number;
  secretDc?: number;
  chalkMark?: boolean;
  procedural?: boolean;
}

export interface FloorMap {
  id: FloorId;
  name: string;
  subtitle: string;
  era: string;
  isOutdoors: boolean;
  width: number;
  height: number;
  tiles: DungeonTile[][];
  explored: boolean[][];
  entryFromAbove?: { x: number; y: number; dir: Direction };
  entryFromBelow?: { x: number; y: number; dir: Direction };
}

export interface BeltStock {
  torches: number;
  bandages: number;
  smokePellets: number;
  charcoal: number;
  lockpicks: number;
}

export interface PartyMember {
  id: 'player' | 'havel';
  name: string;
  role: string;
  level: 1 | 2 | 3;
  xp: number;
  nextLevelXp: number;
  hp: number;
  maxHp: number;
  ac: number;
  weaponName: string;
  stats: {
    sil: number; // Strength mod
    obr: number; // Dexterity mod
    odo: number; // Constitution mod
    duv: number; // Wits / Perception mod
    vul: number; // Will / Resolve mod
  };
  guarding: boolean;
}

export interface LogEntry {
  id: number;
  kind: 'narrative' | 'roll' | 'combat' | 'combo' | 'warning' | 'loot';
  text: string;
  rollBadge?: string;
}

export interface CombatEventFX {
  id: number;
  target: 'enemy' | 'player' | 'havel';
  text: string;
  tone: 'hit' | 'crit' | 'miss' | 'heal' | 'combo' | 'fear';
  shake: number;
  hitFlash: boolean;
}

export type GameMode = 'title' | 'playing' | 'paused' | 'gameover';

export type EndOutcome = 'victory' | 'defeat' | 'retreat' | null;

export interface GameState {
  mode: GameMode;
  outcome: EndOutcome;
  seed: number;
  floor: FloorId;
  x: number;
  y: number;
  dir: Direction;
  steps: number;
  torchFuel: number; // 0..100
  calm: number; // 0..100 (Morale / Bázeň)
  hasKey: boolean;
  grose: number;
  antimonyFound: number;
  foliosFound: number;
  secretsFound: number;
  totalSecrets: number;
  monastery: MonasteryState;
  belt: BeltStock;
  party: {
    player: PartyMember;
    havel: PartyMember;
  };
  floors: Record<FloorId, FloorMap>;
  enemies: DungeonEnemy[];
  activeEnemyId: string | null;
  combatTurn: 'party' | 'enemy';
  actedThisRound: {
    player: boolean;
    havel: boolean;
  };
  activeInscription: TileNote | null;
  logs: LogEntry[];
  nextLogId: number;
  lastFx: CombatEventFX | null;
}
