import {getMeleeTimings, isFlowCombo, MELEE_MODE_SPECS, type MeleeTimings} from './meleeCombat';
import {directionMode, meleeWeapon, meleeReachTiles, hasMeleeShield, canWeaponParry} from './meleeAdapter';
import type {MeleeAttackMode, MeleeImpactEvent, WeaponId} from './types';
import {FLY_HOMES} from './cellaFly';
import {ARANEA_DUMMY_ID,FRIEND_IDS,isCellaFriend} from './cellaSpider';
import {dormantWinged} from "./winged";
import {isStoneGiant,isDormantStoneGiant,GIANT_WAKE_SECONDS,GIANT_RADIUS_TILES} from './stoneGiant';
/**
 * Ultima Underworld II-Inspired Real-Time 3D D&D 5e Combat Simulation
 * Pure TypeScript spatial AI, melee charge/stance geometry, active parry/dodge physics,
 * and enemy wind-up state machine. Zero React/DOM/Three.js dependencies.
 */

import { onLevel } from './world/caveLevels';
import {
  getEnemyCurrentIntent,
  getTileAt,
  RealtimeMeleeTarget,
  RealtimeScribeActionId,
  RealtimeStrikeStyle,
} from './engine';
import { collidesAt, FREE_PLAYER_RADIUS, normalizeAngle } from './freeLook';
import { isCaged } from './enemyCrates';
import { itemDef } from './itemCatalog';
import { Gait, HEAR, hearRadius, SNEAK_SIGHT } from './gait';
import { intoCrack } from './cracks';
import { heardDistance, followsNoise, routeStep, ENEMY_ROAM } from './enemyRoaming';
import { isIced } from './spells';
import { DungeonEnemy, EnemyCondition, GameState } from './types';
import { DIVE_DRAIN, SWIM_DRAIN, swimming } from './swim';

export type EnemyAiState =
  | 'idle'
  | 'chase'
  | 'orbit'
  | 'windup'
  | 'strike'
  | 'recover'
  | 'staggered'
  | 'fleeing'
  | 'surrendering';

export interface RealtimeEnemyActor {
  anchored?:boolean; giantAwake?:boolean; giantWakeLeft?:number;
  /** A friend the picture takes about her room (flyPet.ts): the fight leaves her where she is. `wy` is her height, m. */
  roams?:boolean; wy?:number;
  id: string;
  floor: number;
  /** Continuous tile-space coordinates (tile center = x + 0.5, y + 0.5) */
  wx: number;
  wz: number;
  vx: number;
  vz: number;
  radius: number;
  facingYaw: number;
  aiState: EnemyAiState;
  stateTimer: number;
  stateDuration: number;
  windupProgress: number; // 0..1 while in 'windup'
  lungeAmount: number;    // 0..1 forward strike lunge
  hitRecoil: number;      // 0..1 recoil flash on hit
  orbitDir: -1 | 1;
  bleedTimer: number;
  fleeTimer: number;
  conditionTimers: Partial<Record<EnemyCondition, number>>;
  /** Seconds left of moving and striking at half speed. */
  slowTimer: number;
  /** Where a noise drew it (a square) and for how many more seconds it looks; only while it knows of nobody. */
  lure?: { x: number; y: number; left: number };
}

export interface RealtimePlayerCombat {
  style: MeleeAttackMode;
  charging: boolean;
  chargeTime: number;
  chargeRatio: number; // 0..1
  swingPhase: 'idle' | 'windup' | 'swing' | 'recover';
  swingTimer: number;
  swingDuration: number;
  swingStyle: MeleeAttackMode;
  swingWeaponId: WeaponId;
  swingEquipped: GameState['party']['havel']['gear']['weapon'];
  swingElapsed: number;
  swingTimings: MeleeTimings;
  comboCount: number;
  comboWindow: number;
  lastMeleeMode: MeleeAttackMode | null;
  recoil: number;
  meleeKick: [number, number, number];
  strikeSerial: number;
  swingCharge: number;
  swingHitFired: boolean;
  blocking: boolean;
  blockHeldTime: number;
  blockAnim: number; // 0..1 smoothed shield raise
  parryFlash: number; // 0..1 bright parry feedback
  stamina: number;
  maxStamina: number;
  dodgeTimer: number;
  dodgeCooldown: number;
  /** Seconds until the sling is loaded again. */
  slingReload: number;
  dodgeDirX: number;
  dodgeDirY: number;
  scribeCooldowns: Record<RealtimeScribeActionId, number>;
  deathSaveTimer: number;
}

export interface RealtimeCombatRuntime {
  floor: number;
  seed: number;
  player: RealtimePlayerCombat;
  enemies: Map<string, RealtimeEnemyActor>;
  meleeImpacts: MeleeImpactEvent[];
  nextMeleeImpactId: number;
  possessedEnemyId?: string;
  /** Bound in a broodmother's web: stands, does nothing (araneaWeb.ts). */
  webbed?: Map<string, import('./araneaWeb').Web>;
  focusedEnemyId: string | null;
  combatActive: boolean;
  tacticalPaused: boolean;
  /** The great cat standing in a passage: nobody walks through her square and those she holds fight her instead of the party. */
  guard: { x: number; y: number; held: string[] } | null;
  /** Tiles by which a creature that does not hunt yet notices the party later. */
  stealth: number;
  /** The party's pace, set by the view each frame. */
  gait: Gait;
  /** Seconds for which the thud of a landing can still be heard. */
  landing: number;
}

export interface StrikeStyleSpec {
  id: RealtimeStrikeStyle;
  label: string;
  short: string;
  hint: string;
  chargeSeconds: number;
  reachTiles: number;
  halfConeRad: number;
  swingDuration: number;
  recoverDuration: number;
  staminaBase: number;
  maxTargetsAtFullCharge: number;
}

export const STRIKE_SPECS: Record<RealtimeStrikeStyle, StrikeStyleSpec> = {
  slash: {
    id: 'slash',
    label: 'Sek',
    short: 'SEK',
    hint: 'Široký oblouk · plný rozmach zasáhne až 2 cíle',
    chargeSeconds: 0.72,
    reachTiles: 1.54,
    halfConeRad: (56 * Math.PI) / 180,
    swingDuration: 0.24,
    recoverDuration: 0.26,
    staminaBase: 14,
    maxTargetsAtFullCharge: 2,
  },
  bash: {
    id: 'bash',
    label: 'Drtivý úder',
    short: 'DRTIVÝ',
    hint: 'Silný rozmach · přeruší nápřah nepřítele a rozhodí ho',
    chargeSeconds: 0.92,
    reachTiles: 1.42,
    halfConeRad: (42 * Math.PI) / 180,
    swingDuration: 0.28,
    recoverDuration: 0.34,
    staminaBase: 20,
    maxTargetsAtFullCharge: 1,
  },
  thrust: {
    id: 'thrust',
    label: 'Bodnutí',
    short: 'BOD',
    hint: 'Dlouhý dosah · +2 zásah · 2× ze zálohy či do oslepeného',
    chargeSeconds: 0.58,
    reachTiles: 1.82,
    halfConeRad: (28 * Math.PI) / 180,
    swingDuration: 0.2,
    recoverDuration: 0.22,
    staminaBase: 12,
    maxTargetsAtFullCharge: 1,
  },
  ...Object.fromEntries((['slash_left','slash_right','overhead','underhand'] as const).map(mode => {
    const m=MELEE_MODE_SPECS[mode];
    return [mode, {id:mode, label:m.label, short:m.short, hint:m.hint,
      chargeSeconds:1/1.45, reachTiles:1.43*m.reachMul+.15, halfConeRad:Math.acos(m.arcMinDot),
      swingDuration:.24*m.activeMul, recoverDuration:.26*m.recoveryMul,
      staminaBase:mode==='overhead'?20:mode==='underhand'?12:14, maxTargetsAtFullCharge:m.maxTargets}];
  })) as Record<Exclude<MeleeAttackMode,'thrust'>,StrikeStyleSpec>,
};

