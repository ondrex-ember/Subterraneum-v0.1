import type { SilvaTile } from './silvaData';
import type { EnemyCrate } from './enemyCrates';
import type {FriendlyCat} from './friendlyCat';
import type {CatBond} from './catBond';
import type {TorchItemId} from './torchSystem';
import type { GearSlot, ItemId } from './itemCatalog';
import type { FacilityId, MonasteryState } from './monasteryData';

export type Direction = 0 | 1 | 2 | 3; // 0 = N, 1 = E, 2 = S, 3 = W

// -1 = Foculus/Coquina, 0 = Chronicon Surface, 1 = Cellar 1241, 2 = Flooded Crypt 1419,
// 3 = reserved for procedural infinite cave (CAVE_FLOOR), other integers = authored static floors.
export type FloorId = number;

export type LocationId = FloorId;

export type CaveFire={x:number;y:number;stage:'fire'|'hearth'|'camp';burnUntil:number};

export interface WorldState {
  seed:number; generatorVersion:number; breached:boolean;
  /** The rite before the statue was done; the portal to Subterra stands open. */
  devoted?:boolean;
  changes:Record<string,Record<number,Partial<DungeonTile>>>;
  explored:Record<string,string>;
  defeated:string[];
  /** Successful cave movement, independent of UI time and RNG. */
  forageClock?:number;
  /** Player-built, persistent fires; absolute deadline in cave movement ticks. */
  fires?:Record<string,CaveFire>;
  /** Sparse exploration positions, independent of generator version and combat RNG. */
  roaming?:Record<string,EnemyRoamDelta>;
  /** The party has been up since: the next descent opens another world, see worlds.ts. */
  left?:true;
  /** The sky over Olomouc when this world opened. */
  omen?:import('./world/recipe').Omen;
  /** Where the cave's dead lie, newest last; see remains.ts. */
  remains?:CaveRemains[];
}

export interface CaveRemains { id:string; sprite:EnemySpriteId; x:number; y:number; yaw?:number; look?:EnemyLook; }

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
  | 'cave_pit'
  | 'cave_pool'
  | 'cave_rock'
  | 'gas'
  | 'shrine'
  | 'sealed_deep'
  | 'breachable_wall'
  | 'breach'
  | 'breach_return'
  | 'fixture'
  | 'monastery_up'
  | 'monastery_down'
  | 'foculus_up';

export type AnimalEnemySpriteId = 'giant_rat' | 'giant_snake' | 'giant_toad';
export type SpiderSpriteId = 'spider_mother'|'spiderling';
export interface SpiderBrood { id:string; homeX:number; homeY:number; x0:number; y0:number; }
/** Looks that share the rules of another species. In the cave they come by themselves. */
export type EnemyLook = 'miner'|'cave_dog'|'miner_wraith'|'fire_guardian_olda';
export type EnemySpriteId = SpiderSpriteId | 'smuggler' | 'wolf' | 'wraith' | 'fire_guardian' | 'stone_giant' | 'giant_fly' | 'bat' | 'giant_bat' | 'jackdaw' | 'giant_jackdaw' | AnimalEnemySpriteId;
export const isAnimalEnemy = (sprite: EnemySpriteId): sprite is AnimalEnemySpriteId => sprite==='giant_rat'||sprite==='giant_snake'||sprite==='giant_toad';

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

export interface EnemyInvestigation { x:number; y:number; remaining:number; }
export type AwarenessLevel='unaware'|'suspicious'|'alerted';
export interface EnemyAwareness {
  level:AwarenessLevel; facing:Direction;
  /** Remaining warning turns, unseen turns and last sensed point. */
  warning:number; lost:number; last?:{x:number;y:number};
}
export interface EnemyAid {x:number;y:number;remaining:number;}
export interface EnemyRoamMemory {
  investigation?:EnemyInvestigation; awareness?:EnemyAwareness;
  aid?:EnemyAid; calledForAid?:true;
  retreat?:{x:number;y:number}; retreatWound?:true; rangedWound?:true; spiderAngry?:true; giantProvoked?:true; wingedProvoked?:true;
}
export interface EnemyRoam extends EnemyRoamMemory { homeX:number; homeY:number; }
export interface EnemyRoamDelta extends EnemyRoamMemory { x:number; y:number; hp?:number; }

