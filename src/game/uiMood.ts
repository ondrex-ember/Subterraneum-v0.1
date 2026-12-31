/**
 * Modular UI Mood, Spell-Reaction & Entity-Embodiment Engine.
 * Pure TypeScript (zero React / DOM dependencies) so future skins, spells,
 * and playable entity embodiments can plug into one shared state contract.
 */

import {houseGlow} from './monasteryData';
import {isCellaFriend} from './cellaSpider';
import { getCalmModifiers } from './dndRules';
import { torchRemaining } from './torchSystem';
import { Direction, GameState } from './types';
import { skinOf } from './water';
import { getLocationInfo, getTile } from './world/worldStore';

/**
 * Extensible registry of playable body/soul embodiments.
 * Future entities (e.g. 'wraith', 'hound', 'rat') can be added here alongside
 * their own sensory HUD renderer without touching core game state.
 */
export type EntityEmbodiment = 'party' | 'cat';

export interface EntityUiProfile {
  readonly id: EntityEmbodiment;
  readonly label: string;
  readonly subtitle: string;
  /** True when the human party dock & weapon controls should recede. */
  readonly hidesHumanChrome: boolean;
  readonly accentHex: string;
  readonly senseLabel: string;
}

export const ENTITY_UI_PROFILES: Readonly<Record<EntityEmbodiment, EntityUiProfile>> = {
  party: {
    id: 'party',
    label: 'Družina',
    subtitle: 'Písař Ondřej a Hanuš',
    hidesHumanChrome: false,
    accentHex: '#c5a059',
    senseLabel: 'Pochodeň a breviář',
  },
  cat: {
    id: 'cat',
    label: 'Černá kočka',
    subtitle: 'Pohled skrze cizí oči · bez rukou',
    hidesHumanChrome: true,
    accentHex: '#e6a53d',
    senseLabel: 'Noční zrak · čich na zátuch · sluch za zdí',
  },
};

export type ActiveSpellAura = 'lux' | 'glacies' | 'aqua' | null;
export type UiHazardMood = 'gas' | 'windup' | 'dread' | 'darkness' | 'smoke' | null;
export type CompassGemState = 'gas' | 'danger' | 'spell' | 'caution' | 'safe';

export interface ActiveFormulaBadge {
  readonly id: 'lux' | 'glacies' | 'aqua' | 'smoke' | 'gas';
  readonly label: string;
  readonly detail: string;
  readonly tone: 'lux' | 'glacies' | 'aqua' | 'smoke' | 'gas';
}

export interface HealthFlaskState {
  /** Combined party vitality ratio 0..1 */
  readonly ratio: number;
  readonly playerRatio: number;
  readonly havelRatio: number;
  readonly playerHp: number;
  readonly playerMaxHp: number;
  readonly havelHp: number;
  readonly havelMaxHp: number;
  readonly critical: boolean;
  readonly guarding: boolean;
  readonly hitFxId: number | null;
}

export interface CalmFlaskState {
  /** 0..1 */
  readonly ratio: number;
  readonly value: number;
  readonly tier: 'focused' | 'steady' | 'shaken' | 'panic';
  readonly label: string;
  readonly cracked: boolean;
  readonly spellGlow: ActiveSpellAura;
}

export interface UiMoodSnapshot {
  readonly embodiment: EntityEmbodiment;
  readonly primarySpell: ActiveSpellAura;
  readonly hazard: UiHazardMood;
  readonly compassGem: CompassGemState;
  readonly compassGemLabel: string;
  readonly badges: readonly ActiveFormulaBadge[];
  readonly health: HealthFlaskState;
  readonly calm: CalmFlaskState;
  readonly inGas: boolean;
  readonly inCombat: boolean;
  readonly torchPercent: number;
  readonly torchFlame: 'lit' | 'gas' | 'out' | 'hearth';
}

export interface UiMoodRuntimeHint {
  readonly soulLeft?: number | null;
  readonly enemyWindingUp?: boolean;
  readonly realtimeCombat?: boolean;
}

const CARDINAL_8 = ['S', 'SV', 'V', 'JV', 'J', 'JZ', 'Z', 'SZ'] as const;

/**
 * Converts continuous camera yaw (DIR_TO_RAD: -PI/2 = North, 0 = East, PI/2 = South, PI = West)
 * into clockwise compass heading degrees where 0° = North, 90° = East, 180° = South, 270° = West.
 */