export const SCRIBE_COOLDOWNS: Record<RealtimeScribeActionId, number> = {
  scribe_trip: 5.0,
  player_smoke: 6.5,
  player_bandage: 7.0,
  player_tonic: 7.0,
  player_torch: 3.0,
  spell_lux: 4.0,
  spell_musca: 5.0,
  spell_aranea: 5.0,
  spell_vespertilio: 5.0,
  spell_monedula: 5.0,
  spell_aqua: 6.0,
  spell_glacies: 7.0,
  player_tactic: 6.0,
};

export const PERFECT_PARRY_WINDOW_SEC = 0.30;
export const DODGE_DURATION_SEC = 0.22;
export const DODGE_COOLDOWN_SEC = 0.85;
export const DODGE_STAMINA_COST = 18;
export const DODGE_SPEED_TILES_PER_SEC = 4.6;

export interface EnemyArchetypeSpeed {
  moveSpeed: number;
  meleeRange: number;
  strikeReach: number;
  radius: number;
  detectRange: number;
}

export function getEnemyMobility(enemy: DungeonEnemy): EnemyArchetypeSpeed {
  switch (enemy.sprite) {
    case 'giant_fly':return {moveSpeed:2.05,meleeRange:.85,strikeReach:1.28,radius:.16,detectRange:1.8};
    case 'bat':case 'jackdaw':return {moveSpeed:2.05,meleeRange:0,strikeReach:0,radius:.11,detectRange:0};
    case 'giant_bat':return {moveSpeed:2.05*1.5,meleeRange:.85,strikeReach:1.25,radius:.26,detectRange:4};
    case 'giant_jackdaw':return {moveSpeed:2.05*1.7,meleeRange:.85,strikeReach:1.25,radius:.22,detectRange:4};
    case 'stone_giant':return {moveSpeed:0,meleeRange:1.75,strikeReach:2.05,radius:GIANT_RADIUS_TILES,detectRange:6.5};
    case 'wolf':
      return { moveSpeed: 1.55, meleeRange: 1.05, strikeReach: 1.55, radius: 0.31, detectRange: 6.8 };
    case 'giant_rat':
      return { moveSpeed: 1.42, meleeRange: 0.96, strikeReach: 1.4, radius: 0.26, detectRange: 5.8 };
    case 'giant_snake':
      return { moveSpeed: 1.24, meleeRange: 1.12, strikeReach: 1.62, radius: 0.27, detectRange: 5.4 };
    case 'giant_toad':
      return { moveSpeed: 1.02, meleeRange: 1.18, strikeReach: 1.68, radius: 0.34, detectRange: 5.6 };
    case 'wraith':
      return { moveSpeed: 1.18, meleeRange: 1.25, strikeReach: 1.72, radius: 0.31, detectRange: 6.6 };
    case 'fire_guardian':
      return { moveSpeed: 0.96, meleeRange: 1.22, strikeReach: 1.68, radius: 0.38, detectRange: 6.4 };
    case 'spider_mother':
      return { moveSpeed: 1.18, meleeRange: 1.2, strikeReach: 1.66, radius: 0.42, detectRange: 6.4 };
    case 'spiderling':
      return { moveSpeed: 1.66, meleeRange: 0.9, strikeReach: 1.36, radius: 0.24, detectRange: 6.2 };
    case 'smuggler':
    default:
      return { moveSpeed: 1.28, meleeRange: 1.08, strikeReach: 1.52, radius: 0.31, detectRange: 6.2 };
  }
}

export function getEnemyWindupDuration(enemy: DungeonEnemy): number {
  const intent = getEnemyCurrentIntent(enemy);
  if(isStoneGiant(enemy))return 1.48;
  if(enemy.sprite==='giant_fly')return intent.kind==='heavy'?.82:.48;
  let base = 0.84;
  if (intent.kind === 'quick') base = 0.62;
  else if (intent.kind === 'heavy') base = 1.08;
  else if (intent.kind === 'curse' || intent.kind === 'drain_light') base = 0.96;
  else if (intent.kind === 'howl') base = 0.85;
  if (enemy.conditions.includes('unbalanced') || enemy.conditions.includes('blinded')) {
    base *= 1.22;
  }
  return base;
}

export function createRealtimeCombatRuntime(state: GameState): RealtimeCombatRuntime {
  const rt: RealtimeCombatRuntime = {
    floor: state.floor,
    seed: state.seed,
    player: {
      style: 'slash_right',
      charging: false,
      chargeTime: 0,
      chargeRatio: 0,
      swingPhase: 'idle',
      swingTimer: 0,
      swingDuration: 0.24,
      swingStyle: 'slash_right',
      swingWeaponId: meleeWeapon(state).id,
      swingEquipped: state.party.havel.gear.weapon,
      swingElapsed: 0,
      swingTimings: getMeleeTimings(meleeWeapon(state),'slash_right'),
      comboCount: 0,
      comboWindow: 0,
      lastMeleeMode: null,
      recoil: 0,
      meleeKick: [0,0,0],
      strikeSerial: 0,
      swingCharge: 0,
      swingHitFired: false,
      blocking: false,
      blockHeldTime: 0,
      blockAnim: 0,
      parryFlash: 0,
      stamina: 100,
      maxStamina: 100,
      dodgeTimer: 0,
      dodgeCooldown: 0,
      slingReload: 0,
      dodgeDirX: 0,
      dodgeDirY: 0,
      scribeCooldowns: {
        scribe_trip: 0,
        player_smoke: 0,
        player_bandage: 0,
        player_tonic: 0,
        player_torch: 0,
        spell_lux: 0,
        spell_musca: 0,
        spell_aranea: 0,
        spell_vespertilio: 0,
        spell_monedula: 0,
        spell_aqua: 0,
        spell_glacies: 0,
        player_tactic: 0,
      },
      deathSaveTimer: 5.0,
    },
    enemies: new Map(),
    meleeImpacts: [],
    nextMeleeImpactId: 1,
    focusedEnemyId: null,
    combatActive: false,
    tacticalPaused: false,
    guard: null,
    stealth: 0,
    gait: 'walk',
    landing: 0,
  };
  syncEnemiesToRuntime(rt, state);
  return rt;
}