export interface DungeonEnemy {
  id: string;
  name: string;
  subtitle: string;
  sprite: EnemySpriteId;
  look?: EnemyLook;
  floor: LocationId;
  x: number;
  y: number;
  hp: number;
  maxHp: number;
  ac: number;
  atkBonus: number;
  xpReward: number;
  guardian?: true; // compatible with the 7092834 objective marker
  guardsObjective?: 'carbunculus';
  loot: LootEntry[];
  conditions: EnemyCondition[];
  conditionDurations?: Partial<Record<EnemyCondition, number>>;
  empoweredNextAttack?: boolean;
  /** A thrown stone to the head: the next telegraphed heavy blow lands at half. Cleared by the enemy turn. */
  stoneDazed?: boolean;
  intentIndex: number;
  intents: EnemyIntent[];
  defeated: boolean;
  dnd: EnemyDndProfile;
  moraleState: EnemyMoraleState;
  fled?: boolean;
  spared?: boolean;
  aiTurns?: number;
  lastActionWasAttack?: boolean;
  overrideIntent?: EnemyIntent | null;
  /** Optional for existing saves. Home is captured before the first exploration move. */
  roam?: EnemyRoam;
  /** Held behind a grate until it opens, see isCaged(). */
  caged?: true;
  /** Gives no experience and leaves nothing behind. */
  training?: true;
  spiderBrood?: SpiderBrood;
  /** Which way the body lies, radians; set when it is killed. */
  fallYaw?: number;
}

export type ContainerIconKind = 'corpse' | 'dropped_pack' | 'ash_pile' | 'cocoon' | 'web';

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
  floor: LocationId;
  x: number;
  y: number;
  items: ContainerItem[];
  looted: boolean;
  sourceEnemyId?: string;
  /** Optional species-specific cutout for new generated beast corpses. */
  corpseSprite?: 'giant_rat'|'giant_snake'|'giant_toad'|'wolf';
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
  /** Opens the book of creatures instead of a plaque. */
  book?: 'bestiary';
  /** A well: the plaque offers to fill the waterskin, the garden one also to climb down. */
  well?: 'garden' | 'yard';
  facility?: FacilityId;
  /** The sealed gate: the plaque offers the short way home. */
  shortcut?: 'foculus';
  /** A step of a quest that asks for a decision: the plaque offers its choices. */
  quest?: string;
}

export interface TileLoot {
  id: string;
  label: string;
  items: LootEntry[];
  collected: boolean;
}

export interface TilePortal {
  targetFloor: FloorId;
  targetX: number;
  targetY: number;
  targetDir?: Direction;
  label?: string;
  narrative?: string;
}