export function yawToHeadingDeg(yaw: number): number {
  const raw = ((yaw + Math.PI / 2) * 180) / Math.PI;
  return ((raw % 360) + 360) % 360;
}

/** Converts discrete cardinal Direction (0=N, 1=E, 2=S, 3=W) into compass heading degrees. */
export function dirToHeadingDeg(dir: Direction): number {
  return ((dir * 90) % 360 + 360) % 360;
}

/** The heading nearest to the one shown, so the needle turns the short way across north. */
export function unwrapHeadingDeg(shown: number, next: number): number {
  if (!Number.isFinite(shown)) return next;
  return shown + ((((next - shown) % 360) + 540) % 360) - 180;
}

/** Maps a 0..360 heading degree to an 8-point Czech compass rose abbreviation. */
export function headingToRoseLabel(deg: number): string {
  const norm = ((deg % 360) + 360) % 360;
  const idx = Math.round(norm / 45) % 8;
  return CARDINAL_8[idx];
}

function clamp01(n: number): number {
  if (!Number.isFinite(n)) return 0;
  return Math.max(0, Math.min(1, n));
}

/**
 * Computes the complete reactive UI mood from authoritative GameState and optional live 3D hints.
 * Drives spell-reactive frames, compass gemstone state, alchemical flasks, and embodiment switches.
 */