/** Ensures runtime enemy actors match living enemies on the current floor without teleporting existing actors. */
export function syncEnemiesToRuntime(rt: RealtimeCombatRuntime, state: GameState): void {
  if (rt.floor !== state.floor || rt.seed !== state.seed) {
    rt.floor = state.floor;
    rt.seed = state.seed;
    rt.enemies.clear();
    delete rt.possessedEnemyId;
    delete rt.webbed;
    rt.focusedEnemyId = null;
    rt.combatActive = false;
    rt.guard = null;
    rt.stealth = 0;
    rt.gait = 'walk';
    rt.landing = 0;
    cancelMelee(rt);
    rt.player.comboCount=0; rt.player.comboWindow=0; rt.player.lastMeleeMode=null;
    rt.player.meleeKick=[0,0,0]; rt.player.recoil=0;
    rt.meleeImpacts.length=0;
  }

  const aliveIds = new Set<string>();
  for (const e of state.enemies) {
    if (e.defeated || e.floor !== state.floor || e.hp <= 0) continue;
    aliveIds.add(e.id);
    const existing = rt.enemies.get(e.id);
    if (!existing) {
      const mob = getEnemyMobility(e);
      rt.enemies.set(e.id, {
        id: e.id,
        floor: e.floor,
        wx: e.x + 0.5,
        wz: e.y + 0.5,
        vx: 0,
        vz: 0,
        radius: mob.radius,
        anchored:isStoneGiant(e),giantAwake:isStoneGiant(e)&&!!e.roam?.giantProvoked,
        facingYaw: 0,
        aiState: e.moraleState === 'surrendering' ? 'surrendering' : e.moraleState === 'fleeing' ? 'fleeing' : 'idle',
        stateTimer: 0,
        stateDuration: 0.6,
        windupProgress: 0,
        lungeAmount: 0,
        hitRecoil: 0,
        orbitDir: e.id.charCodeAt(0) % 2 === 0 ? 1 : -1,
        bleedTimer: 3.0,
        fleeTimer: 0,
        conditionTimers: {},
        slowTimer: 0,
      });
    } else {
      // Sync newly applied conditions so they get real-time expiration timers
      for (const cond of e.conditions) {
        if (cond === 'exorcised' || cond === 'guarded') continue;
        if (existing.conditionTimers[cond] === undefined) {
          existing.conditionTimers[cond] =
            cond === 'blinded' ? 6.5 : cond === 'bleeding' ? 9.5 : cond === 'frightened' ? 6.0 : 4.5;
        }
      }
      for (const key of Object.keys(existing.conditionTimers) as EnemyCondition[]) {
        if (!e.conditions.includes(key)) delete existing.conditionTimers[key];
      }
      if (e.moraleState === 'surrendering' && existing.aiState !== 'surrendering') {
        existing.aiState = 'surrendering';
        existing.windupProgress = 0;
      } else if (e.moraleState === 'fleeing' && existing.aiState !== 'fleeing' && existing.aiState !== 'surrendering') {
        existing.aiState = 'fleeing';
        existing.windupProgress = 0;
      }
    }
  }

  for (const id of rt.enemies.keys()) {
    if (!aliveIds.has(id)) rt.enemies.delete(id);
  }
}

/** Fast sampled line-of-sight check in continuous tile coordinates so strikes & vision never pass through walls. */
export function hasTileLineOfSight(
  x0: number,
  y0: number,
  x1: number,
  y1: number,
  isWalkable: (tx: number, ty: number) => boolean
): boolean {
  const dx = x1 - x0;
  const dy = y1 - y0;
  const dist = Math.hypot(dx, dy);
  if (dist < 0.05) return true;
  const steps = Math.max(2, Math.ceil(dist / 0.18));
  for (let i = 1; i < steps; i++) {
    const t = i / steps;
    const tx = Math.floor(x0 + dx * t);
    const ty = Math.floor(y0 + dy * t);
    if (!isWalkable(tx, ty)) return false;
  }
  return true;
}

/** Release transient input/pose when leaving a playable context. */
export function cancelMelee(rt: RealtimeCombatRuntime): void {
  const p=rt.player;
  p.charging=false; p.chargeTime=0; p.chargeRatio=0;
  p.swingPhase='idle'; p.swingTimer=0; p.swingElapsed=0; p.swingHitFired=false;
  p.blocking=false; p.blockHeldTime=0; p.blockAnim=0;
}
export function pushMeleeImpact(rt: RealtimeCombatRuntime, kind: MeleeImpactEvent['kind'],
  x:number,y:number,z:number,duration=.34): void {
  rt.meleeImpacts.push({id:rt.nextMeleeImpactId++,kind,x,y,z,age:0,duration});
  if(rt.meleeImpacts.length>8) rt.meleeImpacts.shift();
}

/** Begins charging Havel's current Ultima Underworld II strike style. */
export function startChargeAttack(rt: RealtimeCombatRuntime, state: GameState): boolean {
  // Nobody swings a blade while treading water
  if (state.mode !== 'playing' || state.party.havel.hp <= 0 || swimming(state)) return false;
  const p = rt.player;
  if (p.swingPhase !== 'idle' || p.charging || rt.tacticalPaused) return false;
  p.swingEquipped=state.party.havel.gear.weapon;
  const minStamina = Math.round(STRIKE_SPECS[p.style].staminaBase * 0.5);
  if (p.stamina < minStamina) return false;
  p.blocking = false;
  p.blockHeldTime = 0;
  p.charging = true;
  p.chargeTime = 0;
  p.chargeRatio = 0;
  return true;
}

/** Releases a charged strike and transitions into the active 3D weapon swing phase. */
export function releaseChargeAttack(rt: RealtimeCombatRuntime, state: GameState): boolean {
  const p = rt.player;
  if (!p.charging) return false;
  p.charging = false;
  if (state.mode !== 'playing' || state.party.havel.hp <= 0 || swimming(state) || rt.tacticalPaused || p.swingEquipped!==state.party.havel.gear.weapon) {
    p.chargeTime = 0;
    p.chargeRatio = 0;
    return false;
  }
  const spec = STRIKE_SPECS[p.style];
  const charge = p.chargeRatio >= .2 ? Math.min(1,p.chargeRatio) : 0;
  const staminaCost = Math.round(spec.staminaBase * (0.7 + charge * 0.55));
  p.stamina = Math.max(0, p.stamina - staminaCost);
  const weapon=meleeWeapon(state);
  p.swingPhase = 'windup';
  p.swingStyle = p.style;
  p.swingCharge = charge;
  p.swingWeaponId = weapon.id;
  p.swingElapsed = 0;
  p.swingTimings = getMeleeTimings(weapon,p.swingStyle,charge);
  p.comboCount = p.comboWindow>0 && isFlowCombo(p.lastMeleeMode,p.swingStyle) ? Math.min(4,p.comboCount+1) : 1;
  p.lastMeleeMode = p.swingStyle;
  p.comboWindow = p.swingTimings.totalSec+.65;
  p.swingDuration = p.swingTimings.windupSec;
  p.swingTimer = p.swingDuration;
  p.swingHitFired = false;
  p.chargeTime = 0;
  p.chargeRatio = 0;
  return true;
}

/** Toggles Havel's active 3D shield guard / timed parry window. */
export function setShieldBlock(rt: RealtimeCombatRuntime, state: GameState, active: boolean): void {
  const p = rt.player;
  const canGuard = hasMeleeShield(state) || canWeaponParry(state);
  if (!active || !canGuard || state.mode !== 'playing' || swimming(state)) {
    p.blocking = false;
    p.blockHeldTime = 0;
    return;
  }
  if (!p.blocking) {
    p.blocking = true;
    p.blockHeldTime = 0;
    // Raising shield cancels an un-released charge cleanly
    p.charging = false;
    p.chargeTime = 0;
    p.chargeRatio = 0;
  }
}

