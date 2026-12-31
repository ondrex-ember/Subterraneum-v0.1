import {effectiveLight} from './caveFire';
import {getLocationInfo} from './world/worldStore';
import { bagCount } from './inventory';
import {canUseTacticalFire} from './torchSystem';
import { mercText } from './mercenary';
import type {
  DungeonEnemy,
  EnemyDamageTrait,
  EnemyIntent,
  EnemyMoraleState,
  GameState,
  PartyMember,
} from './types';

export type RollFn = (sides: number) => number;
export type D20RollMode = 'normal' | 'advantage' | 'disadvantage';

export type IntelligenceTier =
  | 'mindless'
  | 'instinct'
  | 'crude'
  | 'clever'
  | 'mastermind';

export interface IntelligenceProfile {
  tier: IntelligenceTier;
  label: string;
  canFlee: boolean;
  canParley: boolean;
  smartTargeting: boolean;
}

export interface D20RollResult {
  value: number;
  rolls: number[];
  mode: D20RollMode;
}

export interface MoraleCheckResult {
  checked: boolean;
  broken: boolean;
  nextState: EnemyMoraleState;
  d20: number;
  mod: number;
  total: number;
  dc: number;
  skippedMindless: boolean;
}

export interface DamageMitigationResult {
  damage: number;
  resisted: boolean;
  vulnerable: boolean;
}

export interface TacticalActionMeta {
  kind: 'intimidate_fire' | 'parley' | 'exorcise';
  label: string;
  icon: 'torch' | 'chronicle';
  highlight: boolean;
  tooltip: string;
  disabledReason?: string;
}

export type CalmTier = 'focused' | 'steady' | 'shaken' | 'panic';

export interface CalmModifiers {
  tier: CalmTier;
  label: string;
  attackBonus: number;
  saveBonus: number;
  acPenalty: number;
  disadvantage: boolean;
}

/** A rest under a roof always gives this much Calm, also with everything cold. */
export const COLD_REST_CALM=30;
/** Who warms the bed in the Cella: its own stove for the most part, the Foculus hearth through the wall for the rest. */
export const CELLA_WARMTH={stove:.8,hearth:.2} as const;
export const cellaWarmth=(stove:boolean,hearth:boolean)=>(stove?CELLA_WARMTH.stove:0)+(hearth?CELLA_WARMTH.hearth:0);
/** Calm after such a rest: the cold gain, and of what is then still missing the share that the warmth gives (0..1). */
export function restedCalm(calm:number,warmth:number):number{
  const cold=Math.min(100,calm+COLD_REST_CALM);
  return Math.round(cold+Math.min(1,Math.max(0,warmth))*(100-cold));
}

/** Mechanical D&D rules for Klid / Bázeň (0..100). */
export function getCalmModifiers(calm: number): CalmModifiers {
  if (calm >= 80) {
    return {
      tier: 'focused',
      label: 'Soustředění (+1 záchr.)',
      attackBonus: 0,
      saveBonus: 1,
      acPenalty: 0,
      disadvantage: false,
    };
  }
  if (calm >= 36) {
    return {
      tier: 'steady',
      label: '',
      attackBonus: 0,
      saveBonus: 0,
      acPenalty: 0,
      disadvantage: false,
    };
  }
  if (calm >= 1) {
    return {
      tier: 'shaken',
      label: 'Bázeň (Nevýh., −1)',
      attackBonus: -1,
      saveBonus: -1,
      acPenalty: 0,
      disadvantage: true,
    };
  }
  return {
    tier: 'panic',
    label: 'Panika (−2 AC, Nevýh.)',
    attackBonus: -2,
    saveBonus: -2,
    acPenalty: -2,
    disadvantage: true,
  };
}

