import {seamPassage} from '../game/seams';
import {beakInReachOfBird,canLetGo} from '../game/beakThings';
import {lacusSolids} from '../game/lacusData';
import {cycleMeleeMode, resolveModeFromMouseDelta, MELEE_MODE_SPECS} from '../game/meleeCombat';
import {directionMode, meleeWeapon} from '../game/meleeAdapter';
import {isSlingReady} from '../game/slingSystem';
import {MeleeCombatRose} from './MeleeCombatRose';
import {flyField,type FlyField} from '../game/audio/flyField';
import {Vector3} from "three";
import {createWingedPet,stepPatrol,stepWingedPet,type WingedPet} from "../game/wingedPet";
import {nearRoute,wingedRoute} from "../game/wingedRoutes";
import {wingedSpell,dormantWinged} from "../game/winged";
import {wingedField,type WingedField} from '../game/audio/wingedField';
import {FLYERS} from '../game/flyers';
import {isWingedSpell,isWingedFriend,WINGED_SPELLS,type WingedSpell} from '../game/winged';
import {WingedHud} from './WingedHud';
import {createFlyMotion,flyTurn,flyView,flySurface,stepFly,toggleFlySnap,flyAcoustic,type FlyMotion,type FlyWorld} from '../game/muscaMotion';
import {terrainHeight} from '../game/ground';
import {CELLA_FLY_ID} from '../game/cellaFly';
import {isCellaSpider} from '../game/cellaSpider';
import {muscaSight,muscaTarget,BODY_ALARM,MUSCA_SECONDS,type HostSpell} from '../game/musca';
import {flightFree,freeOffer} from '../game/adminFlight';
import type {FlyPerch} from '../game/abbeyView';
import {FrameMeter,meterText} from '../game/frameMeter';
import {atOpening,flightView,outdoorWorld,placeFly,windLevel,INSIDE_BACK,OUTSIDE_START,WINDOW_IN,WINDOW_OUT} from '../game/outdoorFlight';
import {createSpiderMotion,onFloor,spiderSurface,stepSpider,toggleSpider,type SpiderMotion} from '../game/araneaMotion';
import {AraneaHud,type AraneaSnapshot} from './AraneaHud';
import {tremorsAround} from '../game/araneaSense';
import {formHp,morphBlocker,setForm} from '../game/araneaForm';
import {WEB,bind,stepWebs,webReply,webTarget} from '../game/araneaWeb';
import {MuscaHud,type MuscaSnapshot} from './MuscaHud';
import {createDirector,stepDirector,takeOnOffer} from '../game/director';
import {FLY_PET,createFlyPet,flyHome,flyPetEyes,inFlyRoom,isFriendlyFly,roomBox,stepFlyPet,type FlyPet} from '../game/flyPet';
import {MONASTERY_FLOOR} from '../game/monasteryData';
import {PRECINCT} from '../game/precinctData';
import {wallBetween} from '../game/undercroft';
import {stoneGiantBlocks} from '../game/stoneGiant';
import type { TitleAtmosphere } from '../game/titleAtmosphere';
import { onLevel, clampToLevel, reliefAction, type ReliefLevel } from '../game/world/caveLevels';
import { PIT_AXIS, PIT_CREEP, PIT_LIP, pitOut, pitSquare, startPitFall, startPitLeap, stepPitFall, landingBusy, landingDip, landingDone, type Landing, type PitFall } from '../game/pitFall';
import {CROUCH_EYE,SNEAK_PACE,type Gait} from '../game/gait';
import {DIVE_PACE,SPENT_PACE,SWIM_PACE,maxBreath,swimming} from '../game/swim';
import {crackAhead,crackBetween,crackDepth,intoCrack,jumpLength,JUMP_MAX,JUMP_REST_SEC} from '../game/cracks';
import {BUFFER_SEC,SINK_SEC,STEP_DOWN,aloft,canJump,eyeFeet,landingSink,settle,standing,stops} from '../game/body';
import {stepLeap,takeOff,type Leap} from '../game/leap';
import {yardSolids,practising} from '../game/physicsYard';
import {CHARGE_SEC} from '../game/stoneThrow';
import {knockSound,stoneGround,throwFrom,verdict,THROW_KEY,THROW_PAUSE_SEC,shownThrow} from '../game/stoneHand';
import {visibleEnemyIds} from '../game/enemyRoaming';
import {Banderole,placeBanderole,SPEECH_DELAY,SPEECH_FADE,SPEECH_SECONDS,type HeardSpeech} from './Banderole';
import type {StoneAim} from '../game/stoneOdds';
import {glance,strikeBetween,ZONE_NAMES,type Zone} from '../game/stoneThrow';
import {foeBodies} from '../game/throwWorld';
import type {SoundCue} from '../game/audio/events';
import {gardenSolids} from '../game/cloisterData';
import {monasterySolids} from '../game/monasterySolids';
import {TILE_METERS} from '../game/world/coords';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import { ArrowUp, Hand, Backpack, Sword, Ellipsis, Pause, PanelTop } from 'lucide-react';
import { detectTouchDevice, movementAxes, ONE_HAND_LOWER_ZONE, TouchInput, TOUCH_RADIUS, type TouchLayout } from '../game/touchInput';
import './TouchControls.css';
import './CellaBestiaryHud.css';
import {cellaBestiaryTheme} from './cellaBestiaryScope';
import {
  canThrowStone,
  RealtimeMeleeHitResult,
  RealtimeMeleeTarget,
  RealtimeScribeActionId,
  RealtimeStrikeStyle,
} from '../game/engine';
import {
  clampPitch,
  collidesAt,
  ControlSettings,
  createFreeCameraFromState,
  FREE_PLAYER_RADIUS,
  FREE_SPRINT_MULT,
  FREE_WALK_SPEED,
  FreeCameraPose,
  getTileEyeOffsetY,
  isBodyWalkable,
  isFreeTileWalkable,
  isPartyTileWalkable,
  isSanctuarySkin,
  normalizeAngle,
  PadGlide,
  padGlide,
  PadMove,
  stepFree3DPosition,
  stepPadGlide,
  yawToCardinal,
} from '../game/freeLook';
import { passageShift } from '../game/wellPassage';
import { stairArrow, stairLead, stairPassage, undercroftShift } from '../game/undercroft';
import { stairSolids } from '../game/churchSolids';
import { CLIMB_PACE, FLIGHTS, climbStep, stairDir, stairExit, stairOf, stationAt, towerArrow, towerDoor, towerFunnel, towerPoint, type Climb, type TowerPlace } from '../game/churchTower';
import { sitEase, stepSitting, type Seat, type Sitting } from '../game/seats';
import {
  buildRealtimeHudSnapshot,
  cancelMelee,
  pushMeleeImpact,
  createRealtimeCombatRuntime,
  RealtimeCombatRuntime,
  RealtimeHudSnapshot,
  registerEnemyHitFeedback,
  releaseChargeAttack,
  SCRIBE_COOLDOWNS,
  SLING_RELOAD_SEC,
  setShieldBlock,
  staggerRuntimeEnemy,
  stoneOnActor,
  startChargeAttack,
  stepRealtimeCombat,
  lureByNoise,
  triggerDodgeStep,
} from '../game/realtimeCombat';
import { DIR_TO_RAD } from '../game/raycasterMath';
import { Dungeon3DRenderer } from '../game/renderer3d';
import { Direction, EnemyCondition, GameState } from '../game/types';
import type { ActorContact } from '../game/bestiaryLocomotion';
import type { DripSplash } from '../game/audio/events';
import { RealtimeEnemyRenderSnapshot, ViewportAnimState } from '../game/viewportAnimState';
import { RealtimeCombatHud } from './RealtimeCombatHud';
import {
  askCat,
  CAT_POWERS,
  CatEvent,
  CatOrder,
  catPose,
  CatPowerId,
  createCatRuntime,
  offerCat,
  stepCat,
} from '../game/catPowers';
import { catCanStep, catStart, threadHole } from '../game/catWays';
import { bodyBlocker, type AdminBody } from '../game/adminBodies';
import { CatHud, CatHudSnapshot } from './CatHud';
import { SanctuaryViewportCrest } from './SanctuaryInstruments';
import { computeUiMood, yawToHeadingDeg } from '../game/uiMood';
import {knownForms,spellBlocker,spellByKey,SPELLS,SPELL_RANGE,type SpellId} from '../game/spells';

/** Holding [8] this long asks for the great cat instead. */
const CAT_HOLD_MS = 450;
/** A cat's eyes are 35 cm above the ground, the scribe's 146 cm. */
const CAT_EYE_OFFSET = -1.11;
/** Somebody this near to the empty body calls the scribe back (tiles). */
/** A flight down the pit belongs to one run and one square; the party does not move while it lasts. */
const flightKey = (s: GameState) => `${s.seed}:${s.expeditionId ?? ''}:${s.floor}:${s.x},${s.y}`;

/** The scribe in the cat: her pose is the camera, here is what he has left behind. */
interface Soul {
  kind?:'cat'|'fly';
  /** A spider goes by the motion of `fly` but does not fly. */
  spider?:boolean;
  spell?:HostSpell;
  focus?:boolean;
  echoAt?:number;
  peckAt?:number;
  /** The thing in the jackdaw's beak. Only the viewport knows of it until it is let go (game/beakThings.ts). */
  carry?:string;
  /** The Admin Cella: no clock runs and nothing calls the mind back. */
  free?:boolean;
  /** The eyes have passed the window and are over the grounds (outdoorFlight.ts). */
  outside?:boolean;
  /** A winged body taken out of doors: the same open sky, with the mind's own body down in the same grounds. */
  sky?:boolean;
  /** The spider's form, what it has been hurt, and whether its one web is spun. */
  form?:'young'|'mother';
  hurt?:number;
  webbed?:boolean;
  targetId?:string;
  altitude?:number;
  flight?:FlyMotion;
  verticalPulse?:number;
  padPulse?:{forward:number;strafe:number;left:number};
  originFloor?:number;
  x: number;
  y: number;
  yaw: number;
  pitch: number;
  left: number;
  tile: string;
}

interface DungeonViewportProps {
  atmosphere: TitleAtmosphere;
  /** Where the frame meter writes, while it is asked for. */
  meterRef?: React.RefObject<HTMLElement | null>;
  stateRef: React.MutableRefObject<GameState>;
  animRef: React.MutableRefObject<ViewportAnimState>;
  hasHotspotAction: boolean;
  chunkReadyRef: React.MutableRefObject<(x: number, y: number) => boolean>;
  controlSettings: ControlSettings;
  modalOpen: boolean;
  onCanvasInteract: () => void;
  onMobileJump?: () => void;
  onMobileInventory?: () => void;
  onMobilePause?: () => void;
  onEnableMobileControls?: () => void;
  onTouchLayout?: (layout: TouchLayout) => void;
  onTouchStart?: () => void;
  onCatInteract: () => void;
  /** Puts the weapon and the shield away, or takes them out. */
  onWeaponsAway: (away: boolean) => void;
  onFreeStepTile: (dx: number, dy: number, leap?: boolean) => void;
  /** The free view has walked through the turn of the stair under the church onto the other floor. */
  onFreeStair: (to: { floor: number; x: number; y: number }) => void;
  /** The free view went through a door of the tower stair, or a quarter turn further along it. */
  onFreeTower: (to: TowerPlace) => void;
  onFreeSetDir: (dir: Direction) => void;
  /** The seats sat down on, or nothing while on one's feet. */
  sit: readonly Seat[] | null;
  onStandUp: () => void;
  actorIdsRef: React.MutableRefObject<ReadonlySet<string>>;
  onActorContacts: (falls: ActorContact[]) => void;
  onSplashes: (splashes: DripSplash[]) => void;
  onRealtimePlayerSwing: (
    style: RealtimeStrikeStyle,
    chargeRatio: number,
    targets: RealtimeMeleeTarget[],
    comboCount?: number
  ) => RealtimeMeleeHitResult[];
  onGiantWindup:(x:number,y:number)=>void;
  onRealtimeEnemyStrike: (
    enemyId: string,
    defense: { blocking: boolean; perfectParry: boolean; dodged: boolean }
  ) => 'parried' | 'dodged' | 'blocked' | 'hit' | 'miss';
  onRealtimeScribeAction: (
    action: RealtimeScribeActionId,
    targetEnemyId: string | null
  ) => { ok: boolean; interrupted: boolean };
  onRealtimeBleed: (enemyId: string) => void;
  onRealtimeConditionExpire: (enemyId: string, cond: EnemyCondition) => void;
  onRealtimeEnemyFled: (enemyId: string) => void;
  onRealtimeEnemyTileMoved: (enemyId: string, tx: number, ty: number) => void;
  onRealtimeDeathSave: () => void;
  onCatPower: (order: CatOrder) => void;
  onCatEvent: (event: CatEvent) => void;
  /** She stands on another square while the scribe looks through her eyes. */
  onCatSees: (x: number, y: number) => void;
  /** The scribe is back in his body. */
  onCatReturn: (touched: boolean) => void;
  onMuscaEnter: (id:string,spell:HostSpell)=>boolean;
  onMuscaReturn: (alarm:boolean,spell:HostSpell)=>void;
  onMuscaSees: (x:number,y:number)=>void;
  onAraneaLog: (text:string,tone:'narrative'|'warning'|'combo')=>void;
  onFlyField:(field:FlyField|null)=>void;
  onWingedField:(field:WingedField|null)=>void;
  onWingedAudio:(spell:WingedSpell|null,motion:{flying:boolean;speed01:number;wind?:number}|null,echo?:boolean)=>void;
  onBirdPeck:(host:string,target:string)=>void;
  onBirdBeak:(kind:'take'|'drop',thing:string,x:number,y:number,under:number)=>void;
  onMuscaMotion:(motion:ReturnType<typeof flyAcoustic>|null)=>void;
  /** The arrows of the panel: true when the free view takes the move over. */
  padRef: React.MutableRefObject<((move: PadMove) => boolean) | null>;
  /** Which seat was taken, for what only one seat can do (the model of the abbey from the armchair). */
  onSeatTaken?: (seat: Seat | null) => void;
  /** The author's fly put down over a place of the grounds: nothing, or why she cannot go. */
  flyToRef?: React.MutableRefObject<((at: FlyPerch) => string | null) | null>;
  /** The Admin Cella's panel puts the author into a body (adminBodies.ts); gives why it did not, or null. */
  embodyRef?: React.MutableRefObject<((body: AdminBody) => string | null) | null>;
  /** The pace right now, the held Shift included. */
  gaitNow: () => Gait;
  /** A jump from a button: the view does it, or a quick step when somebody is fighting. */
  jumpRef: React.MutableRefObject<(() => boolean) | null>;
  onJumpStart: () => void;
  /** Under the surface and back: the jump key while swimming. */
  onDive: () => void;
  /** The leap off the overhang: the jump key at its edge. */
  onRelief: () => void;
  /** The feet have struck the bottom of the pit; says how the landing went, or null if nothing happened. */
  onPitFall: (jumped: boolean) => { saved: boolean } | null;
  onLand: () => void;
  /** The swing of a thrown stone from a button: down, up, or given up. */
  throwRef: React.MutableRefObject<ThrowControls | null>;
  /** By turns a throw at the foe ahead goes to the dice; false when there is nobody to aim at. */
  onStoneAimed: (aim: StoneAim) => boolean;
  /** A stone that struck nobody has come down (metres); `walking` names those it has sent off in real time. */
  onStoneLanded: (spot: { x: number; z: number }, walking?: string[]) => void;
  /** What has just been said aloud: hung on a scroll in the picture. */
  heard?: HeardSpeech | null;
  /** The stone has left the hand; where it will come to rest (metres), or null when it is gone for good. */
  onStoneThrown: (rest: { x: number; z: number } | null) => void;
  onStoneSounds: (cues: SoundCue[]) => void;
  /** Counts the shots loosed from the sling; each starts a reload that runs in the fight's own time. */
  slingShots: number;
  onSlingReload: (busy: boolean) => void;
  /** A stone in the real-time fight has met a foe and will now lie `to`; null when it does the foe no harm. */
  onStoneStrike: (
    enemyId: string,
    zone: Zone,
    from: { x: number; z: number } | null,
    to: { x: number; z: number } | null
  ) => { damage: number; killed: boolean; resisted: boolean } | null;
}

export interface ThrowControls {
  press: (aim?: StoneAim) => boolean;
  release: () => void;
  cancel: () => void;
  /** Flies the picture of a throw the dice have decided, from the state it was thrown in; where the stone then
   * lies (metres), null when the water or a hole took it, undefined when there is nothing to show. */
  show: (before: GameState, enemyId: string, zone: Zone | undefined, say?: { text: string; tone: 'hit' | 'crit' | 'miss' }) => { x: number; z: number } | null | undefined;
}

const TONE_COLORS: Record<NonNullable<ViewportAnimState['floatingText']>['tone'], string> = {
  hit: '#f3d8a3',
  crit: '#ffcf6b',
  combo: '#ffb447',
  miss: '#96a5bd',
  heal: '#7ee0a8',
  fear: '#e8685c',
};

/** The keys that walk: they get a sitter to his feet. */
const WALK_KEYS = new Set(['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight']);

const FREE_KEYS = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'KeyQ',
  'KeyE',
  'KeyR',
  'KeyV',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'PageUp',
  'PageDown',
]);