/** Initiates a quick-step sidestep/backstep dodge in 3D space. */
export function triggerDodgeStep(
  rt: RealtimeCombatRuntime,
  yaw: number,
  forward: number,
  strafe: number
): boolean {
  const p = rt.player;
  if (p.dodgeTimer > 0 || p.dodgeCooldown > 0 || p.stamina < DODGE_STAMINA_COST) return false;
  let f = forward;
  let s = strafe;
  // Default dodge if standing still: brisk backstep out of enemy reach!
  if (Math.abs(f) < 0.05 && Math.abs(s) < 0.05) {
    f = -1;
    s = 0;
  }
  const mag = Math.hypot(f, s) || 1;
  f /= mag;
  s /= mag;
  const fwdX = Math.cos(yaw);
  const fwdY = Math.sin(yaw);
  const rightX = -fwdY;
  const rightY = fwdX;
  p.dodgeDirX = fwdX * f + rightX * s;
  p.dodgeDirY = fwdY * f + rightY * s;
  p.dodgeTimer = DODGE_DURATION_SEC;
  p.dodgeCooldown = DODGE_COOLDOWN_SEC;
  p.stamina = Math.max(0, p.stamina - DODGE_STAMINA_COST);
  return true;
}

/** Selects enemies currently struck inside Havel's 3D directional melee reach & cone. */
export function findMeleeTargets(
  state: GameState,
  rt: RealtimeCombatRuntime,
  playerX: number,
  playerY: number,
  playerYaw: number,
  style: RealtimeStrikeStyle,
  chargeRatio: number,
  isWalkable: (tx: number, ty: number) => boolean
): RealtimeMeleeTarget[] {
  const spec = STRIKE_SPECS[style];
  const legacy=style==='slash'||style==='bash';
  const mode=MELEE_MODE_SPECS[directionMode(style)];
  const maxTargets = legacy ? (chargeRatio >= .65 ? spec.maxTargetsAtFullCharge : 1) : mode.maxTargets;
  const reach=legacy?spec.reachTiles:meleeReachTiles(state,directionMode(style));
  const candidates: Array<RealtimeMeleeTarget & { score: number }> = [];

  for (const actor of rt.enemies.values()) {
    const enemy = state.enemies.find((e) => e.id === actor.id && !e.defeated && e.floor === state.floor);
    if (actor.id===rt.possessedEnemyId || !enemy || isCellaFriend(enemy) || isCaged(state, enemy)) continue;
    const dx = actor.wx - playerX;
    const dy = actor.wz - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist > reach + actor.radius * (actor.anchored?1:0.5)) continue;
    const angleToEnemy = Math.atan2(dy, dx);
    const angleDiff = Math.abs(normalizeAngle(angleToEnemy - playerYaw));
    if (legacy ? angleDiff > spec.halfConeRad : Math.cos(angleDiff)<mode.arcMinDot) continue;
    if (!hasTileLineOfSight(playerX, playerY, actor.wx, actor.wz, isWalkable)) continue;

    // Flanking check: is player striking from side/behind enemy's current facing?
    const angleToPlayer = Math.atan2(playerY - actor.wz, playerX - actor.wx);
    const enemyFacingDiff = Math.abs(normalizeAngle(angleToPlayer - actor.facingYaw));
    const flanking = enemyFacingDiff > Math.PI * 0.58 || actor.aiState === 'staggered' || actor.aiState === 'recover';

    candidates.push({
      enemyId: actor.id,
      distance: dist,
      flanking,
      enemyWindingUp: actor.aiState === 'windup',
      score: legacy ? angleDiff * 1.4 + dist * .6 : dist*(1.28-Math.cos(angleDiff)),
    });
  }

  candidates.sort((a, b) => a.score - b.score);
  return candidates.slice(0, maxTargets).map(({ score: _score, ...rest }) => rest);
}

/** Picks the best enemy in front of the player (or nearest engaged enemy) for the Focus HUD & Scribe targeting. */
export function selectFocusedEnemy(
  state: GameState,
  rt: RealtimeCombatRuntime,
  playerX: number,
  playerY: number,
  playerYaw: number,
  isWalkable: (tx: number, ty: number) => boolean
): string | null {
  let bestId: string | null = null;
  let bestScore = Infinity;

  for (const actor of rt.enemies.values()) {
    const enemy = state.enemies.find((e) => e.id === actor.id && !e.defeated && e.floor === state.floor);
    if (actor.id===rt.possessedEnemyId || !enemy || isCellaFriend(enemy) || isCaged(state, enemy)) continue;
    const dx = actor.wx - playerX;
    const dy = actor.wz - playerY;
    const dist = Math.hypot(dx, dy);
    if (dist > 7.0) continue;
    if (!hasTileLineOfSight(playerX, playerY, actor.wx, actor.wz, isWalkable)) continue;
    const angleDiff = Math.abs(normalizeAngle(Math.atan2(dy, dx) - playerYaw));
    if (angleDiff > Math.PI * 0.55 && dist > 2.2) continue;
    const aggroBonus = actor.aiState !== 'idle' ? -0.7 : 0;
    const score = dist + angleDiff * 2.1 + aggroBonus;
    if (score < bestScore) {
      bestScore = score;
      bestId = actor.id;
    }
  }
  return bestId;
}

/** Applies knockback & stagger to a runtime enemy actor after taking a heavy hit, Bash interrupt, Parry, or Trip. */
export function staggerRuntimeEnemy(
  rt: RealtimeCombatRuntime,
  enemyId: string,
  playerX: number,
  playerY: number,
  durationSec: number,
  knockbackTiles: number,
  isWalkable: (tx: number, ty: number) => boolean
): void {
  const actor = rt.enemies.get(enemyId);
  if (!actor) return;
  actor.aiState = 'staggered';
  actor.stateTimer = durationSec;
  actor.stateDuration = durationSec;
  actor.windupProgress = 0;
  actor.lungeAmount = 0;
  actor.hitRecoil = 1;

  if (!actor.anchored&&knockbackTiles > 0.01) {
    const dx = actor.wx - playerX;
    const dz = actor.wz - playerY;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = actor.wx + (dx / dist) * knockbackTiles;
    const nz = actor.wz + (dz / dist) * knockbackTiles;
    if (!collidesAt(nx, actor.wz, actor.radius, isWalkable)) actor.wx = nx;
    if (!collidesAt(actor.wx, nz, actor.radius, isWalkable)) actor.wz = nz;
  }
}

/** Registers visual recoil & alerts an enemy struck by a hit (even without full stagger). */
export function registerEnemyHitFeedback(
  rt: RealtimeCombatRuntime,
  enemyId: string,
  playerX: number,
  playerY: number,
  knockbackTiles: number,
  isWalkable: (tx: number, ty: number) => boolean
): void {
  const actor = rt.enemies.get(enemyId);
  if (!actor) return;
  actor.hitRecoil = 1;
  if (actor.aiState === 'idle') {
    actor.aiState = 'chase';
  }
  if (!actor.anchored&&knockbackTiles > 0.01) {
    const dx = actor.wx - playerX;
    const dz = actor.wz - playerY;
    const dist = Math.hypot(dx, dz) || 1;
    const nx = actor.wx + (dx / dist) * knockbackTiles;
    const nz = actor.wz + (dz / dist) * knockbackTiles;
    if (!collidesAt(nx, actor.wz, actor.radius, isWalkable)) actor.wx = nx;
    if (!collidesAt(actor.wx, nz, actor.radius, isWalkable)) actor.wz = nz;
  }
}

/** Fitting the next stone and swinging it up again; in the step view a shot is a turn of its own. */
export const SLING_RELOAD_SEC = 2;

/** A stone to the head breaks a wind-up for this long; one to the legs halves the pace for so long. */
export const STONE_FLINCH_SEC = 0.8;
export const STONE_LAME_SEC = 3;