/** Builds a 100% accurate Czech description directly from numeric intent fields (fixes B3 / F4). */
/** With `state` it also names the man the blow is meant for right now. */
export function formatIntentDetail(intent: EnemyIntent, enemy: DungeonEnemy, state?: GameState): string {
  if (intent.kind === 'surrender' || intent.kind === 'flee') {
    return intent.detail;
  }
  const parts: string[] = [];
  if (state) {
    const target = chooseEnemyTarget(enemy, state, intent);
    parts.push(target.id === 'player' ? 'míří na Písaře (zachytí Štítová hradba)' : mercText('míří na Havla', target.name));
  }
  if (intent.lightDrain) {
    parts.push(`−${intent.lightDrain} % světla`);
  }
  if (intent.cloudsVision) {
    parts.push('zakalí výhled (Nevýh. na 1 kolo)');
  }
  if (intent.calmLoss && intent.saveDc) {
    const half = Math.max(2, Math.floor(intent.calmLoss / 2));
    parts.push(`−${intent.calmLoss} Klidu (záchrana VUL DC ${intent.saveDc} → −${half})`);
  }
  if (intent.empowersNextAttack) {
    parts.push('posílí další útok (+3 HP a Výhoda)');
  }
  if (intent.disruptable) {
    parts.push(enemy.stoneDazed ? 'kámen do hlavy: poloviční zranění' : 'oslepení, rozhození nebo kámen do hlavy půlí zranění');
  }
  if (enemy.empoweredNextAttack && intent.kind === 'heavy') {
    parts.push('POSÍLENO (+3 HP, Výhoda)');
  }
  return parts.join(' · ');
}

/** Standard D&D 5e ability modifier: floor((score - 10) / 2). */
export function abilityMod(score: number): number {
  return Math.floor((score - 10) / 2);
}

/** Maps enemy INT score (0..20) to its tactical AI tier. */
export function getIntelligenceProfile(intScore: number): IntelligenceProfile {
  if (intScore <= 0) {
    return {
      tier: 'mindless',
      label: 'Bezmocný',
      canFlee: false,
      canParley: false,
      smartTargeting: false,
    };
  }
  if (intScore <= 3) {
    return {
      tier: 'instinct',
      label: 'Instinkt',
      canFlee: true,
      canParley: false,
      smartTargeting: false,
    };
  }
  if (intScore <= 7) {
    return {
      tier: 'crude',
      label: 'Hrubý',
      canFlee: true,
      canParley: false,
      smartTargeting: false,
    };
  }
  if (intScore <= 11) {
    return {
      tier: 'clever',
      label: 'Chytrý',
      canFlee: true,
      canParley: true,
      smartTargeting: true,
    };
  }
  return {
    tier: 'mastermind',
    label: 'Taktik',
    canFlee: true,
    canParley: false,
    smartTargeting: true,
  };
}

/** D&D 5e rule: any mix of advantage and disadvantage cancels out to normal. */
export function resolveRollMode(hasAdvantage: boolean, hasDisadvantage: boolean): D20RollMode {
  if (hasAdvantage && !hasDisadvantage) return 'advantage';
  if (hasDisadvantage && !hasAdvantage) return 'disadvantage';
  return 'normal';
}

export function rollD20Mode(roll: RollFn, mode: D20RollMode): D20RollResult {
  const first = roll(20);
  if (mode === 'normal') {
    return { value: first, rolls: [first], mode };
  }
  const second = roll(20);
  const value = mode === 'advantage' ? Math.max(first, second) : Math.min(first, second);
  return { value, rolls: [first, second], mode };
}

/** Natural 20 always hits and natural 1 always misses, for enemies as for the party. */
export function attackHits(d20: number, total: number, ac: number): boolean {
  return d20 !== 1 && (d20 === 20 || total >= ac);
}

export function formatRollModeTag(mode: D20RollMode): string {
  if (mode === 'advantage') return 'Výh.';
  if (mode === 'disadvantage') return 'Nevýh.';
  return '';
}

/** Applies D&D resistance / vulnerability rules (e.g., Wraith halves plain steel unless exposed). */
export function computeDamageAgainstEnemy(
  rawDamage: number,
  enemy: DungeonEnemy,
  damageType: EnemyDamageTrait
): DamageMitigationResult {
  const base = Math.max(1, Math.floor(rawDamage));
  const exposed =
    enemy.conditions.includes('exorcised') ||
    enemy.conditions.includes('unbalanced') ||
    enemy.conditions.includes('blinded');

  if (enemy.sprite==='fire_guardian'&&damageType==='fire'&&enemy.dnd.resistances.includes('fire')) {
    return {damage:Math.max(1,Math.floor(base/2)),resisted:true,vulnerable:false};
  }
  if (damageType === 'steel' && enemy.dnd.resistances.includes('steel') && !exposed) {
    return {
      damage: Math.max(1, Math.floor(base / 2)),
      resisted: true,
      vulnerable: false,
    };
  }

  if (enemy.dnd.vulnerabilities.includes(damageType)) {
    return {
      damage: Math.max(1, Math.round(base * 1.5)),
      resisted: false,
      vulnerable: true,
    };
  }

  return { damage: base, resisted: false, vulnerable: false };
}