export function computeUiMood(state: GameState, hint: UiMoodRuntimeHint = {}): UiMoodSnapshot {
  const embodiment: EntityEmbodiment = hint.soulLeft != null ? 'cat' : 'party';
  const tile = getTile(state, state.x, state.y);
  const inGas = tile?.kind === 'gas';
  const loc = getLocationInfo(state);
  const isMonastery = state.floor === -1;

  const luxSteps = state.lux ?? 0;
  const iceActive = Boolean(state.ice && state.ice.floor === state.floor && state.ice.left > 0);
  const iceSteps = iceActive && state.ice ? state.ice.left : 0;
  const holySips = skinOf(state).holy;
  const smokeActive = Boolean(
    state.explorationSmoke &&
      state.explorationSmoke.floor === state.floor &&
      state.explorationSmoke.remaining > 0
  );

  // Dominant spell aura that tints the Gothic reliquary trim & Calm flask
  const primarySpell: ActiveSpellAura =
    luxSteps > 0 ? 'lux' : iceActive ? 'glacies' : holySips > 0 ? 'aqua' : null;

  const inCombat = Boolean(state.activeEnemyId || hint.realtimeCombat);
  const torchPct = isMonastery
    ? Math.round(clamp01(houseGlow(state).pct / 100) * 100)
    : Math.round(clamp01(torchRemaining(state) / 100) * 100);

  const inDarkness = !isMonastery && !loc.isOutdoors && state.torchFuel <= 0 && luxSteps <= 0;

  const calmVal = Math.max(0, Math.min(100, Math.round(state.calm)));
  const calmMod = getCalmModifiers(state.calm);
  const calmTier: CalmFlaskState['tier'] =
    calmVal >= 75 ? 'focused' : calmVal >= 45 ? 'steady' : calmVal >= 20 ? 'shaken' : 'panic';
  const dreadHigh = calmVal <= 35;

  // Dominant environmental/tactical hazard driving frame reactivity
  const hazard: UiHazardMood = inGas
    ? 'gas'
    : hint.enemyWindingUp
      ? 'windup'
      : dreadHigh
        ? 'dread'
        : inDarkness
          ? 'darkness'
          : smokeActive
            ? 'smoke'
            : null;

  const player = state.party.player;
  const havel = state.party.havel;
  const playerRatio = clamp01(player.maxHp > 0 ? player.hp / player.maxHp : 0);
  const havelRatio = clamp01(havel.maxHp > 0 ? havel.hp / havel.maxHp : 0);
  const totalHp = Math.max(0, player.hp) + Math.max(0, havel.hp);
  const totalMaxHp = Math.max(1, player.maxHp + havel.maxHp);
  const partyRatio = clamp01(totalHp / totalMaxHp);
  const healthCritical = playerRatio <= 0.35 || havelRatio <= 0.25 || partyRatio <= 0.35;

  const hasAlertEnemy = state.enemies.some(
    (e) =>
      !isCellaFriend(e) &&
      !e.defeated &&
      e.floor === state.floor &&
      (e.roam?.awareness?.level === 'alerted' || e.roam?.awareness?.level === 'suspicious')
  );

  // UU2-inspired central compass gemstone semantic state
  let compassGem: CompassGemState = 'safe';
  let compassGemLabel = 'Klidná chodba';
  if (inGas) {
    compassGem = 'gas';
    compassGemLabel = 'Zátuch · hořlavý plyn';
  } else if (inCombat || hint.enemyWindingUp || healthCritical) {
    compassGem = 'danger';
    compassGemLabel = inCombat ? 'V boji' : 'Družina v ohrožení';
  } else if (inDarkness || dreadHigh || hasAlertEnemy || (!isMonastery && !loc.isOutdoors && torchPct <= 20)) {
    compassGem = 'caution';
    compassGemLabel = inDarkness
      ? 'Tma bez světla'
      : dreadHigh
        ? 'Bázeň stoupá'
        : hasAlertEnemy
          ? 'Něco se hýbe poblíž'
          : 'Pochodeň dohořívá';
  } else if (primarySpell) {
    compassGem = 'spell';
    compassGemLabel =
      primarySpell === 'lux'
        ? `Lux svítí (${luxSteps})`
        : primarySpell === 'glacies'
          ? `Glacies drží led (${iceSteps})`
          : `Aqua benedicta (${holySips})`;
  }

  const badges: ActiveFormulaBadge[] = [];
  if (luxSteps > 0) {
    badges.push({ id: 'lux', label: 'Lux', detail: `${luxSteps}`, tone: 'lux' });
  }
  if (iceActive) {
    badges.push({ id: 'glacies', label: 'Glacies', detail: `${iceSteps}`, tone: 'glacies' });
  }
  if (holySips > 0) {
    badges.push({ id: 'aqua', label: 'Aqua', detail: `${holySips}`, tone: 'aqua' });
  }
  if (smokeActive && state.explorationSmoke) {
    badges.push({
      id: 'smoke',
      label: 'Dým',
      detail: `${state.explorationSmoke.remaining}`,
      tone: 'smoke',
    });
  }
  if (inGas) {
    badges.push({ id: 'gas', label: 'Zátuch', detail: '!', tone: 'gas' });
  }

  const hitFxId =
    state.lastFx && state.lastFx.target !== 'enemy' && state.lastFx.hitFlash
      ? state.lastFx.id
      : null;

  const torchFlame: UiMoodSnapshot['torchFlame'] = isMonastery
    ? 'hearth'
    : state.torchFuel <= 0
      ? 'out'
      : inGas
        ? 'gas'
        : 'lit';

  return {
    embodiment,
    primarySpell,
    hazard,
    compassGem,
    compassGemLabel,
    badges,
    health: {
      ratio: partyRatio,
      playerRatio,
      havelRatio,
      playerHp: player.hp,
      playerMaxHp: player.maxHp,
      havelHp: havel.hp,
      havelMaxHp: havel.maxHp,
      critical: healthCritical,
      guarding: Boolean(player.guarding || havel.guarding),
      hitFxId,
    },
    calm: {
      ratio: clamp01(calmVal / 100),
      value: calmVal,
      tier: calmTier,
      label: calmMod.label || (calmTier === 'focused' ? 'Soustředění' : 'Klid'),
      cracked: dreadHigh,
      spellGlow: primarySpell,
    },
    inGas,
    inCombat,
    torchPercent: torchPct,
    torchFlame,
  };
}

/** Finds nearby threats and gas pockets around the current tile for feline sensory cues. */
export interface CatSensoryReadout {
  readonly gasNear: boolean;
  readonly threatsNearby: number;
  readonly nearestThreatDist: number | null;
  readonly catHoleNear: boolean;
}

export function computeCatSensoryReadout(state: GameState): CatSensoryReadout {
  let gasNear = false;
  let catHoleNear = false;
  for (let dy = -2; dy <= 2; dy++) {
    for (let dx = -2; dx <= 2; dx++) {
      const t = getTile(state, state.x + dx, state.y + dy);
      if (!t) continue;
      if (t.kind === 'gas') gasNear = true;
      if (t.catHole) catHoleNear = true;
    }
  }
  let threatsNearby = 0;
  let nearestThreatDist: number | null = null;
  for (const e of state.enemies) {
    if (isCellaFriend(e) || e.defeated || e.floor !== state.floor) continue;
    const dist = Math.hypot(e.x - state.x, e.y - state.y);
    if (dist <= 6.5) {
      threatsNearby++;
      if (nearestThreatDist === null || dist < nearestThreatDist) {
        nearestThreatDist = dist;
      }
    }
  }
  return { gasNear, threatsNearby, nearestThreatDist, catHoleNear };
}