/** What a thrown stone does to the living figure: it always notices; the head breaks a wind-up, the legs slow. */
export function stoneOnActor(
  rt: RealtimeCombatRuntime,
  enemyId: string,
  zone: 'head' | 'body' | 'legs',
  playerX: number,
  playerY: number,
  isWalkable: (tx: number, ty: number) => boolean
): { interrupted: boolean; slowed: boolean } {
  const actor = rt.enemies.get(enemyId);
  if (!actor) return { interrupted: false, slowed: false };
  const interrupted = zone === 'head' && actor.aiState === 'windup';
  if (interrupted) staggerRuntimeEnemy(rt, enemyId, playerX, playerY, STONE_FLINCH_SEC, 0, isWalkable);
  else registerEnemyHitFeedback(rt, enemyId, playerX, playerY, 0, isWalkable);
  const slowed = zone === 'legs' && !actor.anchored;
  if (slowed) actor.slowTimer = Math.max(actor.slowTimer, STONE_LAME_SEC);
  return { interrupted, slowed };
}

export interface RealtimeCombatStepCallbacks {
  onGiantWindup?:(x:number,y:number)=>void;
  onPlayerSwingImpact: (style: RealtimeStrikeStyle, chargeRatio: number, targets: RealtimeMeleeTarget[]) => void;
  onEnemyStrikeImpact: (
    enemyId: string,
    defense: { blocking: boolean; perfectParry: boolean; dodged: boolean }
  ) => void;
  onEnemyBleed: (enemyId: string) => void;
  onConditionExpire: (enemyId: string, cond: EnemyCondition) => void;
  onEnemyFled: (enemyId: string) => void;
  onEnemyTileMoved: (enemyId: string, tx: number, ty: number) => void;
  onDeathSaveTick: () => void;
}

/** Seconds a creature spends going to a noise, how long it then stands looking, and the pace it walks at. */
export const LURE_SECONDS = 8;
const LURE_LOOK_SECONDS = 2.5;
const LURE_PACE = 0.6;
/** A stone has clattered down on the square `spot`: those who hunt nobody yet and hear it go to look.
 * Gives their ids. */
export function lureByNoise(rt: RealtimeCombatRuntime, state: GameState, spot: { x: number; y: number }): string[] {
  const drawn: string[] = [];
  for (const actor of rt.enemies.values()) {
    const enemy = state.enemies.find((e) => e.id === actor.id);
    if (actor.id===rt.possessedEnemyId || !enemy || rt.webbed?.has(actor.id) || actor.aiState !== 'idle' || !followsNoise(state, enemy)) continue;
    const from = { x: Math.floor(actor.wx), y: Math.floor(actor.wz) };
    if (heardDistance(state, from, spot, ENEMY_ROAM.stoneNoise) > ENEMY_ROAM.stoneNoise) continue;
    actor.lure = { x: spot.x, y: spot.y, left: LURE_SECONDS };
    drawn.push(actor.id);
  }
  return drawn;
}

/**
 * Advances one frame of the full 3D real-time combat simulation:
 * player charge/swing/parry/stamina/cooldowns + continuous 3D enemy AI, movement, telegraphs, and attacks.
 */