export function buildMoraleOverrideIntent(
  enemy: DungeonEnemy,
  moraleState: EnemyMoraleState
): EnemyIntent | null {
  if (moraleState === 'surrendering') {
    return {
      kind: 'surrender',
      label: 'Zvedá ruce · nabízí dohodu',
      damageRange: [0, 0],
      detail: 'Morálka zlomena! Použij [6] Přijmout kapitulaci pro mírové ukončení a kořist.',
    };
  }
  if (moraleState === 'fleeing') {
    const label =
      enemy.dnd.archetype === 'undead'
        ? 'Rozplývá se do mlhy · ústup'
        : enemy.dnd.archetype === 'beast'
          ? 'Kňučí a chystá se prchnout!'
          : 'Kouká po únikové cestě!';
    return {
      kind: 'flee',
      label,
      damageRange: [0, 0],
      detail: 'Nepřítel ztratil odvahu a v dalším kole opustí boj.',
    };
  }
  return null;
}

/**
 * Evaluates a D&D Wisdom (MOU) Morale Save for enemies with INT >= 1.
 * INT 0 enemies never flee or surrender.
 */
export function evaluateEnemyMorale(
  enemy: DungeonEnemy,
  trigger: 'low_hp' | 'heavy_hit' | 'fire' | 'parley',
  roll: RollFn,
  bonusDc = 0
): MoraleCheckResult {
  const intel = getIntelligenceProfile(enemy.dnd.abilities.int);
  if (!intel.canFlee) {
    return {
      checked: false,
      broken: false,
      nextState: 'steady',
      d20: 20,
      mod: 0,
      total: 20,
      dc: 99,
      skippedMindless: true,
    };
  }

  const hpRatio = enemy.maxHp > 0 ? enemy.hp / enemy.maxHp : 0;
  if (trigger === 'low_hp' && hpRatio > enemy.dnd.fleeHpRatio) {
    return {
      checked: false,
      broken: false,
      nextState: enemy.moraleState,
      d20: 0,
      mod: abilityMod(enemy.dnd.abilities.mou),
      total: 0,
      dc: enemy.dnd.moraleDc,
      skippedMindless: false,
    };
  }

  const mod = abilityMod(enemy.dnd.abilities.mou);
  let dc = enemy.dnd.moraleDc + bonusDc;
  if (hpRatio <= 0.25) dc += 2;
  if (enemy.conditions.includes('frightened')) dc += 2;
  if (trigger === 'fire' && enemy.dnd.vulnerabilities.includes('fire')) dc += 3;

  const d20 = roll(20);
  const total = d20 + mod;
  const broken = total < dc;

  if (!broken) {
    return {
      checked: true,
      broken: false,
      nextState: enemy.moraleState,
      d20,
      mod,
      total,
      dc,
      skippedMindless: false,
    };
  }

  let nextState: EnemyMoraleState = 'fleeing';
  if (enemy.dnd.archetype === 'humanoid' && intel.canParley) {
    // Clever humanoids offer surrender when badly wounded or already shaken
    nextState =
      hpRatio <= enemy.dnd.fleeHpRatio || enemy.moraleState === 'shaken' || trigger === 'parley'
        ? 'surrendering'
        : 'shaken';
  } else if (enemy.dnd.archetype === 'undead') {
    // High-INT wraiths stay steady until critically weak or exorcised
    nextState =
      hpRatio <= enemy.dnd.fleeHpRatio || enemy.conditions.includes('exorcised')
        ? 'fleeing'
        : 'shaken';
  } else {
    // Beasts (INT 1-3): immediate survival flight instinct!
    nextState = 'fleeing';
  }

  return {
    checked: true,
    broken: true,
    nextState,
    d20,
    mod,
    total,
    dc,
    skippedMindless: false,
  };
}