export const DungeonViewport: React.FC<DungeonViewportProps> = ({
  atmosphere,
  meterRef,
  stateRef,
  animRef,
  hasHotspotAction,
  chunkReadyRef,
  controlSettings,
  modalOpen,
  onCanvasInteract,
  onMobileJump,
  onMobileInventory,
  onMobilePause,
  onEnableMobileControls,
  onTouchLayout,
  onTouchStart,
  onCatInteract,
  onWeaponsAway,
  onFreeStepTile,
  onFreeStair,
  onFreeTower,
  onFreeSetDir,
  sit,
  onStandUp,
  actorIdsRef,
  onActorContacts,
  onSplashes,
  onRealtimePlayerSwing,
  onGiantWindup,
  onRealtimeEnemyStrike,
  onRealtimeScribeAction,
  onRealtimeBleed,
  onRealtimeConditionExpire,
  onRealtimeEnemyFled,
  onRealtimeEnemyTileMoved,
  onRealtimeDeathSave,
  onCatPower,
  onCatEvent,
  onCatSees,
  onCatReturn,
  onMuscaEnter,onMuscaReturn,onMuscaSees,onAraneaLog,onFlyField,onMuscaMotion,onWingedAudio,onWingedField,onBirdPeck,onBirdBeak,
  padRef,
  onSeatTaken,flyToRef,embodyRef,
  gaitNow,
  jumpRef,
  onJumpStart,
  onLand,
  onDive,
  onRelief,
  onPitFall,
  throwRef,
  onStoneThrown,
  onStoneAimed,
  onStoneLanded,
  heard,
  onStoneSounds,
  slingShots,
  onSlingReload,
  onStoneStrike,
}) => {
  const onReliefRef = useRef(onRelief);
  onReliefRef.current = onRelief;
  const sitRef = useRef(sit);
  sitRef.current = sit;
  const standUpRef = useRef(onStandUp);
  standUpRef.current = onStandUp;
  const sittingRef = useRef<Sitting | null>(null);
  const seatTakenRef = useRef<Seat | null>(null);
  const onSeatTakenRef = useRef(onSeatTaken);
  onSeatTakenRef.current = onSeatTaken;
  // the director (docs/REZISER.md): his state, the take that is running, and the word to give the eyes back
  const directorRef = useRef(createDirector());
  const wingedPetsRef=useRef(new Map<string,WingedPet>());
  const flyPetsRef = useRef(new Map<string, FlyPet>());
  const flyPetsAtRef = useRef('');
  const takeSoundRef = useRef(0);
  const returnRef = useRef(false);
  const heldLookRef = useRef({ yaw: 0, pitch: 0 });
  const [directing, setDirecting] = useState(false);
  // While the take runs everything but the picture goes, and the first tap or key only brings one back
  useEffect(() => {
    if (!directing) return;
    const root = document.documentElement;
    root.dataset.uiDirector = 'fly';
    const swallow = (e: Event) => { e.stopImmediatePropagation(); if (e.cancelable) e.preventDefault(); };
    // the release and the click that follow a press belong to it
    const tail = ['pointerup', 'mouseup', 'touchend', 'click'] as const;
    const tap = (e: Event) => {
      swallow(e);
      returnRef.current = true;
      tail.forEach(t => window.addEventListener(t, swallow, { capture: true, passive: false }));
      window.setTimeout(() => tail.forEach(t => window.removeEventListener(t, swallow, true)), 700);
    };
    const key = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey || ['Shift', 'Control', 'Alt', 'Meta'].includes(e.key)) return;
      returnRef.current = true;
      // a walking key goes on to where it always goes, and gets him up
      if (!WALK_KEYS.has(e.code)) swallow(e);
    };
    const press = ['pointerdown', 'mousedown', 'touchstart'] as const;
    press.forEach(t => window.addEventListener(t, tap, { capture: true, passive: false }));
    window.addEventListener('keydown', key, true);
    return () => {
      delete root.dataset.uiDirector;
      press.forEach(t => window.removeEventListener(t, tap, true));
      window.removeEventListener('keydown', key, true);
    };
  }, [directing]);
  const onPitFallRef = useRef(onPitFall);
  onPitFallRef.current = onPitFall;
  const pitFallRef = useRef<PitFall | null>(null);
  const landingRef = useRef<Landing | null>(null);
  /** Which run and which square the flight began from: anything that changes them calls it off. */
  const pitFromRef = useRef('');
  const onDiveRef = useRef(onDive);
  onDiveRef.current = onDive;
  const swimHudRef = useRef<HTMLDivElement | null>(null);
  const [artStatus, setArtStatus] = useState<'loading' | 'ready' | 'degraded'>('loading');
  const [missing, setMissing] = useState<string[]>([]);
  const [dismissed, setDismissed] = useState(false);
  const [pointerLocked, setPointerLocked] = useState(false);

  const containerRef = useRef<HTMLDivElement | null>(null);
  const mountRef = useRef<HTMLDivElement | null>(null);
  const floatRef = useRef<HTMLDivElement | null>(null);
  /** The words hanging in the picture: state draws the scroll once, the loop moves it. */
  type Spoken = HeardSpeech & { born: number | null; mirrored: boolean };
  const [spoken, setSpoken] = useState<Spoken | null>(null);
  const spokenRef = useRef<Spoken | null>(null);
  const banderoleRef = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    // a view set up later does not bring back old words
    if (!heard || performance.now() - heard.at > 2000) return;
    // the low end goes toward the speaker's side of the picture
    const at = heard.speakerId ? rendererRef.current?.headOnScreen(heard.speakerId) : null;
    spokenRef.current = { ...heard, born: null, mirrored: !!at && at.x > 0.5 };
    setSpoken(spokenRef.current);
  }, [heard]);
  const impactRef = useRef<HTMLDivElement | null>(null);
  const diceRef = useRef<HTMLDivElement | null>(null);
  const diceValueRef = useRef<HTMLSpanElement | null>(null);
  const diceDetailRef = useRef<HTMLSpanElement | null>(null);
  const rendererRef = useRef<Dungeon3DRenderer | null>(null);
  const actorAudioRef = useRef(onActorContacts);
  actorAudioRef.current = onActorContacts;
  const splashAudioRef = useRef(onSplashes);
  splashAudioRef.current = onSplashes;

  const interactRef = useRef(onCanvasInteract);
  interactRef.current = onCanvasInteract;
  const catInteractRef = useRef(onCatInteract);
  catInteractRef.current = onCatInteract;
  const weaponsAwayRef = useRef(onWeaponsAway);
  weaponsAwayRef.current = onWeaponsAway;
  const freeStepRef = useRef(onFreeStepTile);
  freeStepRef.current = onFreeStepTile;
  const freeStairRef = useRef(onFreeStair);
  freeStairRef.current = onFreeStair;
  const freeTowerRef = useRef(onFreeTower);
  freeTowerRef.current = onFreeTower;
  const freeDirRef = useRef(onFreeSetDir);
  freeDirRef.current = onFreeSetDir;
  const gaitNowRef = useRef(gaitNow);
  gaitNowRef.current = gaitNow;
  const jumpStartRef = useRef(onJumpStart);
  jumpStartRef.current = onJumpStart;
  const landRef = useRef(onLand);
  landRef.current = onLand;
  /** The jump in the air, the breath after it, and how high it has lifted the eye. */
  const leapRef = useRef<Leap | null>(null);
  /** How high the feet are over the ground underfoot, and a jump asked for a moment too early. */
  const bodyRef = useRef(standing());
  const jumpWaitRef = useRef(0);
  const sinkRef = useRef({ impact: 0, t: SINK_SEC });
  const yardHudRef = useRef<HTMLDivElement | null>(null);
  const stoneThrownRef = useRef(onStoneThrown);
  stoneThrownRef.current = onStoneThrown;
  const stoneAimedRef = useRef(onStoneAimed);
  stoneAimedRef.current = onStoneAimed;
  const stoneLandedRef = useRef(onStoneLanded);
  stoneLandedRef.current = onStoneLanded;
  const aimRef = useRef<StoneAim>('body');
  const stoneSoundsRef = useRef(onStoneSounds);
  stoneSoundsRef.current = onStoneSounds;
  const stoneStrikeRef = useRef(onStoneStrike);
  stoneStrikeRef.current = onStoneStrike;
  const slingReloadRef = useRef(onSlingReload);
  slingReloadRef.current = onSlingReload;
  const slingBusyRef = useRef(false);
  /** When the swing began, or null; the breath after a throw; what the straw men have taken this visit. */
  const swingSinceRef = useRef<number | null>(null);
  const throwPauseRef = useRef(0);
  const swingBarRef = useRef<HTMLDivElement | null>(null);
  const tallyRef = useRef({ throws: 0, hits: 0, head: 0 });
  const fpsRef = useRef(60);
  const leapRestRef = useRef(0);
  const leapLiftRef = useRef(0);
  const settingsRef = useRef(controlSettings);
  settingsRef.current = controlSettings;
  const modalOpenRef = useRef(modalOpen);
  modalOpenRef.current = modalOpen;

  const rtCallbacksRef = useRef({
    onRealtimePlayerSwing,
    onGiantWindup,
    onRealtimeEnemyStrike,
    onRealtimeScribeAction,
    onRealtimeBleed,
    onRealtimeConditionExpire,
    onRealtimeEnemyFled,
    onRealtimeEnemyTileMoved,
    onRealtimeDeathSave,
    onCatPower,
    onCatEvent,
    onCatSees,
    onCatReturn,
  onMuscaEnter,onMuscaReturn,onMuscaSees,onAraneaLog,onFlyField,onMuscaMotion,onWingedAudio,onWingedField,onBirdPeck,onBirdBeak,
  });
  rtCallbacksRef.current = {
    onRealtimePlayerSwing,
    onGiantWindup,
    onRealtimeEnemyStrike,
    onRealtimeScribeAction,
    onRealtimeBleed,
    onRealtimeConditionExpire,
    onRealtimeEnemyFled,
    onRealtimeEnemyTileMoved,
    onRealtimeDeathSave,
    onCatPower,
    onCatEvent,
    onCatSees,
    onCatReturn,
  onMuscaEnter,onMuscaReturn,onMuscaSees,onAraneaLog,onFlyField,onMuscaMotion,onWingedAudio,onWingedField,onBirdPeck,onBirdBeak,
  };

  const heldKeysRef = useRef<Set<string>>(new Set());
  const suppressClickUntilRef = useRef(0);
  const touchRef = useRef(new TouchInput());
  const touchStickRef = useRef<HTMLDivElement | null>(null);
  const [touchDevice, setTouchDevice] = useState(() => {
    if (typeof window === 'undefined') return false;
    return detectTouchDevice(navigator.maxTouchPoints ?? 0,
      matchMedia('(any-pointer: coarse)').matches || matchMedia('(pointer: coarse)').matches,
      matchMedia('(max-width: 1023px), (max-height: 600px)').matches,
      matchMedia('(display-mode: standalone), (display-mode: fullscreen)').matches);
  });
  const [touchMenuOpen, setTouchMenuOpen] = useState(false);
  const [oneHandHudOpen, setOneHandHudOpen] = useState(false);
  // Mobile combat panel starts folded, but its original controls stay accessible with Boj.
  const [mobileCombatDockOpen, setMobileCombatDockOpen] = useState(false);
  useEffect(() => {
    const seenTouch = (e: PointerEvent) => { if (e.pointerType === 'touch') setTouchDevice(true); };
    const queries = ['(any-pointer: coarse)', '(pointer: coarse)', '(max-width: 1023px), (max-height: 600px)', '(display-mode: standalone), (display-mode: fullscreen)'].map(q => matchMedia(q));
    const refresh = () => {
      if (detectTouchDevice(navigator.maxTouchPoints ?? 0, queries[0].matches || queries[1].matches, queries[2].matches, queries[3].matches)) setTouchDevice(true);
    };
    window.addEventListener('pointerdown', seenTouch, { passive: true, capture: true });
    queries.forEach(q => q.addEventListener('change', refresh));
    return () => {
      window.removeEventListener('pointerdown', seenTouch, true);
      queries.forEach(q => q.removeEventListener('change', refresh));
    };
  }, []);
  const drawTouchStick = useCallback(() => {
    const input = touchRef.current, stick = touchStickRef.current, root = containerRef.current;
    if (!stick || !root) return;
    if (!input.moveFinger) {
      stick.dataset.active = 'false';
      // Restore CSS idle anchor; do not leave the old finger position on screen.
      stick.style.removeProperty('left');
      stick.style.removeProperty('top');
      stick.style.removeProperty('--touch-radius');
      stick.style.removeProperty('--knob-x');
      stick.style.removeProperty('--knob-y');
      return;
    }
    const rect = root.getBoundingClientRect();
    stick.style.left = `${input.moveFinger.x - rect.left}px`;
    stick.style.top = `${input.moveFinger.y - rect.top}px`;
    stick.style.setProperty('--touch-radius', `${input.radius}px`);
    stick.style.setProperty('--knob-x', `${input.knobX}px`);
    stick.style.setProperty('--knob-y', `${input.knobY}px`);
    stick.dataset.active = 'true';
  }, []);
  const clearTouch = useCallback(() => {
    const ids = touchRef.current.reset();
    if (!ids.length) return;
    suppressClickUntilRef.current = performance.now() + 450;
    const root = containerRef.current;
    for (const id of ids) {
      try { if (root?.hasPointerCapture(id)) root.releasePointerCapture(id); } catch { /* gesture already cancelled */ }
    }
    drawTouchStick();
  }, [drawTouchStick]);
  useEffect(() => {
    // Orientation / layout changes invalidate the old anchor; never resume a held gesture.
    const root = containerRef.current;
    const ro = root && typeof ResizeObserver !== 'undefined' ? new ResizeObserver(clearTouch) : null;
    if (root) ro?.observe(root);
    window.addEventListener('blur', clearTouch);
    window.addEventListener('resize', clearTouch);
    document.addEventListener('visibilitychange', clearTouch);
    return () => {
      ro?.disconnect();
      window.removeEventListener('blur', clearTouch);
      window.removeEventListener('resize', clearTouch);
      document.removeEventListener('visibilitychange', clearTouch);
      clearTouch();
    };
  }, [clearTouch]);
  const atmosphereRef = useRef(atmosphere);
  atmosphereRef.current = atmosphere;
  const freePoseRef = useRef<FreeCameraPose>(createFreeCameraFromState(stateRef.current));
  const rtRef = useRef<RealtimeCombatRuntime>(createRealtimeCombatRuntime(stateRef.current));
  const stanceAccumRef=useRef({dx:0,dy:0,at:0});
  useEffect(() => {
    if (!slingShots) return;
    rtRef.current.player.slingReload = SLING_RELOAD_SEC;
    slingBusyRef.current = true;
  }, [slingShots]);
  const catRef = useRef(createCatRuntime());
  const soulRef = useRef<Soul | null>(null);
  const glideRef = useRef<PadGlide | null>(null);
  // on the tower stair: the metres of its path, and the metres the state was last told of
  const climbRef = useRef<{ c: Climb; saved: number } | null>(null);
  const climbRestRef = useRef(0);
  const catHoldRef = useRef<number | null>(null);
  const flyFieldAt=useRef(0);
  const muscaSoundAt=useRef(0);
  const [wingedHud,setWingedHud]=useState<{spell:WingedSpell;hud:MuscaSnapshot;focus:boolean;echo:number;beak?:'take'|'drop'}|null>(null);
  const [wingedWhy,setWingedWhy]=useState<Partial<Record<WingedSpell,string|null>>>({});
  const [muscaHud,setMuscaHud]=useState<MuscaSnapshot|null>(null);
  const [muscaWhy,setMuscaWhy]=useState<string|null>('Žádná živá moucha do 3 polí');
  const [araneaHud,setAraneaHud]=useState<AraneaSnapshot|null>(null);
  const [araneaWhy,setAraneaWhy]=useState<string|null>('Žádný pavouček do 3 polí');
  const [catHud, setCatHud] = useState<CatHudSnapshot | null>(null);
  const lastHeadingDegRef = useRef<number | null>(null);
  const rtVisualEnemiesRef = useRef<Map<string, RealtimeEnemyRenderSnapshot>>(new Map());
  const lastHudPushRef = useRef(0);
  const [rtHud, setRtHud] = useState<RealtimeHudSnapshot>(() =>
    buildRealtimeHudSnapshot(rtRef.current, stateRef.current, freePoseRef.current.x, freePoseRef.current.y)
  );

  useEffect(() => {
    const root = document.documentElement;
    if (catHud?.soulLeft != null) root.dataset.uiEmbodiment = (muscaHud||wingedHud)?'fly':araneaHud?'spider':'cat';
    else delete root.dataset.uiEmbodiment;
    return () => {
      delete root.dataset.uiEmbodiment;
    };
  }, [catHud?.soulLeft != null,!!muscaHud,!!araneaHud,!!wingedHud]);

  const lastSyncRef = useRef<{ floor: number; x: number; y: number; mode: ControlSettings['cameraMode']; level?: ReliefLevel; dive?: boolean }>({
    floor: stateRef.current.floor,
    x: stateRef.current.x,
    y: stateRef.current.y,
    mode: controlSettings.cameraMode,
    level: onLevel(stateRef.current),
  });

  const dragRef = useRef<{
    active: boolean;
    pointerId: number;
    startX: number;
    startY: number;
    lastX: number;
    lastY: number;
    moved: boolean;
  }>({
    active: false,
    pointerId: -1,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
  });


  const isRealtime3D = controlSettings.combatMode === 'realtime3d';
  const isFree3D = controlSettings.cameraMode === 'free3d' || isRealtime3D;
  const touchEnabled = controlSettings.touchControls !== false && isFree3D;
  const oneHand = controlSettings.touchLayout === 'onehand';
  useEffect(() => {
    clearTouch();
    setTouchMenuOpen(false);
    setOneHandHudOpen(false);
    setMobileCombatDockOpen(false);
  }, [oneHand, touchEnabled, clearTouch]);
  useEffect(() => {
    if (!touchEnabled || modalOpen || stateRef.current.mode !== 'playing' ||
        stateRef.current.activeEnemyId || stateRef.current.activeContainerId || stateRef.current.activeInscription ||
        artStatus === 'loading' || (artStatus === 'degraded' && !dismissed)) {
      clearTouch();
      setTouchMenuOpen(false);
    }
  }, [touchEnabled, modalOpen, stateRef.current.mode, stateRef.current.activeEnemyId,
      stateRef.current.activeContainerId, stateRef.current.activeInscription, artStatus, dismissed, clearTouch]);

  const outsideRef=useRef<{of:GameState;view:GameState}|null>(null);
  /** The game as the eyes see it: from the grounds while a fly is out there, otherwise as it is. */
  const seen=useCallback(():GameState=>{
    const st=stateRef.current;
    if(!soulRef.current?.outside)return st;
    if(outsideRef.current?.of!==st)outsideRef.current={of:st,view:flightView(st)};
    return outsideRef.current.view;
  },[stateRef]);
  const flyWorld = useCallback(():FlyWorld=>{
    const st=stateRef.current,r=rendererRef.current;
    if(soulRef.current?.outside||soulRef.current?.sky){
      const view=seen();
      return outdoorWorld(view,(o,d,l)=>r?.muscaProbe(view,o,d,l),()=>!!r?.muscaGeometry(view));
    }
    const walk=(x:number,y:number)=>isFreeTileWalkable(st,x,y,chunkReadyRef.current);
    return {geometry:!!r?.muscaGeometry(st),probe:(o,d,l)=>r?.muscaProbe(st,o,d,l),
      valid:(a,b)=>walk(Math.floor(b.x/TILE_METERS),Math.floor(b.z/TILE_METERS))&&muscaSight(st.floor,a.x/TILE_METERS,a.z/TILE_METERS,b.x/TILE_METERS,b.z/TILE_METERS,walk),
      ground:p=>terrainHeight(st,p.x,p.z)};
  },[stateRef,chunkReadyRef,seen]);
  const snapMusca=useCallback(()=>{
    const soul=soulRef.current,pose=freePoseRef.current;
    if(!soul?.flight)return;
    flyTurn(soul.flight,pose.yaw);
    if(soul.spider?toggleSpider(soul.flight as SpiderMotion,flyWorld(),pose.pitch):toggleFlySnap(soul.flight,flyWorld(),pose.pitch)){
      pose.x=soul.flight.position.x/TILE_METERS;pose.y=soul.flight.position.z/TILE_METERS;
      pose.pitch=0;pose.muscaView=flyView(soul.flight,0);soul.verticalPulse=0;
    }else animRef.current.floatingText={text:'Povrch není na dosah',tone:'miss',life:1};
  },[flyWorld,animRef]);
  const snapMuscaRef=useRef(snapMusca);snapMuscaRef.current=snapMusca;
  const araneaNo=(text:string)=>{animRef.current.floatingText={text,tone:'miss',life:1};};
  /** F: the young one and the broodmother, the second degree only. */
  const morphSpider=useCallback(()=>{
    const soul=soulRef.current,st=stateRef.current;
    if(!soul?.spider||!soul.flight)return;
    const f=soul.flight as SpiderMotion,w=flyWorld(),to=soul.form==='mother'?'young':'mother';
    if(to==='mother'){
      if(st.aranea!==2&&!soul.free)return araneaNo('Matka až po studiu spisu');
      const why=morphBlocker(f,w);if(why)return araneaNo(why);
    }else if(!onFloor(f))return araneaNo('Proměna jen na pevné zemi');
    soul.form=to;setForm(f,to,w.ground(f.position));
    freePoseRef.current.muscaView=flyView(f,freePoseRef.current.pitch);
  },[flyWorld,stateRef]);
  const morphRef=useRef(morphSpider);morphRef.current=morphSpider;
  /** R: the mother's one thread. It goes where she looks. */
  const spinWeb=useCallback(()=>{
    const soul=soulRef.current,st=stateRef.current,rt=rtRef.current;
    if(!soul?.spider||soul.form!=='mother')return araneaNo('Síť spřádá jen matka');
    if(soul.webbed)return araneaNo('Síť je už spotřebovaná');
    const foe=webTarget(st,rt,freePoseRef.current,(x,y)=>isFreeTileWalkable(st,x,y,chunkReadyRef.current),soul.targetId);
    if(!foe)return araneaNo('Před tebou není nikdo na dosah');
    soul.webbed=true;bind(rt,foe.id);
    rtCallbacksRef.current.onAraneaLog(`Síť sevřela: ${foe.name}. Nehne se a nesáhne, dokud se nevytrhne (${WEB.seconds} s).`,'combo');
  },[stateRef,chunkReadyRef]);
  const webRef=useRef(spinWeb);webRef.current=spinWeb;
  const wingedSense=()=>{
    const soul=soulRef.current;if(!soul?.spell||!isWingedSpell(soul.spell))return;
    if(soul.spell==='monedula'){soul.focus=!soul.focus;return;}
    const now=performance.now()/1000;if(now-(soul.echoAt??-100)<1.2)return;
    soul.echoAt=now;rtCallbacksRef.current.onWingedAudio('vespertilio',null,true);
  };
  const birdPeck=()=>{
    const soul=soulRef.current,st=stateRef.current,rt=rtRef.current,pose=freePoseRef.current;
    if(soul?.spell!=='monedula'||!soul.flight||!soul.targetId)return;
    const now=performance.now()/1000;if(now-(soul.peckAt??-100)<1.0)return;
    const view=flyView(soul.flight,pose.pitch);
    const candidates=st.enemies.filter(e=>e.floor===st.floor&&!e.defeated&&e.hp>0&&!isWingedFriend(e)&&!isCellaSpider(e)&&!isFriendlyFly(e));
    const hits=candidates.flatMap(e=>{const a=rt.enemies.get(e.id);if(!a)return [];
     const dx=(a.wx-pose.x)*TILE_METERS,dz=(a.wz-pose.y)*TILE_METERS,dy=(a.wy??.65)-soul.flight!.position.y;
     const dist=Math.hypot(dx,dy,dz);
     return dist<=.7&&dist>.001&&(dx*view.forward.x+dy*view.forward.y+dz*view.forward.z)/dist>.65&&muscaSight(st.floor,pose.x,pose.y,a.wx,a.wz,(x,y)=>isFreeTileWalkable(st,x,y,chunkReadyRef.current))?[{e,dist}]:[];
    }).sort((a,b)=>a.dist-b.dist);
    if(!hits.length)return araneaNo('Nic na dosah zobáku');
    soul.peckAt=now;rtCallbacksRef.current.onBirdPeck(soul.targetId,hits[0].e.id);
  };
  /** R for the jackdaw: lets go what it holds, takes what lies by its beak, otherwise pecks. */
  const birdBeak=()=>{
    const soul=soulRef.current,st=stateRef.current;
    if(soul?.spell!=='monedula'||!soul.flight)return;
    const at=soul.flight.position,x=at.x/TILE_METERS,y=at.z/TILE_METERS;
    if(soul.carry){
      if(soul.outside||!canLetGo(st,st.floor,x,y))return araneaNo('Tady ji pustit nemůžeš');
      const under=flyWorld().probe(at,at.clone().set(0,-1,0),12);
      const id=soul.carry;soul.carry=undefined;
      rtCallbacksRef.current.onBirdBeak('drop',id,x,y,under?under.point.y-terrainHeight(st,at.x,at.z):0);return;
    }
    const lying=soul.outside?null:beakInReachOfBird(st,st.floor,x,y,at.y-terrainHeight(st,at.x,at.z));
    if(!lying)return birdPeck();
    soul.carry=lying.thing.id;rtCallbacksRef.current.onBirdBeak('take',lying.thing.id,x,y,0);
  };
  /** What R would do with a thing just now, for the button on the bird's frame. */
  const beakOffer=():'take'|'drop'|undefined=>{
    const soul=soulRef.current,st=stateRef.current;
    if(soul?.spell!=='monedula'||!soul.flight||soul.outside)return soul?.carry?'drop':undefined;
    const at=soul.flight.position;
    return soul.carry?'drop':beakInReachOfBird(st,st.floor,at.x/TILE_METERS,at.z/TILE_METERS,at.y-terrainHeight(st,at.x,at.z))?'take':undefined;
  };
  const birdBeakRef=useRef(birdBeak);birdBeakRef.current=birdBeak;
  const wingedSenseRef=useRef(wingedSense);wingedSenseRef.current=wingedSense;
  const birdPeckRef=useRef(birdPeck);birdPeckRef.current=birdPeck;
  // captured, so that the plain F never also reaches the page's own "interact" key
  useEffect(()=>{
    const key=(e:KeyboardEvent)=>{
      if(!(soulRef.current?.spider||soulRef.current?.spell&&isWingedSpell(soulRef.current.spell))||stateRef.current.mode!=='playing'||(e.code!=='KeyF'&&e.code!=='KeyR')||e.ctrlKey||e.metaKey||e.altKey)return;
      e.preventDefault();e.stopImmediatePropagation();
      if(!e.repeat){const soul=soulRef.current;if(soul?.spider)(e.code==='KeyF'?morphRef:webRef).current();else if(e.code==='KeyF')wingedSenseRef.current();else if(soul?.spell==='monedula')birdBeakRef.current();pushHudRef.current();}
    };
    window.addEventListener('keydown',key,true);return()=>window.removeEventListener('keydown',key,true);
  },[stateRef]);

  const pushHudNow = useCallback(() => {
    const pose = soulRef.current ?? freePoseRef.current;
    lastHudPushRef.current = performance.now();
    setRtHud(buildRealtimeHudSnapshot(rtRef.current, stateRef.current, pose.x, pose.y));
    const walk = (tx: number, ty: number) => isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);
    const offers = offerCat(catRef.current, rtRef.current, stateRef.current, pose.x, pose.y, walk);
    const soul=soulRef.current, live=freePoseRef.current, st=stateRef.current, rt=rtRef.current;
    if(soul?.kind==='fly'&&soul.spell&&isWingedSpell(soul.spell)){
      const e=st.enemies.find(e=>e.id===soul.targetId);
      setAraneaHud(null);setMuscaHud(null);
      setWingedHud({spell:soul.spell,focus:!!soul.focus,beak:beakOffer(),echo:Math.max(0,1.2-(performance.now()/1000-(soul.echoAt??-100))),hud:{left:soul.left,hp:e?.hp??0,maxHp:e?.maxHp??1,heading:'',altitude:soul.altitude??1,surface:soul.flight?flySurface(soul.flight):'air'}});
    }else if(soul?.kind==='fly'&&soul.spider){
      setWingedHud(null);
      const e=st.enemies.find(e=>e.id===soul.targetId),f=soul.flight as SpiderMotion;
      setMuscaHud(null);
      const form=soul.form??'young',max=formHp(form);
      setAraneaHud({cellaTheme:cellaBestiaryTheme(st.floor,e,'spider'),form,left:soul.left,hp:Math.max(0,max-(soul.hurt??0)),maxHp:max,level:soul.free||st.aranea===2?2:1,web:!!soul.webbed,heading:['S','V','J','Z'][yawToCardinal(Math.atan2(f.heading.z,f.heading.x))],
        surface:spiderSurface(f),tremors:tremorsAround(st,rt,flyPetsRef.current,soul.targetId,live,form)});
    }else if(soul?.kind==='fly'){
      setWingedHud(null);setAraneaHud(null);
      const e=st.enemies.find(e=>e.id===soul.targetId);
      const motion=[...rt.enemies.values()].filter(a=>a.id!==soul.targetId&&['chase','orbit','strike','fleeing'].includes(a.aiState))
        .map(a=>({a,d:Math.hypot(a.wx-live.x,a.wz-live.y)})).filter(({a,d})=>d<=3.5&&muscaSight(st.floor,live.x,live.y,a.wx,a.wz,walk)).sort((a,b)=>a.d-b.d)[0];
      const angle=motion?normalizeAngle(Math.atan2(motion.a.wz-live.y,motion.a.wx-live.x)-live.yaw):undefined;
      const warning=angle===undefined||soul.outside?undefined:Math.abs(angle)<.55?'vpředu':Math.abs(angle)>2.6?'vzadu':angle>0?'vpravo':'vlevo';
      setMuscaHud({outside:soul.outside,cellaTheme:cellaBestiaryTheme(st.floor,e,'fly'),left:soul.left,altitude:soul.altitude??1,hp:e?.hp??0,maxHp:e?.maxHp??10,heading:['S','V','J','Z'][yawToCardinal(soul.flight?Math.atan2(soul.flight.heading.z,soul.flight.heading.x):live.yaw)],surface:soul.flight?flySurface(soul.flight):'air',warning});
    }else{
      setMuscaHud(null);setAraneaHud(null);setWingedHud(null);
      setWingedWhy(Object.fromEntries(WINGED_SPELLS.map(spell=>{const o=flightFree(st,undefined,spell)?freeOffer(rt,spell):muscaTarget(st,rt,live,walk,spell);return [spell,'why' in o?o.why:null];})));
      const offer=flightFree(st)?freeOffer(rt):muscaTarget(st,rt,live,walk),web=flightFree(st,undefined,'aranea')?freeOffer(rt,'aranea'):muscaTarget(st,rt,live,walk,'aranea');
      setMuscaWhy('why' in offer?offer.why:null);setAraneaWhy('why' in web?web.why:null);
    }
    setCatHud({
      ...offers,
      warn: catRef.current.warn?.angle ?? null,
      soulLeft: soulRef.current ? soulRef.current.left : null,
    });
  }, [stateRef, chunkReadyRef]);

  const pushHudRef = useRef(pushHudNow);
  pushHudRef.current = pushHudNow;

  const leaveCat = useCallback((touched: boolean) => {
    const soul = soulRef.current;
    if (!soul) return;
    soulRef.current = null;
    const rt=rtRef.current;
    if(soul.kind==='fly'){
      rtCallbacksRef.current.onMuscaMotion(null);rtCallbacksRef.current.onWingedAudio(null,null);
      delete rt.possessedEnemyId;
      // The fly survives at its last legal location. Never relocate across a floor transition or on top of the party.
      const current=freePoseRef.current, st=stateRef.current, tx=Math.floor(current.x),ty=Math.floor(current.y);
      const actor=soul.targetId?rt.enemies.get(soul.targetId):undefined;
      const friend=actor&&st.enemies.find(e=>e.id===actor.id&&isFriendlyFly(e));
      if(actor&&friend){
        // A friend goes on from where one left her; taken out of her room, she is back at her own place.
        const at=soul.flight?.position,stays=!soul.outside&&!!at&&inFlyRoom(flyHome(st,friend),at.x,at.z);
        actor.wx=stays?at!.x/TILE_METERS:friend.x+.5;actor.wz=stays?at!.z/TILE_METERS:friend.y+.5;actor.wy=stays?at!.y:undefined;
        actor.vx=actor.vz=0;flyPetsRef.current.delete(actor.id);
      }else if(actor&&soul.spell&&isWingedSpell(soul.spell)){
        const home=st.enemies.find(e=>e.id===actor.id);if(home){actor.wx=home.x+.5;actor.wz=home.y+.5;actor.wy=undefined;actor.vx=actor.vz=0;}wingedPetsRef.current.delete(actor.id);
      }else if(actor&&soul.spider&&st.enemies.some(e=>e.id===actor.id&&isCellaSpider(e))){
        // The friend comes down where it was left, so long as that is still in its room.
        const at=soul.flight?.position,home=st.enemies.find(e=>e.id===actor.id)!;
        const stays=!!at&&inFlyRoom({perches:[],...roomBox(st,home.x,home.y)},at.x,at.z)&&isFreeTileWalkable(st,Math.floor(at.x/TILE_METERS),Math.floor(at.z/TILE_METERS),chunkReadyRef.current);
        actor.roams=true;actor.wx=stays?at!.x/TILE_METERS:home.x+.5;actor.wz=stays?at!.z/TILE_METERS:home.y+.5;actor.wy=undefined;actor.vx=actor.vz=0;
      }else if(actor&&st.floor===soul.originFloor&&st.mode==='playing'&&isFreeTileWalkable(st,tx,ty,chunkReadyRef.current)&&
        !(tx===st.x&&ty===st.y)&&!st.enemies.some(e=>e.id!==actor.id&&!e.defeated&&e.floor===st.floor&&e.x===tx&&e.y===ty)){
        actor.wx=current.x;actor.wz=current.y;actor.vx=actor.vz=0;
        rtCallbacksRef.current.onRealtimeEnemyTileMoved(actor.id,tx,ty);
      }
    }
    glideRef.current = null;
    heldKeysRef.current.clear();
    clearTouch();
    const pose = freePoseRef.current;
    pose.x = soul.x;
    pose.y = soul.y;
    pose.yaw = soul.yaw;
    pose.pitch = soul.pitch;
    pose.eyeOffsetY = getTileEyeOffsetY(stateRef.current, Math.floor(soul.x), Math.floor(soul.y));
    pose.muscaView=undefined;
    pose.bobAmp = 0;
    if(soul.kind==='fly')rtCallbacksRef.current.onMuscaReturn(touched,soul.spell??(soul.spider?'aranea':'musca'));else rtCallbacksRef.current.onCatReturn(touched);
    pushHudRef.current();
  }, [stateRef, clearTouch]);
  const leaveCatRef = useRef(leaveCat);
  leaveCatRef.current = leaveCat;

  const canControlFree3DNow = useCallback(() => {
    const s = stateRef.current;
    const cfg = settingsRef.current;
    return (
      (cfg.cameraMode === 'free3d' || cfg.combatMode === 'realtime3d') &&
      s.mode === 'playing' &&
      !modalOpenRef.current &&
      !s.activeEnemyId &&
      !s.activeContainerId &&
      !s.activeInscription
    );
  }, [stateRef]);

  /** Whether a stone can be swung right now. */
  const mayThrow = useCallback(
    () => canThrowStone(stateRef.current) && !modalOpenRef.current && !soulRef.current && !pitFallRef.current && !sittingRef.current,
    [stateRef]
  );
  const pressThrow = useCallback((aim: StoneAim = 'body') => {
    if (swingSinceRef.current !== null || throwPauseRef.current > 0 || !mayThrow()) return false;
    aimRef.current = aim;
    swingSinceRef.current = performance.now();
    return true;
  }, [mayThrow]);
  const releaseThrow = useCallback(() => {
    const since = swingSinceRef.current;
    swingSinceRef.current = null;
    const renderer = rendererRef.current;
    if (since === null || !renderer || !mayThrow()) return;
    const s = stateRef.current;
    const live = settingsRef.current.combatMode === 'realtime3d';
    // by turns a foe in reach is met by the dice; with none the stone flies where the eye looks, and what it runs
    // into there it merely glances off, without a word of a hit
    if (!live && stoneAimedRef.current(aimRef.current)) return;
    // like a blow with the weapon, a throw ends the held breath of a tactical pause
    if (live && rtRef.current.tacticalPaused) rtRef.current.tacticalPaused = false;
    const moved = live ? rtRef.current.enemies : undefined;
    const flight = throwFrom(s, renderer.eye(), (performance.now() - since) / 1000 / CHARGE_SEC, Math.random, moved, live);
    const practice = practising(s);
    animRef.current.stone = { floor: s.floor, flight, t: 0, practice, live, say: !live && flight.hit && !practice ? null : undefined, lures: !practice };
    throwPauseRef.current = THROW_PAUSE_SEC;
    if (practice) tallyRef.current.throws++;
    stoneSoundsRef.current([{ id: 'cloth', gain: 0.7, near: true }]);
    stoneThrownRef.current(flight.rest && { x: flight.rest.x, z: flight.rest.z });
  }, [stateRef, animRef, mayThrow]);
  const cancelThrow = useCallback(() => {
    swingSinceRef.current = null;
  }, []);
  const showThrow = useCallback<ThrowControls['show']>((before, enemyId, zone, say) => {
    const renderer = rendererRef.current;
    const flight = renderer && shownThrow(before, renderer.eye(), enemyId, zone, Math.random);
    if (!flight) return undefined;
    const at = flight.hit?.at ?? flight.knocks[0]?.at ?? flight.duration;
    animRef.current.stone = { floor: before.floor, flight, t: 0, practice: false, live: false, say: say ? { ...say, at } : null };
    throwPauseRef.current = THROW_PAUSE_SEC;
    stoneSoundsRef.current([{ id: 'cloth', gain: 0.7, near: true }]);
    return flight.rest && { x: flight.rest.x, z: flight.rest.z };
  }, [animRef]);

  useEffect(() => {
    throwRef.current = { press: pressThrow, release: releaseThrow, cancel: cancelThrow, show: showThrow };
    return () => {
      throwRef.current = null;
    };
  }, [throwRef, pressThrow, releaseThrow, cancelThrow, showThrow]);

  // The key of the throw works on the squares as well as in the free view
  useEffect(() => {
    let held: string | null = null;
    const down = (e: KeyboardEvent) => {
      if (e.key.toLowerCase() !== THROW_KEY || e.repeat || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;
      // with Shift at the head
      if (!pressThrow(e.shiftKey ? 'head' : 'body')) return;
      e.preventDefault();
      held = e.code;
    };
    const up = (e: KeyboardEvent) => {
      if (e.code !== held) return;
      held = null;
      releaseThrow();
    };
    const drop = () => {
      held = null;
      cancelThrow();
    };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    window.addEventListener('blur', drop);
    document.addEventListener('visibilitychange', drop);
    return () => {
      window.removeEventListener('keydown', down);
      window.removeEventListener('keyup', up);
      window.removeEventListener('blur', drop);
      document.removeEventListener('visibilitychange', drop);
    };
  }, [pressThrow, releaseThrow, cancelThrow]);

  const handleSelectStyle = useCallback(
    (style: RealtimeStrikeStyle) => {
      if(!rtRef.current.player.charging) rtRef.current.player.style = directionMode(style);
      pushHudNow();
    },
    [pushHudNow]
  );

  const steerMeleeStance=useCallback((dx:number,dy:number)=>{
    const rt=rtRef.current, p=rt.player;
    if(settingsRef.current.combatMode!=='realtime3d'||p.charging||p.blocking||soulRef.current||settingsRef.current.weaponsAway||rt.tacticalPaused) return;
    if(dx===0&&dy===0)return;
    const a=stanceAccumRef.current, now=performance.now();
    if(now-a.at>180){a.dx=0;a.dy=0;}
    a.at=now;a.dx+=dx;a.dy+=dy;
    const mode=resolveModeFromMouseDelta(a.dx,a.dy,14);
    if(mode){a.dx=0;a.dy=0;if(p.style!==mode){p.style=mode;pushHudNow();}}
  },[pushHudNow]);

  const handleScribeSkill = useCallback(
    (action: RealtimeScribeActionId) => {
      const s = stateRef.current;
      if (settingsRef.current.combatMode !== 'realtime3d' || s.mode !== 'playing' || modalOpenRef.current || soulRef.current) return;
      if (s.activeContainerId || s.activeInscription || s.activeEnemyId) return;
      // a swimmer has no hands free for anything but a formula
      if (swimming(s) && !action.startsWith('spell_')) {
        animRef.current.floatingText = { text: 'Ve vodě to nejde', tone: 'miss', life: 1 };
        return;
      }
      const rt = rtRef.current;
      if (rt.player.scribeCooldowns[action] > 0.05) return;
      if(action==='spell_musca'||action==='spell_aranea'||action==='spell_vespertilio'||action==='spell_monedula'){
        const spell=action.slice(6) as HostSpell,spider=spell==='aranea',winged=isWingedSpell(spell);
        const pose=freePoseRef.current;
        const walk=(x:number,y:number)=>isFreeTileWalkable(s,x,y,chunkReadyRef.current);
        const free=flightFree(s,undefined,spell);
        const offer=free?freeOffer(rt,spell):muscaTarget(s,rt,pose,walk,spell);
        if('why' in offer||pitFallRef.current||leapRef.current||sittingRef.current||climbRef.current||rt.player.swingPhase!=='idle'){
          animRef.current.floatingText={text:'why' in offer?offer.why:'Nejprve se zastav na pevné zemi',tone:'miss',life:1};return;
        }
        if(!rtCallbacksRef.current.onMuscaEnter(offer.id,spell))return;
        rendererRef.current?.prepareMuscaGeometry(s);
        rt.player.charging=false;rt.player.chargeRatio=0;rt.player.chargeTime=0;rt.player.dodgeTimer=0;
        setShieldBlock(rt,s,false);rt.tacticalPaused=false;glideRef.current=null;heldKeysRef.current.clear();clearTouch();
        rt.possessedEnemyId=offer.id;
        const pet=flyPetsRef.current.get(offer.id);
        const wings=wingedPetsRef.current.get(offer.id);
        const from=wings?wings.motion.position.clone():pet?flyPetEyes(pet):{x:offer.x*TILE_METERS,y:terrainHeight(s,offer.x*TILE_METERS,offer.y*TILE_METERS)+1.04,z:offer.y*TILE_METERS};
        // a spider starts on its own feet, on the floor under it
        const actor=rt.enemies.get(offer.id),ax=(actor?.wx??offer.x)*TILE_METERS,az=(actor?.wz??offer.y)*TILE_METERS;
        const flight=spider?createSpiderMotion(ax,terrainHeight(s,ax,az),az,pose.yaw):createFlyMotion(from.x,from.y,from.z,pose.yaw,winged?FLYERS[spell]:FLYERS.musca);
        if(winged&&wings?.motion.normal){flight.normal=wings.motion.normal.clone();flight.heading.copy(wings.motion.heading);flight.yaw=wings.motion.yaw;}
        const eyes=flight.position,altitude=eyes.y-terrainHeight(s,eyes.x,eyes.z);
        soulRef.current={kind:'fly',spider,spell,free,sky:!spider&&s.floor===PRECINCT,targetId:offer.id,originFloor:s.floor,altitude,x:pose.x,y:pose.y,yaw:pose.yaw,pitch:pose.pitch,left:free?Infinity:MUSCA_SECONDS,tile:'',flight};
        pose.muscaView=flyView(flight,0);rtCallbacksRef.current.onMuscaMotion(spider||winged?null:flyAcoustic(0,0,false));
        pose.x=offer.x;pose.y=offer.y;pose.pitch=0;pose.eyeOffsetY=altitude-1.46;
        if(!free)rt.player.scribeCooldowns[action]=SCRIBE_COOLDOWNS[action];
        pushHudNow();return;
      }
      const targetId = rt.focusedEnemyId;
      const res = rtCallbacksRef.current.onRealtimeScribeAction(action, targetId);
      if (res.ok) {
        rt.player.scribeCooldowns[action] = SCRIBE_COOLDOWNS[action];
        if (res.interrupted && targetId) {
          const pose = freePoseRef.current;
          const isWalkable = (tx: number, ty: number) =>
            isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);
          staggerRuntimeEnemy(
            rt,
            targetId,
            pose.x,
            pose.y,
            action === 'scribe_trip' ? 2.4 : 1.5,
            action === 'scribe_trip' ? 0.28 : 0.2,
            isWalkable
          );
        }
        pushHudNow();
      } else if (action.startsWith('spell_')) {
        // A formula that did not happen says why, over the view
        const id = action.slice(6) as SpellId;
        const foe = id === 'lux' ? undefined : s.enemies.find((e) => e.id === targetId && !e.defeated && e.floor === s.floor);
        const why = spellBlocker(s, id, foe && Math.hypot(foe.x - s.x, foe.y - s.y) <= SPELL_RANGE[id] ? foe : null);
        if (why) animRef.current.floatingText = { text: why, tone: 'miss', life: 1 };
      }
    },
    [stateRef, chunkReadyRef, pushHudNow]
  );

  const handleCat = useCallback(
    (id: CatPowerId) => {
      const s = stateRef.current;
      const rt = rtRef.current;
      if (settingsRef.current.combatMode !== 'realtime3d' || !canControlFree3DNow() || soulRef.current) return;
      if (rt.tacticalPaused) rt.tacticalPaused = false;
      if (id === 'become' && rt.combatActive) return;
      const pose = freePoseRef.current;
      const walk = (tx: number, ty: number) => isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);
      const res = askCat(catRef.current, rt, s, id, pose.x, pose.y, pose.yaw, walk);
      if (!res) return;
      if ('why' in res) {
        animRef.current.floatingText = { text: res.why, tone: 'miss', life: 1 };
        return;
      }
      if (id === 'become') {
        rt.player.charging = false;
        setShieldBlock(rt, s, false);
        glideRef.current = null;
        soulRef.current = { kind:'cat', x: pose.x, y: pose.y, yaw: pose.yaw, pitch: pose.pitch, left: CAT_POWERS.become.seconds, tile: '' };
        // she takes over a step away from him, by the rules of her own walk
        const fx = Math.floor(pose.x), fy = Math.floor(pose.y);
        const step = (tx: number, ty: number) => catCanStep(stateRef.current, fx, fy, tx, ty) && (stateRef.current.floor !== 3 || chunkReadyRef.current(tx, ty));
        [pose.x, pose.y] = catStart(pose.x, pose.y, pose.yaw, (x, y) => step(Math.floor(x), Math.floor(y)) && !collidesAt(x, y, FREE_PLAYER_RADIUS, step));
      }
      rtCallbacksRef.current.onCatPower(res);
      pushHudNow();
    },
    [stateRef, animRef, chunkReadyRef, canControlFree3DNow, pushHudNow]
  );
  /** The one button: a tap asks for what fits, holding it for the great cat. While in her, any press leads back. */
  const pressCat = useCallback(
    (down: boolean) => {
      if (down) {
        if (soulRef.current) {
          leaveCat(false);
          return;
        }
        if (catHoldRef.current !== null) return;
        catHoldRef.current = window.setTimeout(() => {
          catHoldRef.current = -1;
          handleCat('giant');
        }, CAT_HOLD_MS);
        return;
      }
      const timer = catHoldRef.current;
      catHoldRef.current = null;
      if (timer === null || timer === -1) return;
      window.clearTimeout(timer);
      const pose = freePoseRef.current;
      const walk = (tx: number, ty: number) => isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);
      const { tap } = offerCat(catRef.current, rtRef.current, stateRef.current, pose.x, pose.y, walk);
      if (tap?.ready) handleCat(tap.id);
      else if (tap?.why) animRef.current.floatingText = { text: tap.why, tone: 'miss', life: 1 };
    },
    [stateRef, animRef, chunkReadyRef, handleCat, leaveCat]
  );

  // Into a body from the Admin Cella's panel (docs/VTELENI.md). The formulas go their own way, free there; the cat has none.
  useEffect(() => {
    if (!embodyRef) return;
    embodyRef.current = (body) => {
      const s = stateRef.current, rt = rtRef.current, pose = freePoseRef.current;
      const blocked = bodyBlocker(s, body);
      if (blocked) return blocked;
      if (soulRef.current) return 'Nejprve se vrať do svého těla';
      if (settingsRef.current.combatMode !== 'realtime3d') return 'Vtělení chce boj v reálném čase (Nastavení)';
      if (rt.player.swingPhase !== 'idle' || pitFallRef.current || leapRef.current || climbRef.current) return 'Nejprve se zastav na pevné zemi';
      sittingRef.current = null;
      animRef.current.seat = null;
      if (body !== 'felis') {
        handleScribeSkill(`spell_${body === 'mater' ? 'aranea' : body}`);
        // the handler keeps a ref of its own; what it refused it has already said over the view
        const soul = soulRef.current as Soul | null;
        if (!soul) return 'Teď to nejde';
        if (body === 'mater') {
          morphRef.current();
          pushHudRef.current();
          if (soul.form !== 'mother') return 'Matka se sem nevejde. Jsi v pavoučkovi, F ji zkusí jinde.';
        }
        return null;
      }
      rt.player.charging = false;
      setShieldBlock(rt, s, false);
      rt.tacticalPaused = false;
      glideRef.current = null;
      heldKeysRef.current.clear();
      clearTouch();
      soulRef.current = { kind: 'cat', free: true, x: pose.x, y: pose.y, yaw: pose.yaw, pitch: pose.pitch, left: Infinity, tile: '' };
      const fx = Math.floor(pose.x), fy = Math.floor(pose.y);
      const step = (tx: number, ty: number) => catCanStep(stateRef.current, fx, fy, tx, ty);
      [pose.x, pose.y] = catStart(pose.x, pose.y, pose.yaw, (x, y) => step(Math.floor(x), Math.floor(y)) && !collidesAt(x, y, FREE_PLAYER_RADIUS, step));
      rtCallbacksRef.current.onAraneaLog('„Felis.“ Díváš se očima kočky. Tady bez ceny a bez času.', 'narrative');
      pushHudRef.current();
      return null;
    };
    return () => { embodyRef.current = null; };
  }, [embodyRef, handleScribeSkill, animRef, stateRef, clearTouch]);

  // The model of the abbey sends the author's fly straight over a chosen place (docs/MODEL-KLASTERA.md).
  useEffect(() => {
    if (!flyToRef) return;
    flyToRef.current = (at) => {
      let soul = soulRef.current;
      if (soul && !(soul.kind === 'fly' && soul.free)) return 'Nejprve se vrať do svého těla';
      if (!soul) {
        if (settingsRef.current.combatMode !== 'realtime3d') return 'Let muškou chce boj v reálném čase (Nastavení)';
        // the eyes leave the chair at once, there is no getting up first
        sittingRef.current = null;
        animRef.current.seat = null;
        handleScribeSkill('spell_musca');
        soul = soulRef.current;
        if (!soul?.flight || soul.kind !== 'fly' || !soul.free) return 'Muška teď vzlétnout nemůže';
      }
      const f = soul.flight!, pose = freePoseRef.current;
      soul.outside = true;
      soul.padPulse = undefined;
      soul.verticalPulse = 0;
      placeFly(f, at);
      pose.x = at.x / TILE_METERS;
      pose.y = at.z / TILE_METERS;
      pose.yaw = f.yaw;
      pose.pitch = at.pitch;
      pose.muscaView = flyView(f, at.pitch);
      return null;
    };
    return () => { flyToRef.current = null; };
  }, [flyToRef, handleScribeSkill, animRef]);

  // The arrows under the picture walk in the free view too: they lead the camera, the squares follow it.
  useEffect(() => {
    padRef.current = (move) => {
      const cfg = settingsRef.current;
      if (cfg.cameraMode !== 'free3d' && cfg.combatMode !== 'realtime3d') return false;
      if (!canControlFree3DNow()) return false;
      // seated, the arrows that walk only get one to his feet
      if (sittingRef.current && move !== 'turn_left' && move !== 'turn_right') { standUpRef.current(); return true; }
      const flying=soulRef.current;
      if(flying?.flight){
        if(move==='turn_left'||move==='turn_right')freePoseRef.current.yaw=normalizeAngle(freePoseRef.current.yaw+(move==='turn_left'?-Math.PI/2:Math.PI/2));
        else flying.padPulse={forward:move==='forward'?1:move==='backward'?-1:0,strafe:move==='strafe_left'?-1:move==='strafe_right'?1:0,left:.24};
        return true;
      }
      const from = glideRef.current ?? freePoseRef.current;
      const glide = padGlide(freePoseRef.current, glideRef.current, move);
      const s = stateRef.current;
      // on a tower stair an arrow walks on to the next station; before its door the grid's own step takes it in
      const walking = move !== 'turn_left' && move !== 'turn_right';
      const flight = stairOf(s.relief);
      if (!soulRef.current && walking && flight && climbRef.current) {
        const stairway = climbRef.current.c, pose = freePoseRef.current;
        const along = Math.cos(pose.yaw - towerPoint(stairway.s, flight.id).yaw) >= 0 ? 1 : -1;
        const sense = move === 'backward' ? -along : along;
        const next = stationAt(stairway.s, flight.id) + sense;
        // the way he faces, so that the look goes into the right side of the bend
        stairway.sense = along;
        stairway.target = next >= flight.stations.length - 1 ? flight.path.length + 0.01 : next <= 0 ? -0.01 : flight.stations[next];
        return true;
      }
      // on the stair under the church the arrows lead along the middle of the flight, not of the squares
      // and into the niche of the tower past the pier beside its door
      const fromSquare = { x: Math.floor(from.x), y: Math.floor(from.y) }, toSquare = { x: Math.floor(glide.x), y: Math.floor(glide.y) };
      const spot = !soulRef.current && move !== 'turn_left' && move !== 'turn_right'
        ? towerArrow(s.floor, s.relief, fromSquare, toSquare) ?? stairArrow(s.floor, fromSquare, toSquare) : null;
      if (spot) { glide.x = spot.x / TILE_METERS; glide.y = spot.z / TILE_METERS; }
      const open = soulRef.current
        ? soulRef.current.kind==='fly'?isFreeTileWalkable(s,Math.floor(glide.x),Math.floor(glide.y),chunkReadyRef.current)&&!wallBetween(s.floor,Math.floor(from.x),Math.floor(from.y),Math.floor(glide.x),Math.floor(glide.y)):catCanStep(s, Math.floor(from.x), Math.floor(from.y), Math.floor(glide.x), Math.floor(glide.y))
        : isPartyTileWalkable(s, Math.floor(glide.x), Math.floor(glide.y), chunkReadyRef.current)
          || (gaitNowRef.current() !== 'sneak' && pitSquare(s, Math.floor(glide.x), Math.floor(glide.y)));
      if (pitFallRef.current || landingBusy(landingRef.current)) return true;
      // a door of the tower: not a square to glide into, the rules of the grid take him onto the stair
      if (!open) return Boolean(soulRef.current);
      // over a crack the arrow is an ordinary step, which says why it does not go
      if (!soulRef.current && crackBetween(s.floor, { x: Math.floor(from.x), y: Math.floor(from.y) }, { x: Math.floor(glide.x), y: Math.floor(glide.y) })) return false;
      glideRef.current = glide;
      return true;
    };
    return () => {
      padRef.current = null;
    };
  }, [padRef, stateRef, chunkReadyRef, canControlFree3DNow]);

  const startJump = useCallback(() => {
    const s = stateRef.current;
    const p = rtRef.current.player;
    if (!canControlFree3DNow() || soulRef.current || p.blocking || p.charging || swimming(s)) return false;
    if (sittingRef.current) { standUpRef.current(); return false; }
    if (pitFallRef.current || landingBusy(landingRef.current)) return false;
    // still in the air or just down: the press is kept for a moment and taken when the feet can
    if (leapRef.current || leapRestRef.current > 0 || !canJump(bodyRef.current)) {
      jumpWaitRef.current = BUFFER_SEC;
      return false;
    }
    // Nothing to hop over down the pit or up on the rock: at the edge the same key is the leap into the pool
    if (onLevel(s)) {
      if (reliefAction(s) !== 'jump') return false;
      onReliefRef.current();
      return true;
    }
    const pose = freePoseRef.current;
    const axes = movementAxes(heldKeysRef.current, touchRef.current.movement);
    let ahead = axes.forward;
    const side = axes.strafe;
    if (!ahead && !side) ahead = 1;
    const size = Math.hypot(ahead, side);
    const dx = (Math.cos(pose.yaw) * ahead - Math.sin(pose.yaw) * side) / size;
    const dy = (Math.sin(pose.yaw) * ahead + Math.cos(pose.yaw) * side) / size;
    const walkable = (tx: number, ty: number) => isPartyTileWalkable(s, tx, ty, chunkReadyRef.current);
    // A jump that reaches past the lip of the pit is a leap down into it
    const open = (tx: number, ty: number) => walkable(tx, ty) || pitSquare(s, tx, ty);
    if (s.floor === 3) {
      for (let d = 0.05; d <= JUMP_MAX; d += 0.05) {
        const x = pose.x + dx * d;
        const y = pose.y + dy * d;
        if (collidesAt(x, y, FREE_PLAYER_RADIUS, open)) break;
        if (pitOut(x, y) < PIT_LIP) {
          glideRef.current = null;
          pitFallRef.current = startPitLeap(pose.x, pose.y, dx, dy);
          pitFromRef.current = flightKey(s);
          animRef.current.falling = true;
          jumpStartRef.current();
          return true;
        }
      }
    }
    const len = jumpLength(pose.x, pose.y, dx, dy,
      (x, y) => collidesAt(x, y, FREE_PLAYER_RADIUS, walkable),
      (x, y) => crackDepth(s.floor, x, y, FREE_PLAYER_RADIUS) > 1e-9);
    glideRef.current = null;
    leapRef.current = takeOff(bodyRef.current, pose.x, pose.y, dx, dy, len, [...yardSolids(s), ...gardenSolids(s), ...monasterySolids(s),
      ...stairSolids(s, pose.x * TILE_METERS, pose.y * TILE_METERS)]);
    if (!leapRef.current) return false;
    jumpWaitRef.current = 0;
    jumpStartRef.current();
    return true;
  }, [canControlFree3DNow, stateRef, chunkReadyRef]);

  const dodgeOrJump = useCallback(() => {
    // In deep water the same key and button take the party under and back
    if (!soulRef.current && swimming(stateRef.current)) {
      if (!canControlFree3DNow()) return false;
      onDiveRef.current();
      return true;
    }
    const rt = rtRef.current;
    if (settingsRef.current.combatMode !== 'realtime3d' || !rt.combatActive) return startJump();
    if (!canControlFree3DNow() || soulRef.current || leapRef.current || pitFallRef.current || landingBusy(landingRef.current)) return false;
    if (sittingRef.current) { standUpRef.current(); return false; }
    rt.tacticalPaused = false;
    const { forward, strafe } = movementAxes(heldKeysRef.current, touchRef.current.movement);
    if (!triggerDodgeStep(rt, freePoseRef.current.yaw, forward, strafe)) return false;
    animRef.current.stepPulse = 0.7;
    pushHudNow();
    return true;
  }, [startJump, canControlFree3DNow, pushHudNow, animRef]);

  const startJumpRef = useRef(startJump);
  startJumpRef.current = startJump;

  useEffect(() => {
    jumpRef.current = dodgeOrJump;
    return () => {
      jumpRef.current = null;
    };
  }, [jumpRef, dodgeOrJump]);

  const handleToggleTacticalPause = useCallback(() => {
    if (settingsRef.current.combatMode !== 'realtime3d') return;
    const rt = rtRef.current;
    rt.tacticalPaused = !rt.tacticalPaused;
    if (rt.tacticalPaused) {
      cancelMelee(rt);
    }
    pushHudNow();
  }, [pushHudNow]);

  const handleQuickStrike = useCallback(() => {
    const s = stateRef.current;
    const rt = rtRef.current;
    if (settingsRef.current.combatMode !== 'realtime3d' || !canControlFree3DNow() || soulRef.current) return;
    if (rt.tacticalPaused) rt.tacticalPaused = false;
    weaponsAwayRef.current(false);
    if (startChargeAttack(rt, s)) {
      rt.player.chargeRatio = 0.65;
      releaseChargeAttack(rt, s);
      pushHudNow();
    }
  }, [stateRef, pushHudNow, canControlFree3DNow]);

  const handleToggleBlock = useCallback(
    (active: boolean) => {
      if (soulRef.current) return;
      if (active) weaponsAwayRef.current(false);
      setShieldBlock(rtRef.current, stateRef.current, active);
      pushHudNow();
    },
    [stateRef, pushHudNow]
  );

  // Release pointer lock cleanly whenever mode leaves free3d, turn-based combat starts, or any modal/pause opens
  useEffect(() => {
    const s = stateRef.current;
    const blocked =
      !isFree3D ||
      modalOpen ||
      s.mode !== 'playing' ||
      Boolean(s.activeEnemyId) ||
      Boolean(s.activeContainerId) ||
      Boolean(s.activeInscription);
    if (blocked) {
      heldKeysRef.current.clear();
      cancelMelee(rtRef.current);
      if (document.pointerLockElement && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch {
          // Ignore exit lock errors
        }
      }
    }
    if(!isRealtime3D) cancelMelee(rtRef.current);
  }, [isFree3D, isRealtime3D, modalOpen, stateRef]);

  // Pointer Lock + Mouse Combat + Keyboard listeners for Free 3D & Ultima Underworld II Real-Time Combat
  useEffect(() => {
    const onPointerLockChange = () => {
      const container = containerRef.current;
      const locked = Boolean(
        document.pointerLockElement &&
          container &&
          (document.pointerLockElement === container || container.contains(document.pointerLockElement))
      );
      setPointerLocked(locked);
      if (!locked) {
        heldKeysRef.current.clear();
        rtRef.current.player.charging = false;
        rtRef.current.player.chargeRatio=0;
        rtRef.current.player.blocking = false;
        stanceAccumRef.current={dx:0,dy:0,at:0};
      }
    };

    const isContainerPointerLocked = () => {
      const container = containerRef.current;
      return Boolean(
        document.pointerLockElement &&
          container &&
          (document.pointerLockElement === container || container.contains(document.pointerLockElement))
      );
    };

    const onMouseMove = (e: MouseEvent) => {
      if (!canControlFree3DNow()) return;
      if (!isContainerPointerLocked()) return;
      steerMeleeStance(e.movementX,e.movementY);
      const sens = settingsRef.current.mouseSensitivity;
      const ySign = settingsRef.current.invertY ? 1 : -1;
      const pose = freePoseRef.current;
      const dyaw = e.movementX * 0.0024 * sens;
      const dpitch = e.movementY * 0.0022 * sens * ySign;
      pose.yaw = normalizeAngle(pose.yaw + dyaw);
      pose.pitch = clampPitch(pose.pitch + dpitch);
      pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dyaw * 6));
      pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dpitch * 6));
    };

    const onMouseDown = (e: MouseEvent) => {
      if (!isContainerPointerLocked()) return;
      if (!canControlFree3DNow()) return;
      if (settingsRef.current.combatMode !== 'realtime3d' || soulRef.current) return;
      const rt = rtRef.current;
      const s = stateRef.current;
      if (e.button === 0) {
        if (rt.tacticalPaused) rt.tacticalPaused = false;
        // With the weapon away the left button is the free hand, until somebody attacks
        if (settingsRef.current.weaponsAway && !rt.combatActive) {
          if (rendererRef.current?.isPointOnCat(0.5, 0.5, s)) {
            rendererRef.current.petCat();
            catInteractRef.current();
          } else interactRef.current();
          return;
        }
        weaponsAwayRef.current(false);
        if (startChargeAttack(rt, s)) pushHudNow();
      } else if(e.button===1){
        e.preventDefault();
        if(rt.tacticalPaused)rt.tacticalPaused=false;
        weaponsAwayRef.current(false);
        if(!rt.player.charging && rt.player.swingPhase==='idle'){
          rt.player.style='thrust';
          if(startChargeAttack(rt,s))releaseChargeAttack(rt,s);
          pushHudNow();
        }
      } else if (e.button === 2) {
        if (rt.tacticalPaused) rt.tacticalPaused = false;
        weaponsAwayRef.current(false);
        setShieldBlock(rt, s, true);
        pushHudNow();
      }
    };

    const onMouseUp = (e: MouseEvent) => {
      if (settingsRef.current.combatMode !== 'realtime3d') return;
      const rt = rtRef.current;
      const s = stateRef.current;
      if (e.button === 0 && rt.player.charging) {
        if(!canControlFree3DNow()||soulRef.current){cancelMelee(rt);return;}
        if (releaseChargeAttack(rt, s)) pushHudNow();
      } else if (e.button === 2 && rt.player.blocking) {
        setShieldBlock(rt, s, false);
        pushHudNow();
      }
    };

    const onWheel = (e: WheelEvent) => {
      if (settingsRef.current.combatMode !== 'realtime3d') return;
      if (!canControlFree3DNow()) return;
      if (!isContainerPointerLocked() && !(e.target instanceof Node && mountRef.current?.contains(e.target))) return;
      const rt = rtRef.current;
      if(rt.player.charging || soulRef.current || Math.abs(e.deltaY)<4)return;
      rt.player.style=cycleMeleeMode(rt.player.style,e.deltaY>0?1:-1);
      pushHudNow();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      if (!canControlFree3DNow()) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.target instanceof HTMLElement && e.target.closest('input, textarea, select')) return;

      const isRt = settingsRef.current.combatMode === 'realtime3d';
      const rt = rtRef.current;
      const s = stateRef.current;

      // Y leads back out of the friend, and out of any body taken in the Admin Cella
      if(soulRef.current?.free&&soulRef.current.kind!=='fly'&&e.key.toLowerCase()==='y'){e.preventDefault();if(!e.repeat)leaveCatRef.current(false);return;}
      if(soulRef.current?.kind==='fly'){
        if(e.key.toLowerCase()==='y'){e.preventDefault();if(!e.repeat)leaveCatRef.current(false);return;}
        if(e.code==='KeyG'){e.preventDefault();if(!e.repeat){snapMuscaRef.current();pushHudRef.current();}return;}
        if(e.code==='Space'||e.code==='KeyX'){e.preventDefault();heldKeysRef.current.add(e.code);return;}
      }
      if (e.code === 'Home') {
        e.preventDefault();
        freePoseRef.current.pitch = 0;
        return;
      }

      if (isRt && !e.repeat && (e.code === 'Digit8' || e.code === 'Digit9')) {
        e.preventDefault();
        if (e.code === 'Digit8' || soulRef.current) pressCat(true);
        else handleCat('become');
        return;
      }
      if (isRt && !e.repeat && !soulRef.current) {
        if (e.code === 'Digit1') {
          e.preventDefault();
          if(!rt.player.charging) rt.player.style = e.shiftKey?'slash_left':'slash_right';
          pushHudNow();
          return;
        }
        if (e.code === 'Digit2') {
          e.preventDefault();
          if(!rt.player.charging) rt.player.style = e.shiftKey?'underhand':'overhead';
          pushHudNow();
          return;
        }
        if (e.code === 'Digit3') {
          e.preventDefault();
          if(!rt.player.charging) rt.player.style = 'thrust';
          pushHudNow();
          return;
        }
        if (e.code === 'Digit4') {
          e.preventDefault();
          handleScribeSkill('scribe_trip');
          return;
        }
        if (e.code === 'Digit5') {
          e.preventDefault();
          handleScribeSkill('player_smoke');
          return;
        }
        if (e.code === 'Digit6') {
          e.preventDefault();
          handleScribeSkill('player_bandage');
          return;
        }
        if (e.code === 'Digit0') {
          e.preventDefault();
          handleScribeSkill('player_tonic');
          return;
        }
        if (e.code === 'Digit7') {
          e.preventDefault();
          handleScribeSkill('player_tactic');
          return;
        }
        const spell = !e.repeat && spellByKey(e.shiftKey ? e.key.toUpperCase() : e.key.toLowerCase());
        if (spell) {
          e.preventDefault();
          handleScribeSkill(`spell_${spell}`);
          return;
        }
        if (e.code === 'Tab') {
          e.preventDefault();
          handleToggleTacticalPause();
          return;
        }
        if (e.code === 'KeyG') {
          e.preventDefault();
          if (rt.player.charging || rt.player.blocking || rt.player.swingPhase !== 'idle') return;
          weaponsAwayRef.current(!settingsRef.current.weaponsAway);
          return;
        }
        if (e.code === 'KeyJ') {
          e.preventDefault();
          if (rt.tacticalPaused) rt.tacticalPaused = false;
          weaponsAwayRef.current(false);
          if (startChargeAttack(rt, s)) pushHudNow();
          return;
        }
        if (e.code === 'Space') {
          e.preventDefault();
          if (rt.tacticalPaused) rt.tacticalPaused = false;
          // in a fight it is the quick step it has always been, otherwise a jump
          if (!e.repeat || (rt.combatActive && !swimming(s))) dodgeOrJump();
          return;
        }
      }

      if (!isRt && e.code === 'Space' && !e.repeat && crackAhead(s)) {
        e.preventDefault();
        startJump();
        return;
      }

      if (FREE_KEYS.has(e.code)) {
        if (e.code.startsWith('Arrow') || e.code === 'PageUp' || e.code === 'PageDown') {
          e.preventDefault();
        }
        heldKeysRef.current.add(e.code);
        // even the shortest tap of a walking key gets one to his feet
        if (sitRef.current && ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown'].includes(e.code)) standUpRef.current();
      }
    };

    const onKeyUp = (e: KeyboardEvent) => {
      heldKeysRef.current.delete(e.code);
      if (e.code === 'Digit8') pressCat(false);
      if (e.code === 'KeyJ' && settingsRef.current.combatMode === 'realtime3d' && rtRef.current.player.charging) {
        if(!canControlFree3DNow()||soulRef.current){cancelMelee(rtRef.current);return;}
        if (releaseChargeAttack(rtRef.current, stateRef.current)) pushHudNow();
      }
    };

    const clearKeys = () => {
      heldKeysRef.current.clear();
      dragRef.current.active = false;
      cancelMelee(rtRef.current);
      stanceAccumRef.current={dx:0,dy:0,at:0};
    };

    document.addEventListener('pointerlockchange', onPointerLockChange);
    document.addEventListener('mousemove', onMouseMove);
    document.addEventListener('mousedown', onMouseDown);
    document.addEventListener('mouseup', onMouseUp);
    document.addEventListener('wheel', onWheel, { passive: true });
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearKeys);
    document.addEventListener('visibilitychange', clearKeys);

    return () => {
      document.removeEventListener('pointerlockchange', onPointerLockChange);
      document.removeEventListener('mousemove', onMouseMove);
      document.removeEventListener('mousedown', onMouseDown);
      document.removeEventListener('mouseup', onMouseUp);
      document.removeEventListener('wheel', onWheel);
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
      window.removeEventListener('blur', clearKeys);
      document.removeEventListener('visibilitychange', clearKeys);
    };
  }, [stateRef, animRef, canControlFree3DNow, handleScribeSkill, handleToggleTacticalPause, handleCat, pressCat, pushHudNow, steerMeleeStance]);

  useEffect(() => {
    const container = containerRef.current;
    const mount = mountRef.current;
    if (!container || !mount) return;

    const renderer = new Dungeon3DRenderer();
    rendererRef.current = renderer;
    chunkReadyRef.current = (x, y) => renderer.isChunkReady(stateRef.current, x, y);
    const debugWindow = window as Window & { __subterraRender?: () => unknown };
    if (import.meta.env.DEV && new URLSearchParams(location.search).get('caveDev') === '1') {
      debugWindow.__subterraRender = () => renderer.caveDiagnostics();
    }
    setArtStatus('loading');
    setMissing([]);
    let artworkActive = true;
    void renderer.artReady.then((report) => {
      if (!artworkActive) return;
      setMissing(report.missing);
      setArtStatus(report.missing.length ? 'degraded' : 'ready');
    });

    mount.innerHTML = '';
    mount.appendChild(renderer.domElement);

    const applyResize = () => {
      renderer.setViewportSize(container.clientWidth, container.clientHeight);
    };
    let cellaResizePending = false;
    let wasCellaBestiary = container.dataset.cellaBestiary === 'true';
    const resize = () => {
      const isCellaBestiary = container.dataset.cellaBestiary === 'true';
      // Entering/leaving the Cella skin changes the dock width. Do not clear the
      // drawing buffer between frames (especially while software GL is polling
      // the previous frame's fence); resize immediately before the next draw.
      if (isCellaBestiary || wasCellaBestiary) cellaResizePending = true;
      else applyResize();
      wasCellaBestiary = isCellaBestiary;
    };
    applyResize();

    const ro = new ResizeObserver(resize);
    ro.observe(container);

    let lastTs = performance.now();
    let visualTime = lastTs / 1000;
    const meter = new FrameMeter();
    let cancelNext: (() => void) | null = null;
    let active = true;

    const tick = () => {
      if (!active) return;
      if (cellaResizePending) { cellaResizePending = false; applyResize(); }
      const now = performance.now();
      const rawDt = (now - lastTs) / 1000;
      const frameDt = Math.min(Math.max(rawDt, 0), 0.1);
      lastTs = now;

      const anim = animRef.current;
      const stopped = Math.min(frameDt, anim.hitStop ?? 0);
      anim.hitStop = Math.max(0, (anim.hitStop ?? 0) - frameDt);
      const dt = frameDt - stopped;
      visualTime += dt;

      if (anim.breach) {
        anim.breach.life -= dt;
        if (anim.breach.life <= 0) anim.breach = null;
      }
      if (anim.projectile) {
        anim.projectile.life -= dt * 2.9;
        if (anim.projectile.life <= 0) anim.projectile = null;
      }
      throwPauseRef.current = Math.max(0, throwPauseRef.current - frameDt);
      if (swingSinceRef.current !== null && !mayThrow()) swingSinceRef.current = null;
      const swingBar = swingBarRef.current;
      if (swingBar) {
        const since = swingSinceRef.current;
        swingBar.style.display = since === null ? 'none' : '';
        if (since !== null) (swingBar.firstChild as HTMLElement).style.width = `${Math.min(1, (now - since) / 1000 / CHARGE_SEC) * 100}%`;
      }
      // said once, when the fight's clock (or a new fight altogether) has the sling loaded again
      if (slingBusyRef.current && rtRef.current.player.slingReload <= 0) {
        slingBusyRef.current = false;
        slingReloadRef.current(false);
      }
      const air = anim.stone;
      if (air) {
        // in real time a stone waits in the air while the fight itself is held
        const held = !!air.live && (stateRef.current.mode !== 'playing' || modalOpenRef.current || rtRef.current.tacticalPaused);
        const was = air.t;
        if (!held) air.t += dt;
        const here = air.floor === stateRef.current.floor;
        if (here) {
          // The foes have walked on since the throw: try the stone against where they are now
          let strike = null;
          if (air.live && !held) {
            const there = stateRef.current;
            const at = soulRef.current ?? freePoseRef.current;
            strike = strikeBetween(air.flight, was, air.t, foeBodies(there, rtRef.current.enemies, { x: at.x * TILE_METERS, z: at.y * TILE_METERS }).filter(b=>b.id!==rtRef.current.possessedEnemyId));
            if (strike) {
              const from = air.flight.rest && { x: air.flight.rest.x, z: air.flight.rest.z };
              const foe = there.enemies.find((e) => e.id === strike!.id);
              air.flight = glance(air.flight, strike, stoneGround(there));
              const res = stoneStrikeRef.current(strike.id, strike.zone, from, air.flight.rest && { x: air.flight.rest.x, z: air.flight.rest.z });
              const took = res && !res.killed
                ? stoneOnActor(rtRef.current, strike.id, strike.zone, at.x, at.y, (tx, ty) => isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current))
                : null;
              anim.floatingText = {
                text: res
                  ? `Zásah: ${ZONE_NAMES[strike.zone]} · −${res.damage} HP${took?.interrupted ? ' · přerušen' : took?.slowed ? ' · kulhá' : ''}`
                  : 'Kámen se odrazil',
                tone: !res ? 'miss' : strike.zone === 'head' ? 'crit' : 'hit',
                life: 1,
              };
              if (res && foe) {
                anim.impact = { kind: foe.dnd.archetype === 'undead' ? 'spirit' : foe.sprite === 'fire_guardian' ? 'glance' : 'blood', target: 'enemy', enemyId: foe.id, id: stateRef.current.nextLogId, life: 1, strong: strike.zone === 'head' };
              }
              pushHudNow();
            }
          }
          const knocked = air.flight.knocks.filter((k) => (k.at > was && k.at <= air.t) || (!!strike && k === air.flight.knocks[0]));
          if (knocked.length) stoneSoundsRef.current(knocked.map((k) => knockSound(k, k === air.flight.knocks[0])));
          // the first knock of a stone that met nobody is a noise someone may go after
          const down = air.flight.knocks[0];
          if (air.lures && down && down.on !== 'body' && !air.flight.hit && !strike && down.at > was && down.at <= air.t) {
            const walking = air.live
              ? lureByNoise(rtRef.current, stateRef.current, { x: Math.floor(down.x / TILE_METERS), y: Math.floor(down.z / TILE_METERS) })
              : undefined;
            stoneLandedRef.current({ x: down.x, z: down.z }, walking);
          }
          // a throw the dice have decided says what they said (nothing in a fight, which tells its own),
          // the others what the flight did
          const said = strike ? null : air.say !== undefined ? air.say : verdict(air.flight, air.practice);
          // a flight ends on its verdict's own moment, so the end counts as reached
          if (said && said.at > was && said.at <= air.t) {
            anim.floatingText = { text: said.text, tone: said.tone, life: 1 };
            if (air.practice && air.flight.hit) {
              tallyRef.current.hits++;
              if (air.flight.hit.zone === 'head') tallyRef.current.head++;
            }
          }
        }
        if (!here || air.t >= air.flight.duration) anim.stone = null;
      }
      if (anim.impact) {
        anim.impact.life -= dt * 2.35;
        if (anim.impact.life <= 0) anim.impact = null;
      }
      if (anim.dice) {
        anim.dice.life -= Math.max(0, rawDt);
        if (anim.dice.life <= 0) anim.dice = null;
      }
      if (impactRef.current) {
        const i = anim.impact;
        // wounds have their own overlay; this thin edge stays for a held block and for a curse
        impactRef.current.style.opacity = i && i.target !== 'enemy' && (i.kind === 'block' || i.kind === 'curse') ? String(Math.min(0.64, i.life * 0.8)) : '0';
        impactRef.current.dataset.kind = i?.kind ?? 'hurt';
      }
      if (diceRef.current) {
        const d = anim.dice;
        diceRef.current.style.opacity = d ? String(Math.min(1, d.life * 4)) : '0';
        diceRef.current.dataset.mode = d?.mode ?? 'normal';
        if (d && diceValueRef.current && diceDetailRef.current) {
          diceValueRef.current.textContent = String(d.value);
          diceDetailRef.current.textContent = d.detail;
        }
      }
      if (anim.stepPulse > 0) anim.stepPulse = Math.max(0, anim.stepPulse - dt * 5.2);
      if (Math.abs(anim.turnPulse) > 0.005) {
        anim.turnPulse *= Math.pow(0.001, dt);
      } else {
        anim.turnPulse = 0;
      }
      if (anim.shake > 0) anim.shake = Math.max(0, anim.shake - dt * 26);
      if (anim.hitFlash > 0) anim.hitFlash = Math.max(0, anim.hitFlash - dt * 5.5);
      if (anim.weaponSwing) {
        const speed = anim.weaponSwing.kind === 'guard' ? 1.5 : 2.1;
        anim.weaponSwing.life -= dt * speed;
        if (anim.weaponSwing.life <= 0) anim.weaponSwing = null;
      }
      if (anim.floatingText) {
        anim.floatingText.life -= Math.max(0, rawDt) * 0.9;
        if (anim.floatingText.life <= 0) anim.floatingText = null;
      }

      // Update lightweight floating combat callout directly via DOM ref (zero React re-renders!)
      const floatEl = floatRef.current;
      if (floatEl) {
        const ft = anim.floatingText;
        if (ft && ft.life > 0) {
          const lift = (1 - Math.min(1, ft.life)) * 28;
          floatEl.style.opacity = String(Math.min(1, ft.life * 1.4));
          floatEl.style.transform = `translate(-50%, ${-lift}px)`;
          floatEl.style.color = TONE_COLORS[ft.tone] ?? '#f3d8a3';
          if (floatEl.textContent !== ft.text) floatEl.textContent = ft.text;
          floatEl.dataset.tone = ft.tone;
        } else {
          floatEl.style.opacity = '0';
        }
      }

      const curState = stateRef.current;
      const curSettings = settingsRef.current;
      const curRt = curSettings.combatMode === 'realtime3d';
      const curFree = curSettings.cameraMode === 'free3d' || curRt;
      let activeFreePose: FreeCameraPose | null = null;

      // Sitting down and standing up; the body does not move, only the eyes do
      {
        const body = curFree ? freePoseRef.current : { x: curState.x + 0.5, y: curState.y + 0.5 };
        const before = sittingRef.current;
        const now = stepSitting(before, sitRef.current, curState.floor, body.x * TILE_METERS, body.y * TILE_METERS, dt);
        sittingRef.current = now;
        const taken = sitRef.current && now ? now.seat : null;
        if (taken !== seatTakenRef.current) { seatTakenRef.current = taken; onSeatTakenRef.current?.(taken); }
        // on the grid one turns to face the way the seat does
        if (now && !before && !curFree) freeDirRef.current(yawToCardinal(now.seat.yaw));
        // in the free view the eyes come round while one sits down
        if (now && curFree && sitRef.current && (!before || before.k < 1)) {
          const pose = freePoseRef.current;
          const ease = 1 - Math.exp(-10 * dt);
          pose.yaw = normalizeAngle(pose.yaw + normalizeAngle(now.seat.yaw - pose.yaw) * ease);
          pose.pitch += ((now.seat.pitch ?? 0) - pose.pitch) * ease;
        }
        anim.seat = now ? { x: now.seat.x, z: now.seat.z, eye: now.seat.eye, k: sitEase(now.k) } : null;
      }

      // The director: a quiet while on a seat in the Cella, and the view goes over to the fly
      {
        const director = directorRef.current, sitting = sittingRef.current, pose = freePoseRef.current, look = heldLookRef.current;
        const seated = !!sitRef.current && !!sitting && sitting.k >= 1;
        const allowed = !!sitting && takeOnOffer(curState, sitting.seat.x, sitting.seat.z) && !modalOpenRef.current
          && !soulRef.current && !catRef.current.act && !(curRt && rtRef.current.combatActive) && !document.hidden;
        const stirred = curFree && Math.abs(normalizeAngle(pose.yaw - look.yaw)) + Math.abs(pose.pitch - look.pitch) > .004;
        const was = director.on;
        stepDirector(director, { seated, allowed, stirred, returned: returnRef.current }, dt);
        returnRef.current = false;
        if (curState.floor !== MONASTERY_FLOOR || curState.mode === 'title') director.k = 0;
        // where one looks stays put while the eyes are away
        if (director.on) { pose.yaw = look.yaw; pose.pitch = look.pitch; }
        else { look.yaw = pose.yaw; look.pitch = pose.pitch; }
        if (director.on !== was) setDirecting(director.on);
        if (director.on && !was) takeSoundRef.current = 0;
        // the take is the friendly fly's own eyes, wherever she has got to
        const view = flyPetsRef.current.get(CELLA_FLY_ID)?.view;
        if (view && director.k > 0) {
          anim.director = { position: view.position, quaternion: view.quaternion, k: sitEase(director.k), enemyId: CELLA_FLY_ID };
          if (now - takeSoundRef.current >= 100) {
            takeSoundRef.current = now;
            rtCallbacksRef.current.onMuscaMotion(director.on ? flyAcoustic(view.speed, view.vertical, view.attached) : null);
          }
        } else if (anim.director) {
          anim.director = null;
          rtCallbacksRef.current.onMuscaMotion(null);
        }
      }

      if (curState.mode !== 'title') {
        if (curFree) {
          const pose = freePoseRef.current;
          const prevSync = lastSyncRef.current;
          const own = soulRef.current ?? pose;
          // whatever ends the expedition or takes the party elsewhere ends the fall too
          if (pitFallRef.current && (pitFromRef.current !== flightKey(curState) || curState.mode === 'gameover' || soulRef.current)) pitFallRef.current = null;
          const falling = Boolean(pitFallRef.current);
          anim.falling = falling;
          const teleported = !falling && (
            prevSync.mode !== 'free3d' ||
            prevSync.floor !== curState.floor ||
            // down the rope, up on the rock or off it: one square, but another place
            prevSync.level !== onLevel(curState) ||
            // out of breath under the ice: he comes up in the hole, not where the eye still is
            (prevSync.dive && !curState.dive && (curState.x !== Math.floor(own.x) || curState.y !== Math.floor(own.y))) ||
            Math.abs(curState.x - Math.floor(own.x)) > 1 ||
            Math.abs(curState.y - Math.floor(own.y)) > 1);
          if (!curRt && catRef.current.act) {
            // Switched to the turn-based mode in the middle of a power
            const power = catRef.current.act.kind;
            catRef.current.act = null;
            rtRef.current.guard = null;
            rtCallbacksRef.current.onCatEvent({ kind: 'end', power });
          }
          if (soulRef.current && (teleported || curState.mode === 'gameover' || curState.activeEnemyId || !curRt)) leaveCatRef.current(false);
          if (teleported) {
            clearTouch();
            glideRef.current = null;
            leapRef.current = null;
            Object.assign(bodyRef.current, standing());
            leapLiftRef.current = 0;
            landingRef.current = null;
            const fresh = createFreeCameraFromState(curState);
            pose.x = fresh.x;
            pose.y = fresh.y;
            pose.yaw = fresh.yaw;
            pose.pitch = 0;
            pose.eyeOffsetY = fresh.eyeOffsetY;
            pose.climbY = fresh.climbY;
            pose.climbTilt = fresh.climbTilt;
            climbRef.current = null;
            pose.bobAmp = 0;
            pose.swayYaw = 0;
            pose.swayPitch = 0;
          }

          const freeControlBlocked =
            curState.mode !== 'playing' ||
            modalOpenRef.current ||
            Boolean(curState.activeEnemyId) ||
            Boolean(curState.activeContainerId) ||
            Boolean(curState.activeInscription);

          const isWalkable = (tx: number, ty: number) =>
            isFreeTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);

          if (freeControlBlocked) {
            if (document.pointerLockElement && document.exitPointerLock) {
              try {
                document.exitPointerLock();
              } catch {
                // ignore
              }
            }
            heldKeysRef.current.clear();
            cancelMelee(rtRef.current);
            clearTouch();
            // whatever stops the party also ends a jump; it must not resume later
            leapRef.current = null;
            jumpWaitRef.current = 0;
            Object.assign(bodyRef.current, standing());
            const k = 1 - Math.exp(-9 * dt);
            if (!curRt && !falling) {
              pose.x += (curState.x + 0.5 - pose.x) * k;
              pose.y += (curState.y + 0.5 - pose.y) * k;
              const targetYaw = DIR_TO_RAD[curState.dir];
              pose.yaw = normalizeAngle(pose.yaw + normalizeAngle(targetYaw - pose.yaw) * k);
              pose.pitch += (0 - pose.pitch) * k;
            }
            pose.bobAmp *= Math.exp(-10 * dt);
          } else {
            const keys = heldKeysRef.current;
            const axes = movementAxes(keys, touchRef.current.movement);
            // Seated motion stands the player up first, as the keyboard does.
            if (sitRef.current && (axes.forward || axes.strafe || ['KeyW', 'KeyS', 'KeyA', 'KeyD', 'ArrowUp', 'ArrowDown'].some((key) => keys.has(key)))) standUpRef.current();
            const busy = Boolean(rendererRef.current?.inTransit()) || falling || landingBusy(landingRef.current) || Boolean(sittingRef.current);
            const forward = busy ? 0 : axes.forward;
            const strafe = busy ? 0 : axes.strafe;
            const keyboardYaw =
              (keys.has('KeyE') || keys.has('ArrowRight') ? 1 : 0) -
              (keys.has('KeyQ') || keys.has('ArrowLeft') ? 1 : 0);
            const turnYaw = keyboardYaw || touchRef.current.turnYaw;
            const turnPitch =
              (keys.has('KeyR') || keys.has('PageUp') ? 1 : 0) -
              (keys.has('KeyV') || keys.has('PageDown') ? 1 : 0);
            const swim = !soulRef.current && swimming(stateRef.current);
            const gait = soulRef.current || swim ? 'walk' : gaitNowRef.current();
            const sprint = gait === 'run';
            const swimPace = !swim ? 1
              : (stateRef.current.dive ? DIVE_PACE : SWIM_PACE) * (curRt && rtRef.current.player.stamina < 1 ? SPENT_PACE : 1);

            if (turnYaw !== 0) {
              const dy = turnYaw * 2.05 * dt;
              pose.yaw = normalizeAngle(pose.yaw + dy);
              pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dy * 4));
            }
            if (turnPitch !== 0) {
              const dp = turnPitch * 1.45 * dt;
              pose.pitch = clampPitch(pose.pitch + dp);
              pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dp * 4));
            }

            const soul = soulRef.current;
            const walkHere = soul?.kind==='fly' ? (tx:number,ty:number)=>isFreeTileWalkable(stateRef.current,tx,ty,chunkReadyRef.current) : soul ? (tx: number, ty: number) => catCanStep(stateRef.current, Math.floor(pose.x), Math.floor(pose.y), tx, ty) && (stateRef.current.floor !== 3 || chunkReadyRef.current(tx, ty))
              : (tx: number, ty: number) => isBodyWalkable(stateRef.current, tx, ty, chunkReadyRef.current)
                || (pitSquare(stateRef.current, tx, ty) && chunkReadyRef.current(tx, ty));
            if (forward || strafe || turnYaw) glideRef.current = null;
            const glideFrom = { x: pose.x, y: pose.y };
            const floorNow = stateRef.current.floor;
            // the cat steps over what stops a man
            const cracked = (fx: number, fy: number, tx: number, ty: number) =>
              soul?.kind==='fly'?wallBetween(floorNow,Math.floor(fx),Math.floor(fy),Math.floor(tx),Math.floor(ty)):!soul && (intoCrack(floorNow, fx, fy, tx, ty, FREE_PLAYER_RADIUS)||stoneGiantBlocks(stateRef.current.enemies,floorNow,fx,fy,tx,ty,FREE_PLAYER_RADIUS));
            const pace = swim ? swimPace : gait === 'sneak' ? SNEAK_PACE : sprint ? FREE_SPRINT_MULT : 1;
            const yard = yardSolids(stateRef.current);
            // the yard of the test desk, the trunks of the garth and the furniture of the refectory
            const solids = [...yard, ...gardenSolids(stateRef.current), ...monasterySolids(stateRef.current), ...lacusSolids(stateRef.current),
              ...stairSolids(stateRef.current, pose.x * TILE_METERS, pose.y * TILE_METERS)];
            // a crack or the side of a block; `reach` is what a leap under way is going over
            const barred = (fx: number, fy: number, tx: number, ty: number) => cracked(fx, fy, tx, ty)
              || (!soul && stops(bodyRef.current, solids, fx * TILE_METERS, fy * TILE_METERS, tx * TILE_METERS, ty * TILE_METERS));
            if (soul?.flight)glideRef.current=null;
            if (glideRef.current && !stepPadGlide(pose, glideRef.current, dt, walkHere, pace, barred)) glideRef.current = null;

            const rt = rtRef.current;
            const movementScale = (curRt && rt.player.blocking ? 0.58 : curRt && rt.player.charging ? 0.76 : 1.0) * (gait === 'sneak' ? SNEAK_PACE : 1) * swimPace;
            // In the air the legs do nothing: the jump goes where it was aimed
            if (soul) leapRef.current = null;
            const leap = leapRef.current;
            leapRestRef.current = Math.max(0, leapRestRef.current - dt);

            // The tower stair: at its door one steps onto a path and is led along it
            climbRestRef.current = Math.max(0, climbRestRef.current - dt);
            const up = stateRef.current;
            if (!soul && !leap && !busy && forward && !climbRef.current && climbRestRef.current <= 0 && !stairOf(up.relief)) {
              const way = forward > 0 ? 1 : -1;
              const door = towerDoor(up.floor, up.relief, pose.x * TILE_METERS, pose.y * TILE_METERS,
                Math.cos(pose.yaw) * way, Math.sin(pose.yaw) * way, pose.yaw);
              if (door) {
                const taken = FLIGHTS[door.flight!];
                const k = door.sense > 0 ? 1 : taken.stations.length - 2;
                freeTowerRef.current({ ...taken.stand, relief: taken.id, climb: door.s, dir: stairDir(k, door.sense, taken.id) });
                if (stateRef.current.relief === taken.id) {
                  door.sense = (door.sense * way) as 1 | -1;
                  climbRef.current = { c: door, saved: door.s };
                  glideRef.current = null;
                }
              }
            }
            const shaft = !soul && stateRef.current.floor === up.floor ? stairOf(stateRef.current.relief) : undefined;
            const onStair = !!shaft;
            // a save, the grid or the key F may have put him elsewhere on a stair, or on another one
            if (!shaft || (climbRef.current && ((climbRef.current.c.flight ?? 'turris') !== shaft.id
              || Math.abs((stateRef.current.climb ?? 0) - climbRef.current.saved) > 1e-6))) climbRef.current = null;
            if (shaft && !climbRef.current) {
              const at = stateRef.current.climb ?? 0;
              climbRef.current = { c: { flight: shaft.id, s: at, sense: 1, held: false, slip: { x: 0, z: 0 }, skew: 0, target: null }, saved: at };
            }
            // from the nave the pier beside the door is in the way: who walks into the niche is eased past it
            if (!soul && !leap && !onStair && forward) {
              const way = Math.sign(forward);
              const shift = towerFunnel(stateRef.current.floor, stateRef.current.relief, pose.x * TILE_METERS, pose.y * TILE_METERS,
                Math.cos(pose.yaw) * way, Math.sin(pose.yaw) * way, FREE_WALK_SPEED * TILE_METERS * movementScale * dt);
              const aside = pose.y + shift / TILE_METERS;
              if (shift && !collidesAt(pose.x, aside, FREE_PLAYER_RADIUS, walkHere) && !barred(pose.x, pose.y, pose.x, aside)) pose.y = aside;
            }

            const moved = soul?.flight ? (()=>{
              const f=soul.flight!,w=flyWorld(),p=soul.padPulse;
              const pulse=soul.verticalPulse??0;
              const vertical=(keys.has('Space')?1:0)-(keys.has('KeyX')?1:0)||Math.sign(pulse);
              const input={forward:busy?0:forward||(p?.forward??0),strafe:busy?0:strafe||(p?.strafe??0),vertical:busy?0:vertical,yaw:pose.yaw};
              if(soul.spider)stepSpider(f as SpiderMotion,w,input,dt);else stepFly(f,w,input,dt);
              if(p){p.left-=dt;if(p.left<=0)soul.padPulse=undefined;}
              soul.verticalPulse=Math.sign(pulse)*Math.max(0,Math.abs(pulse)-dt);
              // whatever has wings and is the author's passes the window of the Cella, out over the abbey and home again
              if(soul.free&&!soul.spider&&atOpening(soul.outside?WINDOW_OUT:WINDOW_IN,f,input.forward)){
                if(!soul.outside&&stateRef.current.monastery.cellaWindowOpen===false){
                  if(!animRef.current.floatingText)animRef.current.floatingText={text:'Okenice jsou zavřené',tone:'miss',life:1};
                }else{
                  soul.outside=!soul.outside;
                  placeFly(f,soul.outside?OUTSIDE_START:INSIDE_BACK);
                  pose.yaw=f.yaw;pose.pitch=0;soul.padPulse=undefined;soul.verticalPulse=0;
                  animRef.current.floatingText={text:soul.outside?'Oknem ven, nad klášter':'Zpátky v cele',tone:'heal',life:1.6};
                }
              }
              soul.altitude=f.position.y-flyWorld().ground(f.position);
              const x=f.position.x/TILE_METERS,y=f.position.z/TILE_METERS;
              pose.muscaView=flyView(f,pose.pitch);
              return {x,y,movedDistance:Math.hypot(x-pose.x,y-pose.y)};
            })() : stepFree3DPosition(
              pose.x,
              pose.y,
              pose.yaw,
              {
                forward: leap || onStair ? 0 : forward * movementScale,
                strafe: leap || onStair ? 0 : strafe * movementScale,
                sprint: sprint && (!curRt || (!rt.player.blocking && !rt.player.charging)),
              },
              soul?.kind==='fly'?dt*1.65:soul ? dt * 1.3 : dt,
              walkHere,
              soul?.kind==='fly'?.10:FREE_PLAYER_RADIUS,
              barred
            );
            pose.x = moved.x;
            pose.y = moved.y;
            const stairway = climbRef.current;
            if (stairway) {
              const step = CLIMB_PACE * movementScale * (sprint ? 1.5 : 1) * dt;
              const to = climbStep(stairway.c, forward, pose.yaw, step);
              pose.x = to.x / TILE_METERS;
              pose.y = to.z / TILE_METERS;
              pose.yaw = normalizeAngle(pose.yaw + to.turn);
              pose.climbY = to.y;
              pose.climbTilt = to.tilt;
              const on = FLIGHTS[stairway.c.flight ?? 'turris'];
              const k = stationAt(stairway.c.s, on.id), face = stateRef.current.dir;
              if (to.done) {
                // out of the door: onto the floor the stair has led to
                freeTowerRef.current(stairExit(on.id, to.done, face));
                if (stateRef.current.relief !== on.id) {
                  climbRef.current = null;
                  pose.climbY = pose.climbTilt = undefined;
                  climbRestRef.current = 0.35;
                }
              } else if (k !== stationAt(stairway.saved, on.id)) {
                stairway.saved = stairway.c.s;
                freeTowerRef.current({ ...on.stand, relief: on.id, climb: stairway.saved, dir: face });
              }
            } else pose.climbY = pose.climbTilt = undefined;
            // the ledge of the pit and of the rock is smaller than the squares it lies on
            const level = soul ? undefined : onLevel(stateRef.current);
            if (level) Object.assign(pose, clampToLevel(level, pose.x, pose.y));
            const body = bodyRef.current;
            if (leap) {
              const walkable = (tx: number, ty: number) => isPartyTileWalkable(stateRef.current, tx, ty, chunkReadyRef.current);
              const way = stepLeap(leap, body, pose, solids, dt, (fx, fy, tx, ty, over) =>
                (over && (collidesAt(tx, ty, FREE_PLAYER_RADIUS, walkable) || cracked(fx, fy, tx, ty)))
                || stops(body, solids, fx * TILE_METERS, fy * TILE_METERS, tx * TILE_METERS, ty * TILE_METERS, leap.reach));
              if (way.done) {
                leapRef.current = null;
                leapRestRef.current = JUMP_REST_SEC;
                sinkRef.current = { impact: way.impact, t: 0 };
                rt.landing = 0.35;
                animRef.current.stepPulse = 0.9;
                landRef.current();
              }
            } else if (soul || pitFallRef.current || busy || swim || level) {
              // the cat, the water, the pit and the ledges of the cave have their own rules for the height
              Object.assign(body, standing());
            } else {
              const hit = settle(body, solids, pose.x * TILE_METERS, pose.y * TILE_METERS, dt);
              // a drop off a ledge sounds like the end of a jump
              if (hit !== null && hit * hit > 2 * 9.81 * STEP_DOWN) {
                sinkRef.current = { impact: hit, t: 0 };
                animRef.current.stepPulse = 0.9;
                landRef.current();
              }
            }
            const yardHud = yardHudRef.current;
            if (yardHud) yardHud.style.display = yard.length ? '' : 'none';
            if (yardHud && yard.length) {
              if (frameDt > 0) fpsRef.current += (1 / frameDt - fpsRef.current) * 0.05;
              const tally = tallyRef.current;
              yardHud.textContent = `nohy ${(body.y * 100).toFixed(0)} cm · svisle ${body.vy.toFixed(1)} m/s · ${body.mantle ? 'přitahuje se' : body.grounded ? 'stojí' : 've vzduchu'} · ${fpsRef.current.toFixed(0)} fps`
                + (tally.throws ? ` · hody ${tally.throws}, zásahy ${tally.hits}, do hlavy ${tally.head}` : '');
            }
            if (jumpWaitRef.current > 0) {
              jumpWaitRef.current -= dt;
              if (!leapRef.current && leapRestRef.current <= 0 && canJump(body)) { jumpWaitRef.current = 0; startJumpRef.current(); }
            }
            // Standing still makes no running noise, whatever pace is picked
            const stirring = moved.movedDistance > 1e-5 || Math.hypot(pose.x - glideFrom.x, pose.y - glideFrom.y) > 1e-5;
            rt.gait = soul?.kind==='fly'?'sneak':gait === 'run' && !stirring ? 'walk' : gait;
            if (soul&&soul.kind!=='fly') threadHole(stateRef.current, pose, forward, dt);
            // What the enemies and the party's own blows know about is the body, wherever the eyes are
            const party = soul ?? pose;
            if (soul) {
              soul.left -= dt;
              const alarm = !soul.free && [...rt.enemies.values()].some(
                (a) => a.id!==soul.targetId && !['idle', 'fleeing', 'surrendering'].includes(a.aiState) && Math.hypot(a.wx - soul.x, a.wz - soul.y) < BODY_ALARM
              );
              const lost=soul.kind==='fly'&&!stateRef.current.enemies.some(e=>e.id===soul.targetId&&!e.defeated&&e.hp>0&&e.floor===stateRef.current.floor);
              const spent=!soul.free&&!!soul.spider&&(soul.hurt??0)>=formHp(soul.form??'young');
              if (alarm || lost || spent || soul.left <= 0) leaveCatRef.current(alarm);
              else {
                const at = Math.floor(pose.x) + ',' + Math.floor(pose.y);
                if (at !== soul.tile) {
                  soul.tile = at;
                  // out of the window the squares are of another map: nothing is drawn into the plan of the house
                  if(soul.kind==='fly'){if(!soul.outside)rtCallbacksRef.current.onMuscaSees(Math.floor(pose.x),Math.floor(pose.y));}else rtCallbacksRef.current.onCatSees(Math.floor(pose.x), Math.floor(pose.y));
                }
              }
            }

            const flyingNow=soulRef.current?.flight;
            if(flyingNow&&!soulRef.current!.spider&&now>=muscaSoundAt.current){muscaSoundAt.current=now+100;const heard=flyAcoustic(flyingNow.speed,flyingNow.vertical,!!flyingNow.normal);
              const out=!!(soulRef.current!.outside||soulRef.current!.sky),wind=out?windLevel(soulRef.current!.altitude??0,flyingNow.speed):0;if(out)heard.wind=wind;
              const spell=soulRef.current!.spell;if(spell&&isWingedSpell(spell))rtCallbacksRef.current.onWingedAudio(spell,{flying:!flyingNow.normal,speed01:Math.min(1,flyingNow.speed/FLYERS[spell].air),wind});else rtCallbacksRef.current.onMuscaMotion(heard);}
            // Step Ultima Underworld II Real-Time 3D Combat simulation
            if (curRt) {
              if(soulRef.current) cancelMelee(rt);
              if (!soulRef.current) {
                stepCat(catRef.current, rt, stateRef.current, pose.x, pose.y, pose.yaw, dt, isWalkable, (e) =>
                  rtCallbacksRef.current.onCatEvent(e)
                );
              }
              // webs hold or give way while the fight's clock runs
              if(rt.webbed?.size&&!rt.tacticalPaused){
                const dice=(n:number)=>1+Math.floor(Math.random()*n);
                for(const w of stepWebs(rt,stateRef.current,dt,dice)){
                  const say=rtCallbacksRef.current.onAraneaLog,name=w.enemy.name;
                  if(w.kind==='expired'){say(`Síť povolila: ${name} je zase volný.`,'narrative');continue;}
                  say(w.kind==='held'?`${name} se v síti zmítá marně (${w.roll}).`:`${name} síť roztrhl (${w.roll}).`,w.kind==='held'?'narrative':'warning');
                  // freed by his own strength, he strikes back at her, if she is near
                  const soul=soulRef.current,actor=rt.enemies.get(w.enemy.id);
                  if(w.kind==='freed'&&soul?.spider&&soul.form==='mother'&&actor&&Math.hypot(actor.wx-pose.x,actor.wz-pose.y)<=WEB.reply){
                    const hit=webReply(w.enemy,dice);soul.hurt=(soul.hurt??0)+hit.damage;
                    say(hit.damage?`${name} se brání a zasáhl pavoučí matku za ${hit.damage} (${hit.badge}).`:`${name} se brání a míjí (${hit.badge}).`,'warning');
                  }
                }
              }
              const stepOut = stepRealtimeCombat(rt, stateRef.current, party.x, party.y, party.yaw, dt, isWalkable, {
                onGiantWindup:(x,y)=>rtCallbacksRef.current.onGiantWindup(x,y),
                onPlayerSwingImpact: (style, chargeRatio, targets) => {
                  const before=stateRef.current, spec=MELEE_MODE_SPECS[directionMode(style)], weapon=meleeWeapon(before);
                  const hits = rtCallbacksRef.current.onRealtimePlayerSwing(style, chargeRatio, targets, rt.player.comboCount);
                  let contact=false;
                  for (const h of hits) {
                    const actor=rt.enemies.get(h.enemyId);
                    if(!actor||!h.hit)continue;
                    contact=true;
                    const x=actor.wx*TILE_METERS,z=actor.wz*TILE_METERS;
                    const foe=before.enemies.find(e=>e.id===h.enemyId);
                    const above=foe&&['giant_rat','giant_snake','giant_toad','spiderling'].includes(foe.sprite)?.40:1.08;
                    const critical=h.crit||!!h.comboLabel||chargeRatio>=.5||rt.player.comboCount>=2;
                    pushMeleeImpact(rt,critical?'crit':'flesh',x,actor.wy??(terrainHeight(before,x,z)+above),z,critical?.4:.28);
                    rt.player.recoil=Math.max(rt.player.recoil,critical?.92:.62);
                    const kb=weapon.knockback*spec.knockbackMul*(1+chargeRatio*.35)*.22/TILE_METERS;
                    if (!h.killed) {
                      if (h.interrupted || h.staggered) {
                        staggerRuntimeEnemy(rt,h.enemyId,party.x,party.y,spec.tripsTarget?.85:spec.breaksGuard?.82: .55,kb,isWalkable);
                      } else {
                        registerEnemyHitFeedback(rt,h.enemyId,party.x,party.y,kb,isWalkable);
                      }
                    }
                  }
                  if(contact) rt.player.strikeSerial++;
                  // Only nearby masonry (not a failed die roll at an enemy) clinks.
                  if(!contact && !targets.length){
                    const fx=Math.cos(party.yaw),fz=Math.sin(party.yaw),max=Math.min(2.1,weapon.reach*spec.reachMul*.8);
                    for(let d=.55;d<=max;d+=.24){
                      const x=party.x*TILE_METERS+fx*d,z=party.y*TILE_METERS+fz*d;
                      if(!isWalkable(Math.floor(x/TILE_METERS),Math.floor(z/TILE_METERS))){
                        const px=x-fx*.12,pz=z-fz*.12;
                        pushMeleeImpact(rt,'wall',px,terrainHeight(before,px,pz)+1.34,pz,.38);
                        rt.player.recoil=.86;break;
                      }
                    }
                  }
                },
                onEnemyStrikeImpact: (enemyId, defense) => {
                  const before=stateRef.current,actor=rt.enemies.get(enemyId);
                  const outcome=rtCallbacksRef.current.onRealtimeEnemyStrike(enemyId, defense);
                  if(actor && (outcome==='parried'||outcome==='blocked')){
                    const x=(actor.wx+party.x)*TILE_METERS*.5,z=(actor.wz+party.y)*TILE_METERS*.5;
                    const parry=outcome==='parried';
                    pushMeleeImpact(rt,parry?'parry':'wall',x,terrainHeight(before,x,z)+1.28,z,parry?.45:.28);
                    rt.player.recoil=Math.max(rt.player.recoil,parry?.72:.45);
                  }
                },
                onEnemyBleed: (enemyId) => {
                  rtCallbacksRef.current.onRealtimeBleed(enemyId);
                },
                onConditionExpire: (enemyId, cond) => {
                  rtCallbacksRef.current.onRealtimeConditionExpire(enemyId, cond);
                },
                onEnemyFled: (enemyId) => {
                  rtCallbacksRef.current.onRealtimeEnemyFled(enemyId);
                },
                onEnemyTileMoved: (enemyId, tx, ty) => {
                  rtCallbacksRef.current.onRealtimeEnemyTileMoved(enemyId, tx, ty);
                },
                onDeathSaveTick: () => {
                  rtCallbacksRef.current.onRealtimeDeathSave();
                },
              });

              // Apply quick-step dodge displacement with wall-sliding collision
              if (Math.abs(stepOut.dodgeDx) > 1e-4 || Math.abs(stepOut.dodgeDy) > 1e-4) {
                const tryX = pose.x + stepOut.dodgeDx;
                if (!collidesAt(tryX, pose.y, FREE_PLAYER_RADIUS, isWalkable) && !barred(pose.x, pose.y, tryX, pose.y)) pose.x = tryX;
                const tryY = pose.y + stepOut.dodgeDy;
                if (!collidesAt(pose.x, tryY, FREE_PLAYER_RADIUS, isWalkable) && !barred(pose.x, pose.y, pose.x, tryY)) pose.y = tryY;
              }
            }

            // The lip of the pit: one who creeps stops at it, anybody else goes over
            if (!soul && !leap && !pitFallRef.current && stateRef.current.floor === 3 && !level) {
              const out = pitOut(pose.x, pose.y);
              if (gait === 'sneak' && out < PIT_CREEP && out > 0) {
                pose.x = PIT_AXIS.x + (pose.x - PIT_AXIS.x) * PIT_CREEP / out;
                pose.y = PIT_AXIS.y + (pose.y - PIT_AXIS.y) * PIT_CREEP / out;
              } else if (out < PIT_LIP && dt > 0.0001) {
                glideRef.current = null;
                pitFallRef.current = startPitFall(glideFrom.x, glideFrom.y, (pose.x - glideFrom.x) / dt, (pose.y - glideFrom.y) / dt, false);
                pitFromRef.current = flightKey(stateRef.current);
                anim.falling = true;
              }
            }
            const fall = pitFallRef.current;
            if (fall) {
              const down = stepPitFall(fall, dt);
              pose.x = fall.x;
              pose.y = fall.y;
              if (down) {
                pitFallRef.current = null;
                const landed = onPitFallRef.current(fall.jumped);
                if (landed) {
                  // the ground under the eyes is now the bottom itself
                  landingRef.current = { t: 0, hard: !landed.saved };
                  pose.eyeOffsetY = 0;
                  leapLiftRef.current = 0;
                }
              }
            }

            // The stair under the church is walked: round its corners one is led, and in the turn the floor changes
            if (!soul && !leap && (forward || strafe)) {
              const hx = Math.cos(pose.yaw) * forward - Math.sin(pose.yaw) * strafe;
              const hz = Math.sin(pose.yaw) * forward + Math.cos(pose.yaw) * strafe;
              const led = stairLead(stateRef.current.floor, pose.x * TILE_METERS, pose.y * TILE_METERS, hx, hz, 2.4 * dt);
              pose.x = led.x / TILE_METERS;
              pose.y = led.z / TILE_METERS;
            }
            // and over a seam (seams.ts) the ground goes on in another map
            const stair = soul || pitFallRef.current ? null : stairPassage(stateRef.current.floor,
              { x: glideFrom.x * TILE_METERS, z: glideFrom.y * TILE_METERS }, { x: pose.x * TILE_METERS, z: pose.y * TILE_METERS })
              ?? seamPassage(stateRef.current.floors, stateRef.current.floor, pose.x * TILE_METERS, pose.y * TILE_METERS);
            if (stair) {
              const ox = stair.dx / TILE_METERS, oy = stair.dz / TILE_METERS;
              freeStairRef.current({ floor: stair.floor, x: Math.floor(pose.x + ox), y: Math.floor(pose.y + oy) });
              if (stateRef.current.floor === stair.floor) {
                // the same stone on the other floor: only the numbers change, the eye stays where it was
                pose.x += ox;
                pose.y += oy;
                if (glideRef.current) { glideRef.current.x += ox; glideRef.current.y += oy; }
                if (leapRef.current) { leapRef.current.x += ox; leapRef.current.y += oy; }
              }
            }

            const speed = dt > 0.0001 ? Math.max(moved.movedDistance, Math.hypot(pose.x - glideFrom.x, pose.y - glideFrom.y)) / dt : 0;
            const targetBob = leap || !bodyRef.current.grounded ? 0 : Math.min(1, speed / 1.45) * (gait === 'sneak' ? 0.6 : 1);
            pose.bobAmp += (targetBob - pose.bobAmp) * (1 - Math.exp(-10 * dt));
            if (speed > 0.05) {
              pose.bobPhase += dt * (sprint ? 11.2 : gait === 'sneak' ? 6.2 : 8.4);
            }

            const stateBeforeTile = stateRef.current;
            const curTx = Math.floor(pose.x);
            const curTy = Math.floor(pose.y);
            if (soulRef.current || pitFallRef.current || climbRef.current || pitSquare(stateBeforeTile, curTx, curTy)) {
              // The party stays where the body stands; in the air or on the ground of a pit square it keeps its square
            } else if (curTx !== stateBeforeTile.x || curTy !== stateBeforeTile.y) {
              const dx = Math.sign(curTx - stateBeforeTile.x);
              const dy = Math.sign(curTy - stateBeforeTile.y);
              // past a corner of the pit the party takes the way round it
              const across = dx !== 0 && !(dy !== 0 && pitSquare(stateBeforeTile, stateBeforeTile.x + dx, stateBeforeTile.y));
              if (across) {
                freeStepRef.current(dx, 0, Boolean(leap));
              } else if (dy !== 0) {
                freeStepRef.current(0, dy, Boolean(leap));
              }

              const afterStep = stateRef.current;
              const along = passageShift(stateBeforeTile, afterStep, across ? dx : 0, across ? 0 : dy)
                ?? undercroftShift(stateBeforeTile, afterStep, across ? dx : 0, across ? 0 : dy);
              if (along) {
                // The passage to the well goes on: only the numbers of the squares change, the eye stays where it was
                pose.x += along.x;
                pose.y += along.y;
                if (glideRef.current) { glideRef.current.x += along.x; glideRef.current.y += along.y; }
              } else if (afterStep.floor !== stateBeforeTile.floor) {
                const fresh = createFreeCameraFromState(afterStep);
                pose.x = fresh.x;
                pose.y = fresh.y;
                pose.yaw = fresh.yaw;
                pose.pitch = 0;
              } else if (afterStep.x === stateBeforeTile.x && afterStep.y === stateBeforeTile.y) {
                pose.x = Math.max(stateBeforeTile.x + 0.14, Math.min(stateBeforeTile.x + 0.86, pose.x));
                pose.y = Math.max(stateBeforeTile.y + 0.14, Math.min(stateBeforeTile.y + 0.86, pose.y));
              }
            }

            const afterMove = stateRef.current;
            if (!afterMove.activeEnemyId && afterMove.mode === 'playing' && !soulRef.current) {
              const nearestDir = yawToCardinal(pose.yaw);
              if (nearestDir !== afterMove.dir) {
                freeDirRef.current(nearestDir);
              }
            }
          }

          // Populate 3D renderer real-time visual state (kept frozen smoothly behind modals/pause)
          if (curRt && !stateRef.current.activeEnemyId) {
            const rt = rtRef.current;
            const p = rt.player;
            const visMap = rtVisualEnemiesRef.current;
            visMap.clear();
            for (const actor of rt.enemies.values()) {
              visMap.set(actor.id, {
                wx: actor.wx,
                wz: actor.wz,
                windupProgress: actor.windupProgress,
                lungeAmount: actor.lungeAmount,
                hitRecoil: actor.hitRecoil,
                aiState: actor.aiState,
              });
            }
            const swingProgress =
              p.swingPhase === 'idle'
                ? 0
                : Math.max(0, Math.min(1, 1 - p.swingTimer / Math.max(0.01, p.swingDuration)));
            anim.realtimeView = {
              active: true,
              combat: rt.combatActive,
              style: p.style,
              charging: p.charging,
              chargeRatio: p.chargeRatio,
              swingPhase: p.swingPhase,
              swingProgress,
              swingStyle: p.swingStyle,
              swingWeaponId:p.swingWeaponId,
              swingElapsed:p.swingElapsed,
              swingTimings:p.swingTimings,
              recoil:p.recoil,
              strikeSerial:p.strikeSerial,
              meleeKick:p.meleeKick,
              meleeImpacts:rt.meleeImpacts,
              blocking:p.blocking,
              blockAnim: p.blockAnim,
              parryFlash: p.parryFlash,
              bobPhase: pose.bobPhase,
              bobAmp: pose.bobAmp,
              swayYaw: pose.swayYaw,
              swayPitch: pose.swayPitch,
              enemies: visMap,
              cat: catPose(catRef.current, pose.x, pose.y),
              soul: soulRef.current && { x: soulRef.current.x, y: soulRef.current.y, yaw: soulRef.current.yaw,kind:soulRef.current.kind,targetId:soulRef.current.targetId,spider:soulRef.current.spider,form:soulRef.current.form,spell:soulRef.current.spell,focus:soulRef.current.focus,echoAt:soulRef.current.echoAt },
            };

            if (now - lastHudPushRef.current >= 50) {
              lastHudPushRef.current = now;
              pushHudRef.current();
            }
          } else {
            anim.realtimeView = null;
          }

          const latestState = stateRef.current;
          // in the water the renderer alone says how high the eyes are
          const targetEyeOffset = soulRef.current?.kind==='fly'?(soulRef.current.altitude??1)-1.46:soulRef.current ? CAT_EYE_OFFSET : swimming(latestState) ? 0 : getTileEyeOffsetY(latestState, Math.floor(pose.x), Math.floor(pose.y))
            + (gaitNowRef.current() === 'sneak' ? CROUCH_EYE : 0);
          // the height of the feet over the ground rides on top of what the floor and the crouch give
          const eye = pose.eyeOffsetY - leapLiftRef.current;
          const landing = landingRef.current;
          if (landing) {
            landing.t += dt;
            if (landingDone(landing)) landingRef.current = null;
          }
          const sink = sinkRef.current;
          sink.t += dt;
          leapLiftRef.current = landingRef.current ? -landingDip(landingRef.current)
            : (aloft(bodyRef.current) ? eyeFeet(bodyRef.current) : 0) - landingSink(sink.impact, sink.t);
          pose.eyeOffsetY = pitFallRef.current ? pitFallRef.current.height
            : eye + (targetEyeOffset - eye) * (1 - Math.exp(-8 * dt)) + leapLiftRef.current;
          const swayDecay = Math.exp(-11 * dt);
          pose.swayYaw *= swayDecay;
          pose.swayPitch *= swayDecay;
          pose.active = true;
          pose.muscaView=soulRef.current?.flight?flyView(soulRef.current.flight,pose.pitch):undefined;

          // Smooth 60fps compass heading via CSS variable (unwrapped to avoid 360->0 snap, zero React re-renders)
          const rawDeg = yawToHeadingDeg(pose.yaw);
          const prevDeg = lastHeadingDegRef.current;
          const nextDeg = prevDeg === null ? rawDeg : prevDeg + ((((rawDeg - prevDeg) % 360) + 540) % 360) - 180;
          if (prevDeg === null || Math.abs(nextDeg - prevDeg) >= 0.2) {
            lastHeadingDegRef.current = nextDeg;
            document.documentElement.style.setProperty('--ui-heading-deg', `${nextDeg.toFixed(1)}deg`);
          }

          lastSyncRef.current = {
            floor: latestState.floor,
            x: latestState.x,
            y: latestState.y,
            mode: 'free3d',
            level: onLevel(latestState),
            dive: !!latestState.dive,
          };
          activeFreePose = pose;
        } else {
          anim.realtimeView = null;
          pitFallRef.current = null;
          landingRef.current = null;
          leapRef.current = null;
          Object.assign(bodyRef.current, standing());
          if (yardHudRef.current) yardHudRef.current.style.display = 'none';
          anim.falling = false;
          lastSyncRef.current = {
            floor: curState.floor,
            x: curState.x,
            y: curState.y,
            mode: 'grid',
          };
        }

        anim.torchView = curSettings.torchView;
        const inWater = !soulRef.current && swimming(stateRef.current);
        anim.weaponsAway = curSettings.weaponsAway || inWater;
        const swimHud = swimHudRef.current;
        if (swimHud) {
          const now = stateRef.current;
          const show = inWater && now.mode === 'playing' ? (now.dive ? 'dive' : 'swim') : 'no';
          if (swimHud.dataset.water !== show) swimHud.dataset.water = show;
          if (show !== 'no') {
            swimHud.dataset.stamina = curRt ? 'yes' : 'no';
            swimHud.style.setProperty('--swim-stamina', String(Math.max(0, Math.min(1, rtRef.current.player.stamina / rtRef.current.player.maxStamina))));
            swimHud.style.setProperty('--swim-air', String(now.dive ? Math.max(0, Math.min(1, now.dive.air / maxBreath(now))) : 1));
          }
        }
        // Below 640 px the real-time panel spans the whole view, see RealtimeCombatHud.
        anim.coveredBelow = curRt && container.clientWidth < 640 ? Math.min(0.4, 164 / Math.max(1, container.clientHeight)) : 0;
        anim.panelBelow = curRt ? Math.min(0.4, 148 / Math.max(1, container.clientHeight)) : 0;
        renderer.aloft=!!(soulRef.current?.outside||soulRef.current?.sky);
        // out of the window nothing of the house goes with the eyes: the cat stays, the body is not drawn
        renderer.away=!!soulRef.current?.outside;
        if(renderer.away&&anim.realtimeView)anim.realtimeView.cat=null;
        const meterAt = meterRef?.current, drawFrom = meterAt ? performance.now() : 0;
        anim.beakCarry=soulRef.current?.carry;
        renderer.render(seen(), visualTime, dt, anim, activeFreePose, atmosphereRef.current);
        if (meterAt) {
          const report = meter.add(rawDt * 1000, performance.now() - drawFrom);
          if (report) meterAt.textContent = meterText(report, renderer.drawStats());
        }
        // Friendly flies left alone go about their rooms (flyPet.ts). After the drawing, so the house they feel is this one.
        {
          const state=stateRef.current,pets=flyPetsRef.current,at=state.seed+':'+state.floor;
          if(flyPetsAtRef.current!==at){pets.clear();wingedPetsRef.current.clear();flyPetsAtRef.current=at;}
          if(state.mode==='playing'&&renderer.muscaGeometry(state)){
            const eye=renderer.eye();
            for(const e of state.enemies){
              if(e.floor!==state.floor||e.defeated||e.hp<=0||!isFriendlyFly(e))continue;
              if(soulRef.current?.targetId===e.id){pets.delete(e.id);continue;}
              const actor=rtRef.current.enemies.get(e.id);
              let pet=pets.get(e.id);
              const home=pet?.home??flyHome(state,e,terrainHeight(state,(e.x+.5)*TILE_METERS,(e.y+.5)*TILE_METERS));
              // nobody near to see it: it waits, and no rays are spent
              if(!inFlyRoom(home,eye.x,eye.z,FLY_PET.sight*TILE_METERS))continue;
              if(pet)stepFlyPet(pet,dt);
              else{
                renderer.prepareMuscaGeometry(state);
                const x=(actor?.wx??e.x+.5)*TILE_METERS,z=(actor?.wz??e.y+.5)*TILE_METERS;
                pet=createFlyPet({x,y:actor?.wy??terrainHeight(state,x,z)+1.3,z},(Math.random()*0x100000000)>>>0,home,
                  (o,d,l)=>rendererRef.current?.muscaProbe(stateRef.current,o,d,l));
                pets.set(e.id,pet);
              }
              if(actor){actor.roams=true;actor.wx=pet.position.x/TILE_METERS;actor.wz=pet.position.z/TILE_METERS;actor.wy=pet.auto.position.y;}
            }
          }
          const wingedPets=wingedPetsRef.current;
          // The friends go their rounds everywhere, under the open sky too, where there are no walls to feel for;
          // the giants only stir where the house is measured.
          if(state.mode==='playing'&&!soulRef.current?.outside){
            const eye=renderer.eye(),measured=renderer.muscaGeometry(state),seenIds=new Set<string>();
            let world:FlyWorld|undefined;
            for(const e of state.enemies){
              const spell=wingedSpell(e.sprite);
              if(!spell||e.floor!==state.floor||e.defeated||e.hp<=0||soulRef.current?.targetId===e.id||!(isWingedFriend(e)||dormantWinged(e)&&measured))continue;
              const a=rtRef.current.enemies.get(e.id),x=(a?.wx??e.x+.5)*TILE_METERS,z=(a?.wz??e.y+.5)*TILE_METERS;
              const route=isWingedFriend(e)?wingedRoute(e.id):undefined;
              // nobody near to see it: it waits. A resident counts from anywhere on its round, not only from where it is now.
              if(!(route?nearRoute(route,eye.x,eye.z):Math.hypot(eye.x-x,eye.z-z)<=12))continue;
              seenIds.add(e.id);let pet=wingedPets.get(e.id);
              if(!pet){
                if(measured)renderer.prepareMuscaGeometry(state);
                pet=createWingedPet(spell,isWingedFriend(e),new Vector3(x,terrainHeight(state,x,z)+1.2,z));wingedPets.set(e.id,pet);
              }
              world??=flyWorld();
              if(route)stepPatrol(pet,spell,route,world,dt,renderer.wingedFire(pet.motion.position));
              else stepWingedPet(pet,spell,world,dt,renderer.wingedFire(pet.motion.position));
              if(a){a.roams=true;a.wx=pet.position.x/TILE_METERS;a.wz=pet.position.z/TILE_METERS;a.wy=pet.position.y;}
            }
            for(const id of wingedPets.keys())if(!seenIds.has(id))wingedPets.delete(id);
          }
          anim.wingedPets=wingedPets;
          anim.flyPets=pets;
          anim.webbed=rtRef.current.webbed;
        }
        // The ear follows the actual drawn camera (including smooth turns), not only the last committed tile.
        if(now>=flyFieldAt.current){
          flyFieldAt.current=now+100;
          const state=stateRef.current,rt=rtRef.current;
          const actors=curRt&&rt.floor===state.floor&&rt.seed===state.seed?rt.enemies:undefined;
          rtCallbacksRef.current.onFlyField(flyField(state,renderer.eye(),visualTime,actors,soulRef.current?.kind==='fly'&&!isWingedSpell(soulRef.current.spell??'')));
          rtCallbacksRef.current.onWingedField(wingedField(state,renderer.eye(),actors??new Map(),soulRef.current?.targetId,wingedPetsRef.current));
        }
        const talk = spokenRef.current;
        if (talk) {
          const age = visualTime - (talk.born ??= visualTime) - SPEECH_DELAY;
          const box = banderoleRef.current;
          if (age > SPEECH_SECONDS || stateRef.current.mode !== 'playing') {
            spokenRef.current = null;
            setSpoken(null);
          } else if (box) {
            box.style.opacity = String(Math.max(0, Math.min(1, (SPEECH_SECONDS - age) / SPEECH_FADE)));
            // a speaker who has gone out of sight keeps his words where they were, so they tell nothing of his way
            const seen = !!talk.speakerId && visibleEnemyIds(stateRef.current).has(talk.speakerId);
            if (seen || !talk.speakerId || !box.style.transform) {
              placeBanderole(box, seen ? renderer.headOnScreen(talk.speakerId!) : null, container.clientWidth, container.clientHeight, anim.panelBelow);
            }
          }
        }
        actorIdsRef.current = renderer.activeActorIds();
        const falls = renderer.drainActorContacts();
        if (falls.length && stateRef.current.mode === 'playing') actorAudioRef.current(falls);
        const splashes = renderer.drainSplashes();
        if (splashes.length && stateRef.current.mode === 'playing') splashAudioRef.current(splashes);
      }

      cancelNext = renderer.scheduleNextFrame(tick);
    };

    // Draw first WebGL frame immediately so dungeon is visible on frame 0 without black startup flash
    tick();

    return () => {
      active = false;
      artworkActive = false;
      if (cancelNext) cancelNext();
      ro.disconnect();
      if (renderer.domElement.parentNode === mount) {
        mount.removeChild(renderer.domElement);
      }
      rtCallbacksRef.current.onMuscaMotion(null);
      rtCallbacksRef.current.onFlyField(null);rtCallbacksRef.current.onWingedAudio(null,null);rtCallbacksRef.current.onWingedField(null);
      renderer.dispose();
      rendererRef.current = null;
      actorIdsRef.current = new Set();
      chunkReadyRef.current = () => false;
      delete debugWindow.__subterraRender;
    };
  }, [stateRef, animRef, chunkReadyRef, actorIdsRef, clearTouch]);

  const canFreeLookNow = () => {
    return (
      canControlFree3DNow() &&
      artStatus !== 'loading' &&
      !(artStatus === 'degraded' && !dismissed)
    );
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === 'touch') setTouchDevice(true);
    if (!canFreeLookNow()) return;
    if (e.pointerType === 'touch' && touchEnabled) {
      // Only fingers on the scene or its visible idle stick may claim a role.
      // HUD controls keep their own native events.
      const target = e.target;
      const onStick = target instanceof Node && Boolean(touchStickRef.current?.contains(target));
      if (!(target instanceof Node) || (!onStick && target !== e.currentTarget && !mountRef.current?.contains(target))) return;
      if (touchMenuOpen) { setTouchMenuOpen(false); e.preventDefault(); e.stopPropagation(); suppressClickUntilRef.current = performance.now() + 450; return; }
      e.preventDefault();
      e.stopPropagation();
      suppressClickUntilRef.current = performance.now() + 450;
      if (document.pointerLockElement) document.exitPointerLock?.();
      const rect = e.currentTarget.getBoundingClientRect();
      const radius = Math.max(32, Math.min(TOUCH_RADIUS, rect.width * 0.18, rect.height * 0.21));
      const role = touchRef.current.begin(e.pointerId, e.clientX, e.clientY,
        onStick && !oneHand ? Infinity : rect.left + rect.width / 2, radius,
        { layout: oneHand ? 'onehand' : 'dual', lowerY: rect.top + rect.height * ONE_HAND_LOWER_ZONE, startedAt: performance.now() });
      if (!role) return;
      setTouchDevice(true);
      onTouchStart?.();
      try { e.currentTarget.setPointerCapture(e.pointerId); }
      catch { touchRef.current.end(e.pointerId); return; }
      drawTouchStick();
      return;
    }
    if (document.pointerLockElement) {
      // In turn-based free3d, RMB exits pointer lock; in realtime3d, RMB raises the 3D shield (Esc unlocks pointer).
      if (e.button === 2 && settingsRef.current.combatMode !== 'realtime3d' && document.exitPointerLock) {
        try {
          document.exitPointerLock();
        } catch {
          // ignore
        }
      }
      return;
    }
    if (e.button === 2 && settingsRef.current.combatMode === 'realtime3d') {
      if (soulRef.current) return;
      weaponsAwayRef.current(false);
      setShieldBlock(rtRef.current, stateRef.current, true);
      pushHudNow();
      return;
    }
    if (e.button !== 0 && e.button !== 2) return;
    dragRef.current = {
      active: true,
      pointerId: e.pointerId,
      startX: e.clientX,
      startY: e.clientY,
      lastX: e.clientX,
      lastY: e.clientY,
      moved: false,
    };
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture unavailable
    }
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (touchRef.current.owns(e.pointerId)) {
      if (!touchEnabled || !canFreeLookNow()) { clearTouch(); return; }
      e.preventDefault();
      e.stopPropagation();
      const result = touchRef.current.update(e.pointerId, e.clientX, e.clientY);
      if (result?.role === 'move') drawTouchStick();
      if (result?.role === 'look') {
        if (oneHand && touchRef.current.isLookTap(e.pointerId, performance.now())) return;
        const pose = freePoseRef.current, cfg = settingsRef.current;
        const dyaw = result.dx * 0.0046 * cfg.mouseSensitivity;
        const dpitch = result.dy * 0.004 * cfg.mouseSensitivity * (cfg.invertY ? 1 : -1);
        pose.yaw = normalizeAngle(pose.yaw + dyaw);
        pose.pitch = clampPitch(pose.pitch + dpitch);
        pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dyaw * 5));
        pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dpitch * 5));
      }
      return;
    }
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (!canFreeLookNow()) {
      drag.active = false;
      return;
    }
    const dx = e.clientX - drag.lastX;
    const dy = e.clientY - drag.lastY;
    drag.lastX = e.clientX;
    drag.lastY = e.clientY;
    if (!drag.moved && Math.hypot(e.clientX - drag.startX, e.clientY - drag.startY) > 4) {
      drag.moved = true;
    }
    if (!drag.moved) return;
    steerMeleeStance(dx,dy);
    const sens = settingsRef.current.mouseSensitivity;
    const ySign = settingsRef.current.invertY ? 1 : -1;
    const pose = freePoseRef.current;
    const dyaw = dx * 0.0046 * sens;
    const dpitch = dy * 0.004 * sens * ySign;
    pose.yaw = normalizeAngle(pose.yaw + dyaw);
    pose.pitch = clampPitch(pose.pitch + dpitch);
    pose.swayYaw = Math.max(-1, Math.min(1, pose.swayYaw + dyaw * 5));
    pose.swayPitch = Math.max(-1, Math.min(1, pose.swayPitch + dpitch * 5));
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const oneHandTap = oneHand && e.type === 'pointerup' &&
      touchRef.current.isLookTap(e.pointerId, performance.now(), e.clientX, e.clientY);
    if (touchRef.current.end(e.pointerId)) {
      e.preventDefault();
      e.stopPropagation();
      suppressClickUntilRef.current = performance.now() + 450;
      try { if (e.currentTarget.hasPointerCapture(e.pointerId)) e.currentTarget.releasePointerCapture(e.pointerId); } catch { /* already released */ }
      drawTouchStick();
      if (oneHandTap && canFreeLookNow()) touchInteract();
      return;
    }
    if (e.button === 2 && settingsRef.current.combatMode === 'realtime3d' && rtRef.current.player.blocking) {
      setShieldBlock(rtRef.current, stateRef.current, false);
      pushHudNow();
    }
    const drag = dragRef.current;
    if (!drag.active || drag.pointerId !== e.pointerId) return;
    if (drag.moved) {
      suppressClickUntilRef.current = performance.now() + 180;
    }
    drag.active = false;
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  const handleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    const container = containerRef.current;
    const renderer = rendererRef.current;
    if (!container || !renderer || artStatus === 'loading' || (artStatus === 'degraded' && !dismissed)) return;
    if (performance.now() < suppressClickUntilRef.current) return;
    const touchClick = (e.nativeEvent as PointerEvent).pointerType === 'touch' ||
      Boolean((e.nativeEvent as MouseEvent & { sourceCapabilities?: { firesTouchEvents: boolean } }).sourceCapabilities?.firesTouchEvents);
    // A mobile tap never tries the desktop-only Pointer Lock API.
    if (touchClick && touchEnabled) return;

    const rect = container.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    if (soulRef.current) return;

    if (canFreeLookNow()) {
      if (document.pointerLockElement) {
        // In realtime3d, LMB is handled by mousedown/mouseup for UW2 charge & swing!
        if (settingsRef.current.combatMode === 'realtime3d') return;
        if (renderer.isPointOnCat(0.5, 0.5, stateRef.current)) {
          renderer.petCat();
          catInteractRef.current();
          return;
        }
        interactRef.current();
        return;
      }
      if (renderer.isPointOnCat(x / rect.width, y / rect.height, stateRef.current)) {
        renderer.petCat();
        catInteractRef.current();
        return;
      }
      if (touchClick) {
        if (renderer.isPointInHotspot(x, y, stateRef.current)) interactRef.current();
        return;
      }
      const target = mountRef.current ?? container;
      if (typeof target.requestPointerLock === 'function') {
        try {
          const maybePromise = target.requestPointerLock() as unknown as Promise<void> | undefined;
          if (maybePromise && typeof maybePromise.catch === 'function') {
            maybePromise.catch(() => {
              if (renderer.isPointInHotspot(x, y, stateRef.current)) {
                interactRef.current();
              }
            });
          }
        } catch {
          if (renderer.isPointInHotspot(x, y, stateRef.current)) {
            interactRef.current();
          }
        }
      }
      return;
    }

    if (renderer.isPointOnCat(x / rect.width, y / rect.height, stateRef.current)) {
      renderer.petCat();
      catInteractRef.current();
      return;
    }
    if (renderer.isPointInHotspot(x, y, stateRef.current)) {
      interactRef.current();
    }
  };

  const s = stateRef.current;
  const showCrosshair =
    isFree3D &&
    s.mode === 'playing' &&
    !modalOpen &&
    !s.activeEnemyId &&
    !s.activeContainerId &&
    !s.activeInscription &&
    artStatus !== 'loading';

  const showRealtimeHud = showCrosshair && isRealtime3D;
  const showTouchActions = touchEnabled && touchDevice && canFreeLookNow() && !pointerLocked;
  const allowTouchEnable = touchDevice && !touchEnabled && s.mode === 'playing' && !modalOpen &&
    !s.activeEnemyId && !s.activeContainerId && !s.activeInscription && artStatus !== 'loading' &&
    !(artStatus === 'degraded' && !dismissed) && !pointerLocked;
  const touchClean = showTouchActions && oneHand && !oneHandHudOpen;
  const hideTouchCombatDock = showTouchActions && (oneHand ? !oneHandHudOpen : !mobileCombatDockOpen);
  const touchRtDockVisible = showRealtimeHud && !hideTouchCombatDock && catHud?.soulLeft == null;
  const touchLayoutChange = (layout: TouchLayout) => {
    clearTouch();
    if (isRealtime3D) handleToggleBlock(false);
    setTouchMenuOpen(false);
    onTouchLayout?.(layout);
  };
  const touchMenuAction = (fn?: () => void) => {
    clearTouch();
    setTouchMenuOpen(false);
    if (canFreeLookNow()) fn?.();
  };
  const touchInteract = () => {
    if (!canFreeLookNow() || soulRef.current) return;
    if (rendererRef.current?.isPointOnCat(0.5, 0.5, stateRef.current)) {
      rendererRef.current.petCat();
      catInteractRef.current();
    } else interactRef.current();
  };
  const reticleHot = Boolean(
    hasHotspotAction || (isRealtime3D && rtHud.focusedEnemy?.inMeleeReach)
  );

  return (
    <div
      ref={containerRef}
      onClick={handleClick}
      onPointerDown={handlePointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={handlePointerUp}
      onPointerCancel={handlePointerUp}
      onLostPointerCapture={(e) => {
        if (touchRef.current.end(e.pointerId)) {
          suppressClickUntilRef.current = performance.now() + 450;
          drawTouchStick();
        }
        if (dragRef.current.pointerId === e.pointerId) dragRef.current.active = false;
      }}
      onContextMenu={(e) => {
        if (isFree3D) e.preventDefault();
      }}
      className={`relative h-full w-full select-none overflow-hidden bg-[#090706] ${
        isFree3D
          ? pointerLocked
            ? 'cursor-none'
            : 'cursor-crosshair'
          : hasHotspotAction
          ? 'cursor-pointer'
          : 'cursor-default'
      }`}
      data-testid="dungeon-viewport"
      data-camera-mode={controlSettings.cameraMode}
      data-combat-mode={controlSettings.combatMode}
      data-pointer-locked={pointerLocked ? '1' : '0'}
      data-art-status={artStatus}
      data-cella-bestiary={muscaHud?.cellaTheme||araneaHud?.cellaTheme?'true':undefined}
      data-touch-controls={showTouchActions ? 'true' : 'false'}
      data-touch-mode={oneHand ? 'onehand' : 'dual'}
      data-touch-clean={touchClean ? 'true' : 'false'}
      data-touch-rt-dock={touchRtDockVisible ? 'true' : 'false'}
      data-touch-fold-combat={hideTouchCombatDock ? 'true' : 'false'}
    >
      {/* Isolated empty mount node for Three.js WebGL canvas */}
      <div
        ref={mountRef}
        data-musca={muscaHud?'true':undefined}
        aria-label="3D WebGL gotický pohled do podzemí kláštera"
        className={`subterra-scene pixelated absolute inset-0 h-full w-full ${isFree3D ? 'subterra-touch-surface' : ''}`}
      />
      {directing && (
        <div className="subterra-director" data-testid="director-take">
          <p className="subterra-director-hint">Klepni nebo stiskni klávesu a jsi zpátky</p>
        </div>
      )}
      <div ref={touchStickRef} className="subterra-touch-stick" data-testid="touch-stick"
        aria-hidden="true">
        <div className="subterra-touch-knob" />
        <span className="subterra-touch-stick-label">Pohyb</span>
      </div>
      {allowTouchEnable && onEnableMobileControls && (
        <div className="subterra-touch-enable" onPointerDown={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
          <button type="button" data-testid="enable-touch-3d" onClick={onEnableMobileControls}>3D · dotyk</button>
        </div>
      )}
      {showTouchActions && !oneHand && (
        <div className="subterra-touch-actions" data-rt-dock={touchRtDockVisible ? 'true' : 'false'}
          role="group" aria-label="Dotykové akce"
          onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
          <span className="subterra-touch-look-hint">Tahem rozhlížení ↔</span>
          {catHud?.soulLeft == null && <>
            <button type="button" data-testid="touch-interact" onClick={touchInteract} aria-label="Interakce"><Hand aria-hidden="true" />Akce</button>
            <button type="button" disabled={!onMobileJump} data-testid="touch-jump" onClick={() => { if (canFreeLookNow()) onMobileJump?.(); }} aria-label="Skok, úskok nebo potopení"><ArrowUp aria-hidden="true" />Skok</button>
            <button type="button" disabled={!onMobileInventory} data-testid="touch-inventory" onClick={() => { if (canFreeLookNow()) onMobileInventory?.(); }} aria-label="Inventář"><Backpack aria-hidden="true" />Vak</button>
            {showRealtimeHud && <>
              {knownForms(s).map(spell=><button type="button" key={spell} onClick={()=>handleScribeSkill(`spell_${spell}`)} title="Převtělení">{SPELLS[spell].latin}</button>)}
              <button type="button" data-testid="touch-strike" onClick={() => { if (canFreeLookNow()) handleQuickStrike(); }} aria-label="Rychlý úder"><Sword aria-hidden="true" />Úder</button>
              <button type="button" data-testid="touch-combat-dock" aria-pressed={mobileCombatDockOpen}
                onClick={() => { clearTouch(); if (mobileCombatDockOpen) handleToggleBlock(false); setMobileCombatDockOpen(v => !v); }} aria-label="Rozbalit nebo skrýt bojové ovládání"><PanelTop aria-hidden="true" />Boj</button>
            </>}
          </>}
          {onTouchLayout && <button type="button" data-testid="touch-onehand" onClick={() => touchLayoutChange('onehand')} aria-label="Režim pro jednu ruku"><Hand aria-hidden="true" />1 ruka</button>}
        </div>
      )}
      {showTouchActions && oneHand && (
        <div className="subterra-onehand" data-open={touchMenuOpen ? 'true' : 'false'}
          data-rt-dock={touchRtDockVisible ? 'true' : 'false'}
          onPointerDown={e => e.stopPropagation()} onPointerUp={e => e.stopPropagation()} onClick={e => e.stopPropagation()}>
          {touchMenuOpen && <div className="subterra-onehand-menu" role="group" aria-label="Akce jednou rukou">
            {catHud?.soulLeft == null && <>
              <button type="button" onClick={() => touchMenuAction(touchInteract)}><Hand aria-hidden="true" />Akce</button>
              <button type="button" disabled={!onMobileJump} onClick={() => touchMenuAction(onMobileJump)}><ArrowUp aria-hidden="true" />Skok</button>
              {isRealtime3D&&knownForms(s).map(spell=><button type="button" key={spell} onClick={()=>touchMenuAction(()=>handleScribeSkill(`spell_${spell}`))}>{SPELLS[spell].latin}</button>)}
              {isRealtime3D && <button type="button" onClick={() => touchMenuAction(handleQuickStrike)}><Sword aria-hidden="true" />Úder</button>}
              <button type="button" disabled={!onMobileInventory} onClick={() => touchMenuAction(onMobileInventory)}><Backpack aria-hidden="true" />Vak</button>
            </>}
            <button type="button" disabled={!onMobilePause} onClick={() => touchMenuAction(onMobilePause)}><Pause aria-hidden="true" />Pauza</button>
            <button type="button" aria-pressed={oneHandHudOpen} onClick={() => { clearTouch(); if (oneHandHudOpen && isRealtime3D) handleToggleBlock(false); setTouchMenuOpen(false); setOneHandHudOpen(v => !v); }}><PanelTop aria-hidden="true" />{oneHandHudOpen ? 'Skrýt HUD' : 'Plný HUD'}</button>
            {onTouchLayout && <button type="button" data-testid="touch-dual" onClick={() => touchLayoutChange('dual')}><Hand aria-hidden="true" />2 ruce</button>}
            <small>Spodní část: chůze a otáčení. Nad ní: pohled, krátké klepnutí = akce.</small>
          </div>}
          <button type="button" className="subterra-onehand-toggle" data-testid="touch-onehand-menu"
            aria-label="Nabídka ovládání jednou rukou" aria-expanded={touchMenuOpen}
            onClick={() => { clearTouch(); setTouchMenuOpen(v => !v); }}><Ellipsis aria-hidden="true" /></button>
        </div>
      )}
      {/* Readings of the body, shown only in the movement yard */}
      <div ref={yardHudRef} data-testid="yard-hud" style={{ display: 'none', position: 'absolute', left: '50%', top: 8, transform: 'translateX(-50%)', zIndex: 30, padding: '3px 10px', background: 'rgba(20,16,12,.8)', color: '#f2e3c2', font: '12px monospace', borderRadius: 4, pointerEvents: 'none', whiteSpace: 'nowrap' }} />
      {/* Water over the eyes and what the swim costs; filled in each frame, without re-rendering */}
      <div ref={swimHudRef} className="subterra-swim" data-water="no" data-stamina="no" data-testid="swim-hud">
        <div className="subterra-swim-veil" aria-hidden="true">{Array.from({ length: 9 }, (_, i) => <i key={i} />)}</div>
        <div className="subterra-swim-bars">
          <span className="subterra-swim-bar is-air"><b>Dech</b><i /></span>
          <span className="subterra-swim-bar is-stamina"><b>Výdrž</b><i /></span>
          <small className="is-up">Plaveš<span className="is-key"> · mezerník potopit</span></small>
          <small className="is-down">Pod hladinou<span className="is-key"> · mezerník vynořit</span></small>
        </div>
      </div>

      {/* Ultima Underworld-inspired brass center reticle in Free 3D Mode */}
      {showCrosshair && (
        <div
          aria-hidden="true"
          data-testid="free3d-crosshair"
          className="pointer-events-none absolute left-1/2 top-1/2 z-10 -translate-x-1/2 -translate-y-1/2"
        >
          {isRealtime3D && catHud?.soulLeft == null && !controlSettings.weaponsAway && !isSlingReady(s) ? <MeleeCombatRose hud={rtHud}/> : <svg
            viewBox="0 0 28 28"
            className="h-7 w-7 drop-shadow-[0_1px_2px_rgba(0,0,0,0.95)]"
            fill="none"
          >
            <path
              d="M14 2v7M14 19v7M2 14h7M19 14h7"
              stroke={
                isRealtime3D && rtHud.charging && rtHud.chargeRatio >= 0.8
                  ? '#ffcf6b'
                  : reticleHot
                    ? '#f7b96b'
                    : '#c5a059'
              }
              strokeWidth={reticleHot ? '2' : '1.5'}
              strokeLinecap="square"
              opacity={pointerLocked ? 0.94 : 0.76}
            />
            <rect
              x="12.5"
              y="12.5"
              width="3"
              height="3"
              transform="rotate(45 14 14)"
              fill={
                isRealtime3D && rtHud.focusedEnemy?.inMeleeReach
                  ? '#e85a44'
                  : hasHotspotAction
                    ? '#ffdfa0'
                    : '#e6cf9e'
              }
              opacity={pointerLocked ? 0.96 : 0.78}
            />
          </svg>}
        </div>
      )}

      {/* How far the arm is drawn back; filled in each frame */}
      <div ref={swingBarRef} data-testid="throw-swing" aria-hidden="true" style={{ display: 'none', position: 'absolute', left: '50%', top: 'calc(50% + 20px)', transform: 'translateX(-50%)', width: 64, height: 6, zIndex: 11, background: 'rgba(20,16,12,.8)', border: '1px solid #8a6a43', pointerEvents: 'none' }}>
        <i style={{ display: 'block', height: '100%', width: 0, background: '#ffcf6b' }} />
      </div>

      {/* Gothic Reliquary viewport arch crest & corner clasps (spell & hazard reactive) */}
      {isSanctuarySkin(controlSettings.uiSkin) && catHud?.soulLeft == null && (
        <SanctuaryViewportCrest
          mood={computeUiMood(s, {
            soulLeft: catHud?.soulLeft,
            enemyWindingUp: rtHud.focusedEnemy?.aiState === 'windup',
            realtimeCombat: rtHud.combatActive,
          })}
          tacticalPaused={rtHud.tacticalPaused}
        />
      )}

      {/* Ultima Underworld II Real-Time 3D Combat HUD */}
      {showRealtimeHud && catHud && !muscaHud && !araneaHud && !wingedHud && (
        <CatHud hud={catHud} state={s} onPress={pressCat} onBecome={() => handleCat('become')} />
      )}
      {wingedHud&&<WingedHud {...wingedHud} onSense={()=>{wingedSenseRef.current();pushHudNow();}} onSecond={()=>{if(wingedHud.spell==='vespertilio')snapMuscaRef.current();else birdBeakRef.current();pushHudNow();}} onReturn={()=>leaveCat(false)} onSnap={()=>{snapMuscaRef.current();pushHudNow();}} onBeak={()=>{birdBeakRef.current();pushHudNow();}} onAltitude={d=>{const soul=soulRef.current;if(soul?.flight&&!soul.flight.normal)soul.verticalPulse=Math.sign(d)*.18;}}/>}
      {muscaHud && <MuscaHud hud={muscaHud} onReturn={()=>leaveCat(false)} onSnap={()=>{snapMuscaRef.current();pushHudNow();}} onAltitude={d=>{
        const soul=soulRef.current;if(!soul?.flight||soul.flight.normal)return;
        soul.verticalPulse=Math.sign(d)*.18;pushHudNow();
      }}/>}
      {araneaHud && <AraneaHud hud={araneaHud} onReturn={()=>leaveCat(false)} onSnap={()=>{snapMuscaRef.current();pushHudNow();}} onMorph={()=>{morphRef.current();pushHudNow();}} onWeb={()=>{webRef.current();pushHudNow();}} onThread={d=>{
        const soul=soulRef.current;if(!soul?.flight)return;
        soul.verticalPulse=d*.35;pushHudNow();
      }}/>}
      {showRealtimeHud && catHud?.soulLeft == null && (
        <RealtimeCombatHud
          state={s}
          muscaWhy={muscaWhy}
          muscaFree={flightFree(s)}
          araneaFree={flightFree(s,undefined,'aranea')}
          araneaWhy={araneaWhy}
          wingedWhy={wingedWhy}
          wingedFree={WINGED_SPELLS.filter(spell=>flightFree(s,undefined,spell))}
          hud={rtHud}
          pointerLocked={pointerLocked}
          onSelectStyle={handleSelectStyle}
          onScribeAction={handleScribeSkill}
          onToggleTacticalPause={handleToggleTacticalPause}
          onQuickStrike={handleQuickStrike}
          onToggleBlock={handleToggleBlock}
          weaponsAway={controlSettings.weaponsAway}
          onWeaponsAway={onWeaponsAway}
        />
      )}

      {/* Subtle diegetic desktop control hint (fades out once pointer-locked) */}
      {showCrosshair && !pointerLocked && catHud?.soulLeft == null && (
        <div
          data-testid="free3d-hint"
          className={`pointer-events-none absolute left-3 z-10 hidden text-[10px] sm:block tracking-wide text-[#d4c2a1]/80 drop-shadow-[0_1px_3px_rgba(0,0,0,0.95)] ${
            isRealtime3D ? 'bottom-[calc(var(--rt-dock,88px)+1px)]' : 'bottom-1.5'
          }`}
        >
          {isRealtime3D
            ? '3D Real-Time (UW2) · Klik zamkne myš · LMB/J rozmach · RMB kryt · myš/kolečko směr · MMB výpad · Space skok, v boji úskok · Shift běh, 2× Shift plížení · 1–3/Shift+1/2 styl · 4–7 Písař · 8 kočka · G zbraň · F akce'
            : 'Volný 3D · Klik zamkne myš nebo táhni pohled · WASD pohyb · R/V nahoru/dolů · F akce'}
        </div>
      )}

      {artStatus === 'loading' && (
        <div className="ap051-art-message" role="status">
          <div>
            <strong>Načítám grafiku</strong>
            <small>Scriptorium · Subterraneum UW2 3D Fork</small>
            <span className="ap051-loader" />
          </div>
        </div>
      )}
      {artStatus === 'degraded' && !dismissed && (
        <div className="ap051-art-message" role="alert" onClick={(e) => e.stopPropagation()}>
          <div>
            <strong>Nová grafika se nenačetla</strong>
            <small>{missing.join(' · ')}</small>
            <p>Nejde o zamýšlený vzhled hry. Spusť kompletní balík ve standardním prohlížeči přes START_SUBTERRANEUM.bat.</p>
            <button type="button" onClick={() => window.location.reload()}>
              Načíst znovu
            </button>
            <button type="button" onClick={() => setDismissed(true)}>
              Pokračovat se základní grafikou
            </button>
          </div>
        </div>
      )}
      {artStatus === 'degraded' && dismissed && <span className="ap051-degraded">Náhradní grafika · UW2 3D</span>}
      <div ref={impactRef} className="subterra-contact-edge" data-kind="hurt" aria-hidden="true" />
      <div ref={diceRef} className="subterra-dice-readout" data-mode="normal" aria-hidden="true">
        <span ref={diceValueRef} className="subterra-dice-face" />
        <span ref={diceDetailRef} className="subterra-dice-equation" />
      </div>
      {spoken && (
        <Banderole key={spoken.id} ref={banderoleRef} text={spoken.text} mirrored={spoken.mirrored} unseen={!spoken.speakerId} />
      )}
      {/* Crisp floating combat damage / combo callout (pointer-events-none, no backdrop-filter) */}
      <div
        ref={floatRef}
        className="ap05-float pointer-events-none absolute left-1/2 top-[34%] z-10 select-none font-serif text-lg font-bold tracking-wide drop-shadow-[0_2px_4px_rgba(0,0,0,0.95)]"
        style={{ opacity: 0 }}
      />
    </div>
  );
};