export function stepRealtimeCombat(
  rt: RealtimeCombatRuntime,
  state: GameState,
  playerX: number,
  playerY: number,
  playerYaw: number,
  rawDt: number,
  isWalkable: (tx: number, ty: number) => boolean,
  callbacks: RealtimeCombatStepCallbacks
): { dodgeDx: number; dodgeDy: number } {
  const dt = Math.min(Math.max(rawDt, 0), 0.06);
  syncEnemiesToRuntime(rt, state);

  if (state.mode !== 'playing' || rt.tacticalPaused || dt <= 0) {
    return { dodgeDx: 0, dodgeDy: 0 };
  }

  const p = rt.player;

  if (state.party.havel.hp<=0 || swimming(state) ||
      ((p.charging || p.swingPhase!=='idle') && p.swingEquipped!==state.party.havel.gear.weapon)) cancelMelee(rt);
  if (p.blocking && !(hasMeleeShield(state)||canWeaponParry(state))) setShieldBlock(rt,state,false);
  p.comboWindow=Math.max(0,p.comboWindow-dt);
  if(!p.comboWindow){p.comboCount=0;p.lastMeleeMode=null;}
  const decay=Math.exp(-dt*12);
  p.recoil*=decay;
  p.meleeKick=p.meleeKick.map(k=>k*decay) as [number,number,number];
  for(let i=rt.meleeImpacts.length-1;i>=0;i--){
    const impact=rt.meleeImpacts[i]; impact.age+=dt;
    if(impact.age>=impact.duration) rt.meleeImpacts.splice(i,1);
  }

  // 1. Cooldowns & timers
  for (const key of Object.keys(p.scribeCooldowns) as RealtimeScribeActionId[]) {
    if (p.scribeCooldowns[key] > 0) p.scribeCooldowns[key] = Math.max(0, p.scribeCooldowns[key] - dt);
  }
  if (p.dodgeCooldown > 0) p.dodgeCooldown = Math.max(0, p.dodgeCooldown - dt);
  if (p.slingReload > 0) p.slingReload = Math.max(0, p.slingReload - dt);
  if (p.parryFlash > 0) p.parryFlash = Math.max(0, p.parryFlash - dt * 3.2);

  // Dodge impulse displacement
  let dodgeDx = 0;
  let dodgeDy = 0;
  if (p.dodgeTimer > 0) {
    const step = Math.min(dt, p.dodgeTimer);
    p.dodgeTimer = Math.max(0, p.dodgeTimer - dt);
    dodgeDx = p.dodgeDirX * DODGE_SPEED_TILES_PER_SEC * step;
    dodgeDy = p.dodgeDirY * DODGE_SPEED_TILES_PER_SEC * step;
  }

  // 2. Shield block timing & smooth 3D shield raise
  if (p.blocking) {
    p.blockHeldTime += dt;
    p.blockAnim = Math.min(1, p.blockAnim + dt * 9.5);
  } else {
    p.blockHeldTime = 0;
    p.blockAnim = Math.max(0, p.blockAnim - dt * 8.0);
  }

  // 3. Stamina regeneration
  // The water gives nothing back; it only takes
  if (swimming(state)) {
    p.stamina = Math.max(0, p.stamina - (state.dive ? DIVE_DRAIN : SWIM_DRAIN) * dt);
    p.charging = false;
    p.blocking = false;
  } else {
    const regenRate = p.charging ? 0 : p.blocking ? 7 : p.swingPhase === 'idle' ? 27 : 8;
    p.stamina = Math.min(p.maxStamina, p.stamina + regenRate * dt);
  }

  // Donor's charge → windup → active → recovery; one impact per swing,
  // even when a frame crosses the exact active boundary.
  if(p.charging){
    p.chargeTime+=dt;
    p.chargeRatio=Math.min(1,p.chargeRatio+dt*1.45);
  }
  if(p.swingPhase!=='idle'){
    p.swingElapsed+=dt;
    const t=p.swingElapsed, timing=p.swingTimings;
    if(t>=timing.windupSec && !p.swingHitFired){
      p.swingHitFired=true;
      const spec=MELEE_MODE_SPECS[p.swingStyle], k=1+p.swingCharge*.45;
      p.meleeKick=[spec.cameraKick[0]*k,spec.cameraKick[1]*k,spec.cameraKick[2]*k];
      const targets=findMeleeTargets(state,rt,playerX,playerY,playerYaw,p.swingStyle,p.swingCharge,isWalkable);
      callbacks.onPlayerSwingImpact(p.swingStyle,p.swingCharge,targets);
    }
    if(t<timing.windupSec){
      p.swingPhase='windup';p.swingDuration=timing.windupSec;p.swingTimer=timing.windupSec-t;
    }else if(t<timing.windupSec+timing.activeSec){
      p.swingPhase='swing';p.swingDuration=timing.activeSec;p.swingTimer=timing.windupSec+timing.activeSec-t;
    }else if(t<timing.totalSec){
      p.swingPhase='recover';p.swingDuration=timing.recoverySec;p.swingTimer=timing.totalSec-t;
    }else{
      p.swingPhase='idle';p.swingTimer=0;p.swingElapsed=0;
    }
  }

  // 5. Real-time death saves if Havel is down
  if (state.party.havel.hp <= 0 && state.deathSaves) {
    p.deathSaveTimer -= dt;
    if (p.deathSaveTimer <= 0) {
      p.deathSaveTimer = 5.0;
      callbacks.onDeathSaveTick();
    }
  } else {
    p.deathSaveTimer = 5.0;
  }

  // Nothing on the ground gets at whoever is down the pit or up on the rock
  if (onLevel(state)) {
    for (const actor of rt.enemies.values()) {
      actor.aiState = 'idle';
      actor.windupProgress = 0;
      actor.lungeAmount = 0;
    }
    rt.combatActive = false;
    return { dodgeDx, dodgeDy };
  }

  // 6. Enemy 3D spatial AI, collision separation, telegraphs & combat strikes
  let anyActiveAggro = false;
  const torchLit = state.torchFuel > 0;
  // A friendly fly is a visible actor, but never a foe or a collision body.
  for(const home of FLY_HOMES){
    const pet=rt.enemies.get(home.id);
    if(!pet||rt.possessedEnemyId===pet.id)continue;
    pet.aiState='idle';pet.windupProgress=pet.lungeAmount=0;pet.vx=pet.vz=0;
    // where nobody takes her about the room, she hangs round her place
    if(!pet.roams){
      pet.stateTimer=(pet.stateTimer+dt)%(Math.PI*2/1.6);
      const t=pet.stateTimer*1.6;
      pet.wx=home.x+.5+Math.cos(t)*.12;
      pet.wz=home.y+.5+Math.sin(t)*.12;
      pet.facingYaw=t+Math.PI/2;
    }
  }
  const actors = [...rt.enemies.values()].filter(a=>a.id!==rt.possessedEnemyId&&!FRIEND_IDS.has(a.id)&&a.id!==ARANEA_DUMMY_ID&&!rt.webbed?.has(a.id));
  const guard = rt.guard;
  const isWalkableForFoe = guard
    ? (tx: number, ty: number) => isWalkable(tx, ty) && !(tx === Math.floor(guard.x) && ty === Math.floor(guard.y))
    : isWalkable;
  // How far this pace is heard, and how well a crouching party is seen
  const under = getTileAt(state, state.floor, Math.floor(playerX), Math.floor(playerY));
  const wet = under?.kind === 'water' && !isIced(state, state.floor, Math.floor(playerX), Math.floor(playerY));
  const heardAt = hearRadius(rt.gait, wet, rt.landing > 0);
  if (rt.landing > 0) rt.landing = Math.max(0, rt.landing - dt);
  // Beasts see and bite through an open gate of the abbey, but do not walk through it
  const footing = state.floors[state.floor]?.tiles;
  const walksHere = (tx: number, ty: number) => isWalkableForFoe(tx, ty) && !footing?.[ty]?.[tx]?.gate;

  for (const actor of actors) {
    const enemy = state.enemies.find((e) => e.id === actor.id && !e.defeated && e.floor === state.floor);
    if (!enemy||isCellaFriend(enemy)) continue;

    if (actor.hitRecoil > 0) actor.hitRecoil = Math.max(0, actor.hitRecoil - dt * 4.5);
    if (actor.lungeAmount > 0 && actor.aiState !== 'strike') {
      actor.lungeAmount = Math.max(0, actor.lungeAmount - dt * 4.2);
    }

    // Condition real-time expiration & bleed ticks
    for (const cond of Object.keys(actor.conditionTimers) as EnemyCondition[]) {
      const rem = (actor.conditionTimers[cond] ?? 0) - dt;
      if (rem <= 0) {
        delete actor.conditionTimers[cond];
        callbacks.onConditionExpire(actor.id, cond);
      } else {
        actor.conditionTimers[cond] = rem;
      }
    }
    if (enemy.conditions.includes('bleeding')) {
      actor.bleedTimer -= dt;
      if (actor.bleedTimer <= 0) {
        actor.bleedTimer = 3.0;
        callbacks.onEnemyBleed(actor.id);
      }
    }

    if(dormantWinged(enemy)){actor.aiState='idle';actor.vx=actor.vz=actor.windupProgress=actor.lungeAmount=0;continue;}
    if(isStoneGiant(enemy)){
      actor.wx=enemy.x+.5;actor.wz=enemy.y+.5;actor.vx=actor.vz=0;
      if(isDormantStoneGiant(enemy)){actor.aiState='idle';actor.windupProgress=actor.lungeAmount=0;continue;}
      if(!actor.giantAwake){actor.giantAwake=true;actor.giantWakeLeft=GIANT_WAKE_SECONDS;}
      if((actor.giantWakeLeft??0)>0){actor.giantWakeLeft=Math.max(0,actor.giantWakeLeft!-dt);actor.aiState='idle';actor.windupProgress=0;continue;}
    }
    const mob = getEnemyMobility(enemy);
    // The one held by the great cat goes for her, everybody else for the party
    const lured = guard !== null && guard.held.includes(actor.id);
    const aimX = lured ? guard.x : playerX;
    const aimY = lured ? guard.y : playerY;
    const dx = aimX - actor.wx;
    const dz = aimY - actor.wz;
    const dist = Math.hypot(dx, dz);
    const dirX = dist > 1e-4 ? dx / dist : 0;
    const dirZ = dist > 1e-4 ? dz / dist : 1;
    const angleToPlayer = Math.atan2(dz, dx);
    const sight = (torchLit ? mob.detectRange : mob.detectRange * 0.65) - (actor.aiState === 'idle' ? rt.stealth : 0);
    const canSee = dist <= sight && (lured || hasTileLineOfSight(actor.wx, actor.wz, playerX, playerY, isWalkableForFoe));
    const blinded = enemy.conditions.includes('blinded');

    // Behind its grate a creature only watches; no chase, no fight, whatever the distance
    if (isCaged(state, enemy)) {
      actor.aiState = 'idle';
      actor.windupProgress = 0;
      actor.vx = 0;
      actor.vz = 0;
      if (dist < 4.5) actor.facingYaw = angleToPlayer;
      continue;
    }

    // Surrendering enemy holds ground passively
    if (actor.aiState === 'surrendering' || enemy.moraleState === 'surrendering') {
      actor.aiState = 'surrendering';
      actor.facingYaw = angleToPlayer;
      actor.windupProgress = 0;
      actor.vx = 0;
      actor.vz = 0;
      if (dist < 4.5) anyActiveAggro = true;
      continue;
    }

    // Fleeing enemy runs away from player; resolves fled after 3.2s or distance > 6.5
    if (actor.aiState === 'fleeing' || enemy.moraleState === 'fleeing') {
      actor.aiState = 'fleeing';
      actor.windupProgress = 0;
      actor.fleeTimer += dt;
      const moveX = -dirX * mob.moveSpeed * 1.15 * dt;
      const moveZ = -dirZ * mob.moveSpeed * 1.15 * dt;
      const moved = moveActorWithCollision(actor, moveX, moveZ, playerX, playerY, actors, walksHere);
      actor.facingYaw = Math.atan2(-dirZ, -dirX);
      if (dist > 6.2 || actor.fleeTimer >= 3.2 || (!moved && actor.fleeTimer >= 1.5)) {
        callbacks.onEnemyFled(actor.id);
      }
      continue;
    }

    // Staggered / interrupted enemy cannot move or attack
    if (actor.aiState === 'staggered') {
      anyActiveAggro = true;
      actor.windupProgress = 0;
      actor.stateTimer -= dt;
      if (actor.stateTimer <= 0) {
        actor.aiState = 'chase';
      }
      continue;
    }

    // Slowed: its own time runs at half the pace
    const pace = actor.slowTimer > 0 ? 0.5 : 1;
    if (actor.slowTimer > 0) actor.slowTimer = Math.max(0, actor.slowTimer - dt);
    const step = dt * pace;

    if (actor.aiState === 'idle') {
      const seen = canSee && (rt.gait !== 'sneak' || lured || dist <= sight * SNEAK_SIGHT);
      // close by, a sound goes through anything; farther off it has to come round through the passages
      const heard = dist <= (enemy.sprite==='giant_fly'?Math.min(heardAt,rt.gait==='run'?3.2:1.45):heardAt) && (heardAt <= HEAR.walk ||
        heardDistance(state, { x: Math.floor(actor.wx), y: Math.floor(actor.wz) }, { x: Math.floor(playerX), y: Math.floor(playerY) }, Math.ceil(heardAt)) <= Math.ceil(heardAt));
      if (seen || heard) {
        actor.aiState = 'chase';
        actor.facingYaw = angleToPlayer;
        delete actor.lure;
        continue;
      }
      const lure = actor.lure;
      if (!lure) continue;
      lure.left -= step;
      if (lure.left <= 0) {
        delete actor.lure;
        continue;
      }
      const here = { x: Math.floor(actor.wx), y: Math.floor(actor.wz) };
      const next = here.x === lure.x && here.y === lure.y ? lure : routeStep(here, lure, ENEMY_ROAM.noiseSense + 2, (q) => walksHere(q.x, q.y));
      const tx = next ? next.x + 0.5 - actor.wx : 0;
      const tz = next ? next.y + 0.5 - actor.wz : 0;
      const left = Math.hypot(tx, tz);
      if (left < 0.2) {
        // there, or as near as it can get: it looks about for a moment
        lure.left = Math.min(lure.left, LURE_LOOK_SECONDS);
        continue;
      }
      const stride = Math.min(left, mob.moveSpeed * LURE_PACE * step);
      actor.facingYaw = Math.atan2(tz, tx);
      moveActorWithCollision(actor, (tx / left) * stride, (tz / left) * stride, playerX, playerY, actors, walksHere);
      if (Math.floor(actor.wx) !== enemy.x || Math.floor(actor.wz) !== enemy.y) {
        callbacks.onEnemyTileMoved(actor.id, Math.floor(actor.wx), Math.floor(actor.wz));
      }
      continue;
    }

    // Active combat states
    if (dist < 8.0) anyActiveAggro = true;
    // Drop aggro if player runs very far away and breaks line of sight
    if (dist > 9.5 && !canSee) {
      actor.aiState = 'idle';
      actor.windupProgress = 0;
      continue;
    }

    // Smooth facing toward player (slower if blinded)
    const turnDelta = normalizeAngle(angleToPlayer - actor.facingYaw);
    actor.facingYaw = normalizeAngle(actor.facingYaw + turnDelta * Math.min(1, dt * (blinded ? 2.2 : 7.5)));

    if (actor.aiState === 'chase') {
      const speedMult = blinded ? 0.55 : enemy.conditions.includes('frightened') ? 0.72 : 1.0;
      if (dist > mob.meleeRange) {
        moveActorWithCollision(
          actor,
          dirX * mob.moveSpeed * speedMult * step,
          dirZ * mob.moveSpeed * speedMult * step,
          aimX,
          aimY,
          actors,
          isWalkableForFoe
        );
      } else if (canSee) {
        // Brief strafe/orbit beat or go directly into attack wind-up
        if (enemy.sprite === 'smuggler' || enemy.sprite === 'wolf') {
          actor.aiState = 'orbit';
          actor.stateDuration = 0.42 + ((enemy.aiTurns ?? 0) % 3) * 0.14;
          actor.stateTimer = actor.stateDuration;
          actor.orbitDir = (enemy.aiTurns ?? 0) % 2 === 0 ? 1 : -1;
        } else {
          enterWindup(actor, enemy);
          if(isStoneGiant(enemy))callbacks.onGiantWindup?.(enemy.x,enemy.y);
        }
      }
    } else if (actor.aiState === 'orbit') {
      actor.stateTimer -= step;
      const tangentX = -dirZ * actor.orbitDir;
      const tangentZ = dirX * actor.orbitDir;
      const radialCorrection = dist > mob.meleeRange + 0.18 ? 0.45 : dist < mob.meleeRange - 0.16 ? -0.35 : 0;
      const mx = (tangentX * 0.65 + dirX * radialCorrection) * mob.moveSpeed * 0.75 * step;
      const mz = (tangentZ * 0.65 + dirZ * radialCorrection) * mob.moveSpeed * 0.75 * step;
      moveActorWithCollision(actor, mx, mz, aimX, aimY, actors, walksHere);
      if (dist > mob.strikeReach + 0.4) {
        actor.aiState = 'chase';
      } else if (actor.stateTimer <= 0) {
        enterWindup(actor, enemy);
      }
    } else if (actor.aiState === 'windup') {
      actor.stateTimer -= step;
      actor.windupProgress = Math.max(0, Math.min(1, 1 - actor.stateTimer / Math.max(0.05, actor.stateDuration)));
      // Subtle closing step during early wind-up
      if (dist > mob.meleeRange * 0.95 && actor.windupProgress < 0.55) {
        moveActorWithCollision(
          actor,
          dirX * mob.moveSpeed * 0.35 * step,
          dirZ * mob.moveSpeed * 0.35 * step,
          aimX,
          aimY,
          actors,
          isWalkableForFoe
        );
      }
      if (actor.stateTimer <= 0) {
        // Execute strike!
        actor.aiState = 'strike';
        actor.stateDuration = 0.24;
        actor.stateTimer = 0.24;
        actor.windupProgress = 0;
        actor.lungeAmount = 1;

        // Blows at the great cat go into her fur
        if (lured) continue;

        const intent = getEnemyCurrentIntent(enemy);
        const isRangedOrAura = intent.kind === 'curse' || intent.kind === 'howl' || intent.kind === 'drain_light';
        const effectiveReach = isRangedOrAura ? mob.strikeReach + 1.2 : mob.strikeReach;
        const dodged = dist > effectiveReach || !hasTileLineOfSight(actor.wx, actor.wz, playerX, playerY, isWalkableForFoe);
        const perfectParry = !dodged && !isRangedOrAura && p.blocking && p.blockHeldTime <= PERFECT_PARRY_WINDOW_SEC;
        const blocking = !dodged && p.blocking;

        if (perfectParry) {
          p.parryFlash = 1;
          staggerRuntimeEnemy(rt, actor.id, playerX, playerY, 2.2, 0.32, isWalkable);
        } else if (blocking) {
          p.stamina = Math.max(0, p.stamina - 14);
        }

        callbacks.onEnemyStrikeImpact(actor.id, { blocking, perfectParry, dodged });
      }
    } else if (actor.aiState === 'strike') {
      actor.stateTimer -= step;
      actor.lungeAmount = Math.max(0, actor.stateTimer / Math.max(0.05, actor.stateDuration));
      if (actor.stateTimer <= 0) {
        actor.aiState = 'recover';
        actor.stateDuration = isStoneGiant(enemy)?1.35:enemy.sprite === 'wolf' || enemy.sprite === 'giant_rat' ? 0.68 : 0.92;
        actor.stateTimer = actor.stateDuration;
        actor.lungeAmount = 0;
      }
    } else if (actor.aiState === 'recover') {
      actor.stateTimer -= step;
      if (actor.stateTimer <= 0) {
        actor.aiState = 'chase';
      }
    }

    // Sync tile coordinates if enemy crossed into a new tile
    const tx = Math.floor(actor.wx);
    const ty = Math.floor(actor.wz);
    if (tx !== enemy.x || ty !== enemy.y) {
      callbacks.onEnemyTileMoved(actor.id, tx, ty);
    }
  }

  rt.combatActive = anyActiveAggro;
  rt.focusedEnemyId = selectFocusedEnemy(state, rt, playerX, playerY, playerYaw, isWalkable);

  return { dodgeDx, dodgeDy };
}