export interface FloorRoomZone {
  id: string;
  name: string;
  subtitle?: string;
  color: string;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

export type FloorVisualTheme = 'cellar' | 'crypt' | 'outdoors';

export interface DungeonTile {
  kind: TileKind;
  silva?: SilvaTile;
  facility?: FacilityId;
  wallFacility?: {face:Direction;facility:FacilityId};
  /** Additional stations on other faces of a corner square, without making it solid. */
  wallFacilities?: {face:Direction;facility:FacilityId}[];
  /** Abbey grounds: what lies on this square, for the eye only. */
  yard?: 'path'|'grass'|'bed'|'hedge'|'walk'|'scrub'|'wild'|'tree'|'trail'|'bank'|'pond';
  /** A gate in the abbey wall. People pass it when it is open, beasts never do. */
  gate?: true;
  /** Abbey grounds: the building that stands or is being built here, see precinctData. */
  site?: string;
  note?: TileNote;
  loot?: TileLoot;
  portal?: TilePortal;
  lockDc?: number;
  /** Opens with this key only, not by force and not with a picklock. Without it any grate takes the cellar key. */
  lockKey?: ItemId;
  /** A loose brick in this wall. What lies behind it is `loot`; nothing but its look gives it away. */
  looseBrick?: true;
  /** A hole by the floor of this wall, from one side to the other. Only the cat gets through. */
  catHole?: true;
  /** A grate held by a bar from inside: no key, no picklock, no force. A lever lifts it. */
  barred?: true;
  /** The side of a barred grate from which the bar can be lifted by hand (0 N, 1 E, 2 S, 3 W). */
  barFrom?: Direction;
  /** A lever low on the wall, moved by the cat: "x,y" of the barred grate it opens. */
  catLever?: string;
  /** A lantern hangs here and never goes out. */
  lamp?: true;
  /** Opened once, then closed without locking. Uses existing grate geometry. */
  doorUnlocked?:true;
  secretDc?: number;
  chalkMark?: boolean;
  /** One gathered natural source at this generated tile; never counts as stockroom loot. */
  forageTaken?: true;
  forageReadyAt?:number;
  procedural?: boolean;
}

export interface FloorMap {
  /** Optional authored Cella arrangement; omitted from unedited maps. */
  cellaLayout?: import("./cellaLayout").CellaLayout;
  /** Things of the Cella that are not there, by their names in cellaFeatures.ts. Set from the list, never kept. */
  cellaHidden?: string[];
  id: FloorId;
  /** Grounds only: changes with the squares painted in the editor, so that kept pictures are drawn again. */
  revision?: string;
  name: string;
  subtitle: string;
  era: string;
  isOutdoors: boolean;
  visualTheme?: FloorVisualTheme;
  width: number;
  height: number;
  tiles: DungeonTile[][];
  explored: boolean[][];
  entryFromAbove?: { x: number; y: number; dir: Direction };
  entryFromBelow?: { x: number; y: number; dir: Direction };
  rooms?: FloorRoomZone[];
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
  /** Lines about quests are filtered apart in the chronicle. */
  topic?: 'quest';
  /** The line tells of a wound; the number of health points lost, 0 when another line carries it. */
  hurt?: number;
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

export type EndOutcome = 'victory' | 'defeat' | 'retreat' | 'returned' | null;

/** Optional for saves from Castra and earlier. */
export interface SurvivalState {hunger:number;fatigue:number;starvationTicks:number;thirst?:number;parched?:number}
/** The sips in the waterskin by what was done to them; together at most three. */
export interface Waterskin {raw:number;boiled:number;holy:number}

export interface GameState {
  /** Degree of the Aranea formula; absent is the first. The second opens the broodmother (docs/ARANEA.md). */
  aranea?: 2;
  /** How the party is walking; absent in older saves, which means walking. */
  gait?: import('./gait').Gait;
  stateVersion: number;
  mode: GameMode;
  outcome: EndOutcome;
  seed: number;
  rngState: number;
  world: WorldState;
  /** Worlds behind the Průlom the party is not in, newest first. Shared between copies, never written into. */
  worlds?:import('./worlds').KeptWorld[];
  /** The present world is held on file. */
  worldHeld?:true;
  /** How many worlds this expedition has opened. */
  worldsOpened?:number;
  /** Today's sky over Olomouc, told by the screen; it leans on the draw of the next world. */
  omen?:import('./world/recipe').Omen;
  /** What the deep has given on this real day, in all worlds together. Absent in older saves. */
  spoils?:{day:string;loot:number;foes:number};
  breachAttempts:number;
  objectiveReached:boolean;
  expeditionStarted:boolean;
  /** Set out from the desk in the Cella (for testing): the Journal offers the way straight back. */
  fromDesk?:boolean;
  /** On a visit to the movement yard on the garth; it ends with the way back to the desk. */
  yard?:boolean;
  expeditionId?:string;
  /** Cave quests; absent until the party first turns to them. */
  quests?:import('./quests/questTypes').QuestState;
  /** What the party has come to know; absent in older saves. */
  journal?:import('./journalStore').JournalState;
  startedWith?: {items:Partial<Record<ItemId,number>>;grose:number};
  /** Pieces taken from the cabinets in the Cella and not yet given back. Absent in older saves. */
  borrowed?: Partial<Record<ItemId,number>>;
  launch?: {ticketId:string; companionId:string; metallurgiaRara:boolean; /** Scriptorium counts XP; below it only adds up. */ xpAtHome?:true};
  floor: LocationId;
  x: number;
  y: number;
  dir: Direction;
  steps: number;
  torchFuel: number; // effective lit percentage 0..100
  torchKind?:TorchItemId;
  torchReserve?:number; // fuel preserved while extinguished
  calm: number; // 0..100 (Morale / Bázeň)
  /** Party hunger/fatigue, active only in dynamic Subterra. */
  survival?:SurvivalState;
  visionCloudedTurns: number;
  /** Short-lived exploration smoke, separate from the combat condition. */
  explorationSmoke?:{floor:LocationId;x:number;y:number;remaining:number};
  grose: number;
  secretsFound: number;
  totalSecrets: number;
  monastery: MonasteryState;
  /** Optional, independent friendly entity; old saves default to Foculus. */
  friendlyCat?: FriendlyCat;
  /** Her level, whisper and pocket; installed by homeKeep.ts or by a linked launch. */
  catBond?: CatBond;
  /** Shared bag of the party. The only place where carried items are counted. */
  bag: Partial<Record<ItemId, number>>;
  /** What the Scribe has at hand in a fight. */
  quick: (ItemId | null)[];
  deathSaves: DeathSaves | null;
  /** Set by defeat: days the mercenary spends in the Infirmarium. */
  injuryDays: number;
  party: {
    player: PartyMember;
    havel: PartyMember;
  };
  floors: Record<FloorId, FloorMap>;
  enemies: DungeonEnemy[];
  containers: WorldContainer[];
  crates?: EnemyCrate[];
  activeContainerId: string | null;
  activeEnemyId: string | null;
  /** Optional exploration-only ranged tool and currently visible opponent. */
  slingReady?: true;
  rangedEnemyId?: string;
  initiative: CombatInitiativeState | null;
  combatTurn: 'party' | 'enemy';
  actedThisRound: {
    player: boolean;
    havel: boolean;
  };
  /** Missing = the skin is empty. */
  water?: Waterskin;
  /** Steps left of the light of Lux. */
  lux?: number;
  /** Water frozen by Glacies, and for how many steps it stays so. */
  ice?: {floor:number;cells:string[];left:number};
  /** Sluices and levels of the fish ponds; absent = all shut and full. */
  ponds?: import('./ponds').PondState;
  /** Winter holds the full ponds under ice. Set from the season while the game runs. */
  frost?: boolean;
  /** Under water: seconds of breath left. Absent = at the surface. */
  dive?: {air: number};
  /** A level over the same squares (world/caveLevels.ts): the pit and the overhang past the Průlom, and the stairs
   * and floors of the church's tower (churchTower.ts). */
  relief?: 'pit'|'top'|'loft'|'triforium'|'krov'|'campanile'|'specula'|'turris'|'turris_alta'|'turris_tri'|'turris_krov'|'scala';
  /** Metres of the path of a tower stair, while the party stands on it. */
  climb?: number;
  /** Finds already brought up from the bottom of the ponds. */
  sunk?: string[];
  /** Things a jackdaw's beak has moved (game/beakThings.ts): where one was let go, or null once it is collected. */
  beak?: Record<string,import('./beakThings').BeakPlace|null>;
  /** Stones thrown by hand that lie where they fell, and natural ones picked up, with the step at which each
   * lies there again (game/looseStones.ts). */
  stones?: import('./looseStones').ThrownStone[];
  stonesTaken?: Record<string,number>;
  /** Fallen trunks and fungi taken from, with the step at which each gives again (game/woodcutting.ts). */
  woodcut?: Record<string,number>;
  /** Stones of the Scribe's that have struck a foe; the art of throwing grows with them (stoneOdds.ts). */
  stoneHits?: number;
  activeInscription: TileNote | null;
  logs: LogEntry[];
  nextLogId: number;
  lastFx: CombatEventFX | null;
  recentFx: CombatEventFX[];
}

// Runtime-only directional melee contract shared with the imported combat/visual modules.
// These fields do not enter GameState or saved expeditions.
export type WeaponId = 'pilgrim_staff' | 'dagger' | 'iron_flail' | 'silvered_sword' | 'axe' | 'halberd' | 'sling';
export type MeleeAttackMode = 'thrust' | 'overhead' | 'slash_left' | 'slash_right' | 'underhand';
export interface MeleeImpactEvent {
  id: number;
  kind: 'flesh' | 'crit' | 'wall' | 'parry';
  x: number;
  y: number;
  z: number;
  age: number;
  duration: number;
}
export interface WeaponDef {
  id: WeaponId;
  name: string;
  role: string;
  damageDie: number;
  damageBonus: number;
  damageType: EnemyDamageTrait;
  reach: number;
  windupSec: number;
  activeSec: number;
  recoverySec: number;
  knockback: number;
  twoHanded?: boolean;
  ranged?: boolean;
  tripsEnemy?: boolean;
  key: string;
}