/**
 * Intelligence-driven tactical intent selection for the NEXT round.
 * Respects enemy character:
 * - Wolf (INT 2): reacts to firelight; leaps in dim light, growls/circling when torch is bright.
 * - Smuggler Vít (INT 10): targets bright torch first, exploits unguarded flanks with quick dagger.
 * - Censer Wraith (INT 13): reads light & party calm dynamically, orchestrating light-drain -> curse -> chain.
 */
export function chooseNextEnemyIntentIndex(enemy: DungeonEnemy, state: GameState): number {
  const count = enemy.intents.length;
  if (count <= 1) return 0;

  const findKind = (kind: EnemyIntent['kind']) => enemy.intents.findIndex((i) => i.kind === kind);
  const currentKind = enemy.intents[enemy.intentIndex % count]?.kind;
  const isDarkOrDim = getLocationInfo(state).isOutdoors || effectiveLight(state) < 45;
  const brightTorch = !getLocationInfo(state).isOutdoors && state.torchFuel > 60;
  const intScore = enemy.dnd.abilities.int;

  // INT 1-3: Animal instinct (Moravian Wolf)
  if (intScore >= 1 && intScore <= 3 && enemy.dnd.archetype === 'beast') {
    const howlIdx = findKind('howl');
    const heavyIdx = findKind('heavy');
    if (enemy.conditions.includes('frightened') && howlIdx >= 0) {
      return howlIdx;
    }
    if (currentKind === 'howl' && heavyIdx >= 0) {
      return heavyIdx;
    }
    if (isDarkOrDim && heavyIdx >= 0 && currentKind !== 'heavy') {
      return heavyIdx;
    }
    if (howlIdx >= 0 && currentKind !== 'howl') {
      return howlIdx;
    }
  }

  // INT 8-11: Opportunistic human tactician (Smuggler Vít)
  if (intScore >= 8 && intScore <= 11) {
    const drainIdx = findKind('drain_light');
    const quickIdx = findKind('quick');
    const heavyIdx = findKind('heavy');

    // heavy -> (bright torch: light first) -> quick -> heavy, so the heavy blow keeps coming
    if (currentKind === 'quick' && heavyIdx >= 0) return heavyIdx;
    if (currentKind === 'heavy' && brightTorch && drainIdx >= 0) return drainIdx;
    if (quickIdx >= 0) return quickIdx;
  }

  // INT 12+: Mastermind tactician (Censer Wraith)
  if (intScore >= 12) {
    const drainIdx = findKind('drain_light');
    const curseIdx = findKind('curse');
    const heavyIdx = findKind('heavy');

    if (brightTorch && drainIdx >= 0 && currentKind !== 'drain_light') {
      return drainIdx;
    }
    if (state.calm >= 40 && curseIdx >= 0 && currentKind !== 'curse') {
      return curseIdx;
    }
    if (heavyIdx >= 0 && currentKind !== 'heavy') {
      return heavyIdx;
    }
  }

  return (enemy.intentIndex + 1) % count;
}

/**
 * Intelligence-driven target selection:
 * - INT < 8 attacks the frontline guardian (Havel) if standing.
 * - INT >= 8 with a 'quick' or 'curse' strike opportunistically targets the Scribe (player)
 *   UNLESS Havel is actively holding Shield Wall (guarding)!
 */
export function chooseEnemyTarget(
  enemy: DungeonEnemy,
  state: GameState,
  intent: EnemyIntent
): PartyMember {
  const havel = state.party.havel;
  const player = state.party.player;

  if (havel.hp <= 0) return player;
  if (player.hp <= 0) return havel;

  // Havel's Shield Wall intercepts all corridor attacks!
  if (havel.guarding) return havel;

  const intel = getIntelligenceProfile(enemy.dnd.abilities.int);
  if (intel.smartTargeting) {
    if (intent.kind === 'quick' || intent.kind === 'curse') {
      return player;
    }
    if (intent.kind === 'drain_light' && player.hp < havel.hp) {
      return player;
    }
  }

  return havel;
}

