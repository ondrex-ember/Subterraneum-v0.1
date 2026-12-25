import type { GearSlot, ItemId } from './itemCatalog';
import type { FacilityId, MonasteryState } from './monasteryData';

export type Direction = 0 | 1 | 2 | 3; // 0 = N, 1 = E, 2 = S, 3 = W

export type FloorId = -1 | 0 | 1 | 2; // -1 = Foculus/Coquina, 0 = Chronicon Surface, 1 = Cellar 1241, 2 = Flooded Crypt 1419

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

export type EnemyCondition =
  | 'unbalanced'
  | 'blinded'
  | 'bleeding'
  | 'guarded'
  | 'frightened'
  | 'exorcised';

export type EnemyIntentKind =
  | 'heavy'
  | 'quick'
  | 'drain_light'
  | 'howl'
  | 'curse'
  | 'flee'
  | 'surrender';

export type EnemyMoraleState = 'steady' | 'shaken' | 'fleeing' | 'surrendering';

export type EnemyDamageTrait = 'steel' | 'silver' | 'fire' | 'sacred';

export type EnemyArchetype = 'beast' | 'humanoid' | 'undead';

export interface DndAbilityScores {
  sil: number; // Strength (1-20)
  obr: number; // Dexterity (1-20)
  odo: number; // Constitution (1-20)
  int: number; // Intelligence (0-20)
  mou: number; // Wisdom (1-20)
  cha: number; // Charisma (1-20)
}

export interface EnemyDndProfile {
  archetype: EnemyArchetype;
  abilities: DndAbilityScores;
  moraleDc: number;
  fleeHpRatio: number;
  resistances: EnemyDamageTrait[];
  vulnerabilities: EnemyDamageTrait[];
  traitLabel?: string;
}

export interface EnemyIntent {
  kind: EnemyIntentKind;
  label: string;
  damageRange: [number, number];
  detail: string;
  lightDrain?: number;
  calmLoss?: number;
  saveDc?: number;
  empowersNextAttack?: boolean;
  disruptable?: boolean;
  cloudsVision?: boolean;
  targetsWeakest?: boolean;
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
  loot: LootEntry[];
  conditions: EnemyCondition[];
  conditionDurations?: Partial<Record<EnemyCondition, number>>;
  empoweredNextAttack?: boolean;
  intentIndex: number;
  intents: EnemyIntent[];
  defeated: boolean;
  dnd: EnemyDndProfile;
  moraleState: EnemyMoraleState;
  fled?: boolean;
  spared?: boolean;
  aiTurns?: number;
  lastActionWasAttack?: boolean;
  /** Stands between the party and the sealed gate. Victory needs every guardian beaten. */
  guardian?: true;
  overrideIntent?: EnemyIntent | null;
}

export type ContainerIconKind = 'corpse' | 'dropped_pack' | 'ash_pile';

export interface LootEntry {
  item: ItemId | 'grose';
  amount: number;
}

export interface ContainerItem {
  id: string;
  item: ItemId | 'grose' | 'dust';
  amount: number;
  /** Only for dust: what the worthless rest is. */
  label?: string;
}

export interface WorldContainer {
  id: string;
  kind: ContainerIconKind;
  label: string;
  subtitle: string;
  floor: FloorId;
  x: number;
  y: number;
  items: ContainerItem[];
  looted: boolean;
  sourceEnemyId?: string;
}

export interface CombatInitiativeState {
  round: number;
  partyRoll: number;
  enemyRoll: number;
  order: ('party' | 'enemy')[];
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
  items: LootEntry[];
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

export interface MemberStats {
  sil: number; // Strength mod
  obr: number; // Dexterity mod
  odo: number; // Constitution mod
  duv: number; // Wits / Intelligence mod
  vul: number; // Will / Wisdom mod
  cha: number; // Charisma mod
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
  /** The member's own AC and stats, without gear. Levels raise these. */
  base: { ac: number; stats: MemberStats };
  /** Derived by refreshMember(): base + worn gear. Never write directly. */
  ac: number;
  stats: MemberStats;
  gear: Record<GearSlot, ItemId | null>;
  guarding: boolean;
}

/** Death saves of the fallen Havel. Three successes = out of danger until the fight ends. */
export interface DeathSaves {
  successes: number;
  failures: number;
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
  stateVersion: number;
  /** One run = one ID. A result is handed over under it, so it cannot count twice. */
  expeditionId: string;
  /** Carried at the start (bag + gear). The result reports only the difference. */
  startedWith: { items: Partial<Record<ItemId, number>>; grose: number };
  mode: GameMode;
  outcome: EndOutcome;
  seed: number;
  rngState: number;
  floor: FloorId;
  x: number;
  y: number;
  dir: Direction;
  steps: number;
  torchFuel: number; // 0..100
  calm: number; // 0..100 (Morale / Bázeň)
  visionCloudedTurns: number;
  grose: number;
  secretsFound: number;
  totalSecrets: number;
  monastery: MonasteryState;
  /** Shared bag of the party. The only place where carried items are counted. */
  bag: Partial<Record<ItemId, number>>;
  /** What the Scribe has at hand in a fight. */
  quick: (ItemId | null)[];
  deathSaves: DeathSaves | null;
  /** Set by every defeat: days Havel spends in the Infirmarium. */
  injuryDays: number;
  party: {
    player: PartyMember;
    havel: PartyMember;
  };
  floors: Record<FloorId, FloorMap>;
  enemies: DungeonEnemy[];
  containers: WorldContainer[];
  activeContainerId: string | null;
  activeEnemyId: string | null;
  initiative: CombatInitiativeState | null;
  combatTurn: 'party' | 'enemy';
  actedThisRound: {
    player: boolean;
    havel: boolean;
  };
  activeInscription: TileNote | null;
  logs: LogEntry[];
  nextLogId: number;
  lastFx: CombatEventFX | null;
  recentFx: CombatEventFX[];
}