function enterWindup(actor: RealtimeEnemyActor, enemy: DungeonEnemy): void {
  const dur = getEnemyWindupDuration(enemy);
  actor.aiState = 'windup';
  actor.stateDuration = dur;
  actor.stateTimer = dur;
  actor.windupProgress = 0;
}

function moveActorWithCollision(
  actor: RealtimeEnemyActor,
  dx: number,
  dz: number,
  playerX: number,
  playerY: number,
  allActors: RealtimeEnemyActor[],
  isWalkable: (tx: number, ty: number) => boolean
): boolean {
  if(actor.anchored)return false;
  const prevX = actor.wx;
  const prevZ = actor.wz;

  // Soft separation from other enemies and from player body radius
  let sepX = 0;
  let sepZ = 0;
  const minPlayerDist = actor.radius + FREE_PLAYER_RADIUS + 0.14;
  const pdx = actor.wx + dx - playerX;
  const pdz = actor.wz + dz - playerY;
  const pDist = Math.hypot(pdx, pdz);
  if (pDist < minPlayerDist && pDist > 1e-4) {
    const push = (minPlayerDist - pDist) * 0.7;
    sepX += (pdx / pDist) * push;
    sepZ += (pdz / pDist) * push;
  }

  for (const other of allActors) {
    if (other.id === actor.id) continue;
    const odx = actor.wx + dx - other.wx;
    const odz = actor.wz + dz - other.wz;
    const minDist = actor.radius + other.radius + 0.08;
    const oDist = Math.hypot(odx, odz);
    if (oDist < minDist && oDist > 1e-4) {
      const push = (minDist - oDist) * 0.35;
      sepX += (odx / oDist) * push;
      sepZ += (odz / oDist) * push;
    }
  }

  const tryX = actor.wx + dx + sepX;
  if (!collidesAt(tryX, actor.wz, actor.radius, isWalkable) && !intoCrack(actor.floor, actor.wx, actor.wz, tryX, actor.wz, actor.radius)) {
    actor.wx = tryX;
  }
  const tryZ = actor.wz + dz + sepZ;
  if (!collidesAt(actor.wx, tryZ, actor.radius, isWalkable) && !intoCrack(actor.floor, actor.wx, actor.wz, actor.wx, tryZ, actor.radius)) {
    actor.wz = tryZ;
  }

  return Math.hypot(actor.wx - prevX, actor.wz - prevZ) > 0.001;
}