/** Combat numbers shared by turn and 3D fights, so both give the same result. */
export const BARE_HANDS={die:2,bonus:0,type:'steel' as const};
export const BLINDED_DAMAGE_MULT=2;
export const UNBALANCED_DAMAGE_BONUS=6;
/** Ticks of 3 HP: in 3D one every 3 s, in turn fights one per enemy turn. */
export const BLEED_TURNS=3;

/**
 * Evaluates whether the enemy's attack suffers Disadvantage or gains Advantage
 * based on D&D conditions and light/fire ecology.
 */
export function getEnemyAttackRollMode(enemy: DungeonEnemy, state: GameState): D20RollMode {
  const blinded = enemy.conditions.includes('blinded');
  const frightened = enemy.conditions.includes('frightened');
  const wolfVsBrightFire =
    enemy.dnd.archetype === 'beast' &&
    enemy.dnd.vulnerabilities.includes('fire') &&
    state.torchFuel >= 55;

  const darkAmbush =
    (!getLocationInfo(state).isOutdoors && effectiveLight(state) <= 0) ||
    (enemy.dnd.archetype === 'beast' && getLocationInfo(state).isOutdoors && state.torchFuel < 30);

  const empowered = Boolean(enemy.empoweredNextAttack);

  return resolveRollMode(darkAmbush || empowered, blinded || frightened || wolfVsBrightFire);
}

/**
 * Contextual [6] tactical action tailored to the enemy's archetype & intelligence.
 */
export function getTacticalActionMeta(enemy: DungeonEnemy, state: GameState): TacticalActionMeta {
  if(enemy.sprite==='stone_giant')return {kind:'exorcise',label:'Kamenný obr',icon:'chronicle',highlight:false,tooltip:'Není přízrak ani člověk.',disabledReason:'Na kámen neplatí vyjednávání ani vymítání.'};
  if (enemy.dnd.archetype === 'beast') {
    const canUseFire = canUseTacticalFire(state);
    return {
      kind: 'intimidate_fire',
      label: 'Zahnat ohněm',
      icon: 'torch',
      highlight: canUseFire && !enemy.conditions.includes('frightened'),
      tooltip: 'Máchneš pochodní (CHA/VUL vs MOU šelmy) · zastraší vlka nebo ho zažene na útěk.',
      disabledReason: canUseFire ? undefined : 'Nemáš oheň (pochodeň vyhasla)',
    };
  }

  if (enemy.dnd.archetype === 'humanoid') {
    const surrendering = enemy.moraleState === 'surrendering';
    const wounded = enemy.hp / enemy.maxHp <= 0.45 || enemy.moraleState === 'shaken';
    return {
      kind: 'parley',
      label: surrendering ? 'Přijmout kapitulaci' : 'Vyjednávat',
      icon: 'chronicle',
      highlight: surrendering || wounded,
      tooltip: surrendering
        ? 'Nepřítel se vzdává! Přijmeš dohodu, ukončíš boj a získáš jeho lup.'
        : 'Výzva ke kapitulaci (CHA vs MOU) · na zraněného nepřítele máš Výhodu.',
    };
  }

  return {
    kind: 'exorcise',
    label: enemy.conditions.includes('exorcised') ? 'Žalm · Světlo' : 'Modlitba · Vymítání',
    icon: 'chronicle',
    highlight: !enemy.conditions.includes('exorcised'),
    tooltip:
      enemy.sprite==='fire_guardian'
        ? 'Latinský žalm (VUL/DUV vs MOU strážce) · oslabuje prokleté brnění a vrací Klid.'
        : 'Latinský žalm (VUL/DUV vs MOU přízraku) · láme odolnost vůči oceli, zraňuje svatým žárem a vrací Klid.',
  };
}

/** Tearing out of a web: k20 + SIL against the difficulty; the great ones roll two and keep the better. */
export function webEscape(enemy:DungeonEnemy,dc:number,advantage:boolean,roll:RollFn):{ok:boolean;badge:string}{
 const r=rollD20Mode(roll,resolveRollMode(advantage,false)),mod=abilityMod(enemy.dnd.abilities.sil);
 const total=r.value+mod;
 return {ok:total>=dc,badge:`Síla k20 ${r.value}${mod>=0?'+':''}${mod} = ${total} proti ${dc}${advantage?' · výhoda':''}`};
}