/** Lightweight read-only HUD snapshot pushed to React at ~20–30 Hz without re-rendering per mousemove. */
export interface RealtimeHudSnapshot {
  combatMode: 'realtime3d';
  style: MeleeAttackMode;
  swingStyle: MeleeAttackMode;
  swingPhase: RealtimePlayerCombat['swingPhase'];
  comboCount: number;
  charging: boolean;
  chargeRatio: number;
  blocking: boolean;
  parryActive: boolean;
  parryFlash: number;
  stamina: number;
  maxStamina: number;
  combatActive: boolean;
  tacticalPaused: boolean;
  scribeCooldowns: Record<RealtimeScribeActionId, number>;
  focusedEnemy: {
    id: string;
    name: string;
    hp: number;
    maxHp: number;
    ac: number;
    int: number;
    distanceMeters: number;
    aiState: EnemyAiState;
    windupProgress: number;
    intentLabel: string;
    neutral?:boolean;
    intentKind: string;
    intentDisruptable: boolean;
    moraleState: DungeonEnemy['moraleState'];
    conditions: EnemyCondition[];
    inMeleeReach: boolean;
  } | null;
}

export function buildRealtimeHudSnapshot(
  rt: RealtimeCombatRuntime,
  state: GameState,
  playerX: number,
  playerY: number
): RealtimeHudSnapshot {
  const p = rt.player;
  let focusedEnemy: RealtimeHudSnapshot['focusedEnemy'] = null;
  if (rt.focusedEnemyId) {
    const actor = rt.enemies.get(rt.focusedEnemyId);
    const enemy = state.enemies.find((e) => e.id === rt.focusedEnemyId && !e.defeated && e.floor === state.floor);
    if (actor && enemy && !isCellaFriend(enemy)) {
      const distTiles = Math.hypot(actor.wx - playerX, actor.wz - playerY);
      const intent = getEnemyCurrentIntent(enemy);
      focusedEnemy = {
        id: enemy.id,
        name: enemy.name,
        hp: enemy.hp,
        maxHp: enemy.maxHp,
        ac: enemy.ac,
        int: enemy.dnd.abilities.int,
        distanceMeters: Math.round(distTiles * 3 * 10) / 10,
        aiState: actor.aiState,
        windupProgress: actor.windupProgress,
        intentLabel: intent.label,
        neutral:isDormantStoneGiant(enemy)||dormantWinged(enemy),
        intentKind: intent.kind,
        intentDisruptable: Boolean(intent.disruptable),
        moraleState: enemy.moraleState,
        conditions: [...enemy.conditions],
        inMeleeReach: distTiles <= meleeReachTiles(state,p.style) + actor.radius * (actor.anchored?1:0.5),
      };
    }
  }

  return {
    combatMode: 'realtime3d',
    style: p.style,
    swingStyle:p.swingStyle,
    swingPhase:p.swingPhase,
    comboCount:p.comboCount,
    charging: p.charging,
    chargeRatio: p.chargeRatio,
    blocking: p.blocking,
    parryActive: p.blocking && p.blockHeldTime <= PERFECT_PARRY_WINDOW_SEC,
    parryFlash: p.parryFlash,
    stamina: Math.round(p.stamina),
    maxStamina: p.maxStamina,
    combatActive: rt.combatActive,
    tacticalPaused: rt.tacticalPaused,
    scribeCooldowns: { ...p.scribeCooldowns },
    focusedEnemy,
  };
}
