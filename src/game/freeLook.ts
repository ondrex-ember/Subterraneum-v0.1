/**
 * Free 3D First-Person Look & Continuous Movement Controller (Ultima Underworld Mode)
 * Pure TypeScript math & collision utilities (zero React / DOM dependencies except localStorage helpers).
 */

import { onLevel, levelCell } from './world/caveLevels';
import { getTileAt, isPassable } from './engine';
import { crateAt } from './enemyCrates';
import { DIR_TO_RAD } from './raycasterMath';
import { Direction, GameState } from './types';
import { barredByIce, deepAt } from './swim';
import { openOnFoot } from './monasterySolids';
import { seamBeyond } from './seams';
import { stairSpot } from './undercroft';
import { floorOf, floorSpot, stairBend, stairNod, stairOf, towerPoint, type FloorId, type StairId } from './churchTower';
import { TILE_METERS } from './world/coords';

export type CameraControlMode = 'grid' | 'free3d';
export type CombatControlMode = 'realtime3d' | 'turn_based';
export type HudLayoutMode = 'classic' | 'compact';
export type HudSectionId = 'party' | 'controls' | 'map' | 'chronicle';
export type HudSectionsState = Record<HudSectionId, boolean>;

export const DEFAULT_HUD_SECTIONS: HudSectionsState = {
  party: true,
  controls: true,
  map: true,
  chronicle: true,
};

/** How much of the hand-held torch is drawn. Presentation only: its light, fuel and enemies stay the same. */
export type TorchView = 'full' | 'edge' | 'hidden';
export const TORCH_VIEWS: readonly TorchView[] = ['full', 'edge', 'hidden'];
export const TORCH_VIEW_LABELS: Record<TorchView, string> = { full: 'celá', edge: 'na okraji', hidden: 'zatažená' };
export const nextTorchView = (v: TorchView): TorchView => TORCH_VIEWS[(TORCH_VIEWS.indexOf(v) + 1) % TORCH_VIEWS.length];

export function defaultHudLayout(): HudLayoutMode {
  if (typeof window === 'undefined') return 'classic';
  return window.innerWidth < 1024 ? 'compact' : 'classic';
}

/** Pure-material editions of the Relikviář ("sanctuary") UI skin. */
export type SanctuaryMaterial = 'mixed' | 'paper' | 'stone' | 'wood' | 'metal';
/** Frames and colours of the in-game interface. `classic` is the plain dark style. Presentation only. */
export type UiSkin =
  | 'classic'
  | 'sanctuary'
  | 'sanctuary-paper'
  | 'sanctuary-stone'
  | 'sanctuary-wood'
  | 'sanctuary-metal'
  | 'iron'
  | 'wood'
  | 'stone'
  | 'paper';
export const UI_SKINS: readonly UiSkin[] = ['classic', 'sanctuary', 'iron', 'wood', 'stone', 'paper'];
export const SANCTUARY_VARIANT_SKINS: readonly UiSkin[] = [
  'sanctuary',
  'sanctuary-paper',
  'sanctuary-stone',
  'sanctuary-wood',
  'sanctuary-metal',
];
export const ALL_UI_SKINS: readonly UiSkin[] = [
  'classic',
  'sanctuary',
  'sanctuary-paper',
  'sanctuary-stone',
  'sanctuary-wood',
  'sanctuary-metal',
  'iron',
  'wood',
  'stone',
  'paper',
];
export const UI_SKIN_LABELS: Record<UiSkin, string> = {
  classic: 'původní',
  sanctuary: 'relikviář',
  'sanctuary-paper': 'papír',
  'sanctuary-stone': 'kámen',
  'sanctuary-wood': 'dřevo',
  'sanctuary-metal': 'kov',
  iron: 'železo',
  wood: 'dřevo',
  stone: 'kámen',
  paper: 'papír',
};
export const SANCTUARY_MATERIAL_LABELS: Record<SanctuaryMaterial, string> = {
  mixed: 'smíšený',
  paper: 'papír',
  stone: 'kámen',
  wood: 'dřevo',
  metal: 'kov',
};
export function isSanctuarySkin(skin: UiSkin): boolean {
  return skin === 'sanctuary' || skin.startsWith('sanctuary-');
}
export function sanctuaryMaterialOf(skin: UiSkin): SanctuaryMaterial {
  if (skin === 'sanctuary-paper') return 'paper';
  if (skin === 'sanctuary-stone') return 'stone';
  if (skin === 'sanctuary-wood') return 'wood';
  if (skin === 'sanctuary-metal') return 'metal';
  return 'mixed';
}

export interface ControlSettings {
  uiSkin: UiSkin;
  cameraMode: CameraControlMode;
  combatMode: CombatControlMode;
  hudLayout: HudLayoutMode;
  /** Desktop right HUD sidebar collapsed away so 3D viewport fills 100% width with floating portraits. */
  hudDockCollapsed: boolean;
  /** Per-section expanded/collapsed state for the desktop right HUD sidebar. */
  hudSections: HudSectionsState;
  torchView: TorchView;
  /** The weapon and the shield of the real-time view are put away; an attack or the shield takes them out again. */
  weaponsAway: boolean;
  mouseSensitivity: number;
  invertY: boolean;
  /** Floating stick and direct look on touch screens; enabled by default. */
  touchControls?: boolean;
  /** Optional experimental one-thumb navigation; dual is the default. */
  touchLayout?: 'dual' | 'onehand';
}

export const DEFAULT_CONTROL_SETTINGS: ControlSettings = {
  uiSkin: 'classic',
  cameraMode: 'free3d',
  combatMode: 'realtime3d',
  hudLayout: 'classic',
  hudDockCollapsed: false,
  hudSections: { ...DEFAULT_HUD_SECTIONS },
  torchView: 'full',
  weaponsAway: false,
  mouseSensitivity: 1.0,
  invertY: false,
  touchControls: true,
  touchLayout: 'dual',
};

const CONTROL_STORAGE_KEY = 'subterraneum.uw2fork.controls.v1';

export const FREE_LOOK_MIN_PITCH = -1.12; // ~ -64° looking down into basins/floors
export const FREE_LOOK_MAX_PITCH = 1.18;  // ~ +68° looking up into vaults, domes & sky
export const FREE_PLAYER_RADIUS = 0.27;   // tile units (~0.81m in a 3m corridor)
export const FREE_WALK_SPEED = 1.68;      // tiles / second
export const FREE_SPRINT_MULT = 1.42;

export interface FreeCameraPose {
  /** Absolute 3D insect eye and local surface-up direction, transient and never saved. */
  muscaView?: ReturnType<typeof import('./muscaMotion').flyView>;
  active: boolean;
  /** Continuous tile-space coordinates (tile center = tx + 0.5, ty + 0.5) */
  x: number;
  y: number;
  /** Horizontal heading in radians matching DIR_TO_RAD (0=+X East, -PI/2=-Z North) */
  yaw: number;
  /** Vertical pitch in radians (+up, -down) */
  pitch: number;
  /** Vertical eye offset in meters (dips in sunken basins, lifts slightly on stairs) */
  eyeOffsetY: number;
  /** On the tower stair: how high the foot of the eye stands, in metres. Unset everywhere else. */
  climbY?: number;
  /** On the tower stair: the nod of the head at the treads, added to the pitch and not kept in it. */
  climbTilt?: number;
  /** Head-bob phase & amplitude for footsteps and torch sway */
  bobPhase: number;
  bobAmp: number;
  /** Smoothly damped mouse look angular velocity for tactile 3D torch lag */
  swayYaw: number;
  swayPitch: number;
}

export interface FreeMoveInput {
  forward: number; // -1..1
  strafe: number;  // -1..1 (+1 = right)
  turnYaw: number; // -1..1 (+1 = right)
  turnPitch: number; // -1..1 (+1 = up)
  sprint: boolean;
}

export function clampPitch(pitch: number): number {
  return Math.max(FREE_LOOK_MIN_PITCH, Math.min(FREE_LOOK_MAX_PITCH, pitch));
}

export function normalizeAngle(a: number): number {
  let r = a;
  while (r > Math.PI) r -= Math.PI * 2;
  while (r < -Math.PI) r += Math.PI * 2;
  return r;
}

/**
 * Maps continuous yaw (matching DIR_TO_RAD: 0=East, PI/2=South, PI=West, -PI/2=North)
 * to the nearest cardinal Direction (0=N, 1=E, 2=S, 3=W).
 */
export function yawToCardinal(yaw: number): Direction {
  const a = normalizeAngle(yaw);
  if (a >= -Math.PI * 0.75 && a < -Math.PI * 0.25) return 0; // North (-PI/2)
  if (a >= -Math.PI * 0.25 && a < Math.PI * 0.25) return 1;  // East (0)
  if (a >= Math.PI * 0.25 && a < Math.PI * 0.75) return 2;   // South (+PI/2)
  return 3; // West (±PI)
}

/**
 * Maps a unit orthogonal tile delta (dx, dy) to the relative moveKind expected by moveParty().
 */
export function deltaToMoveKind(
  currentDir: Direction,
  dx: number,
  dy: number
): 'forward' | 'backward' | 'strafe_left' | 'strafe_right' | null {
  let targetDir: Direction | null = null;
  if (dx === 0 && dy === -1) targetDir = 0;
  else if (dx === 1 && dy === 0) targetDir = 1;
  else if (dx === 0 && dy === 1) targetDir = 2;
  else if (dx === -1 && dy === 0) targetDir = 3;
  if (targetDir === null) return null;

  const rel = ((targetDir - currentDir) % 4 + 4) % 4;
  if (rel === 0) return 'forward';
  if (rel === 1) return 'strafe_right';
  if (rel === 2) return 'backward';
  return 'strafe_left';
}

export function createFreeCameraFromState(state: GameState): FreeCameraPose {
  // on the stair under the church the eye stands on the flight, not in the middle of the square
  // on a stair of the tower it stands on the path, on a floor of it clear of the rails and of what stands there
  const level = onLevel(state);
  const stair = stairOf(level);
  const tower = stair ? towerPoint(state.climb ?? 0, stair.id) : null;
  const spot = tower ?? (floorOf(level) ? floorSpot(level as FloorId, state.x, state.y) : stairSpot(state.floor, state.x, state.y));
  return {
    active: true,
    x: spot ? spot.x / TILE_METERS : state.x + 0.5,
    y: spot ? spot.z / TILE_METERS : state.y + 0.5,
    yaw: DIR_TO_RAD[state.dir],
    pitch: 0,
    ...(tower ? inShaft(state.climb ?? 0, DIR_TO_RAD[state.dir], tower, stair!.id) : {}),
    eyeOffsetY: getTileEyeOffsetY(state, state.x, state.y),
    bobPhase: 0,
    bobAmp: 0,
    swayYaw: 0,
    swayPitch: 0,
  };
}

/** A pose loaded or switched to on a tower stair: the height, and the look as the climb would have left it. */
function inShaft(s: number, facing: number, at: { y: number; yaw: number }, stair: StairId) {
  const along = Math.cos(facing - at.yaw);
  return { climbY: at.y, climbTilt: stairNod(s, along, stair) * 1.4, yaw: facing + stairBend(s, along, stair) };
}

/** Returns subtle vertical eye offset (meters) for sunken water/gas basins & stairs */
export function getTileEyeOffsetY(state: GameState, tx: number, ty: number): number {
  const tile = getTileAt(state, state.floor, tx, ty);
  if (!tile) return 0;
  if ((state.floor === 1 || state.floor === 2 || state.floor === 4) && (tile.kind === 'water' || tile.kind === 'gas')) {
    return -0.24;
  }
  if (tile.kind === 'stairs_up') return 0.14;
  if (tile.kind === 'stairs_down') return -0.10;
  return 0;
}

/** Returns whether a continuous circle point can occupy tile (tx, ty) */
export function isFreeTileWalkable(
  state: GameState,
  tx: number,
  ty: number,
  chunkReady?: (x: number, y: number) => boolean
): boolean {
  if (state.floor === 3 && chunkReady && !chunkReady(tx, ty)) return false;
  const tile = getTileAt(state, state.floor, tx, ty);
  return (isPassable(tile) || openOnFoot(tile)) && !crateAt(state, state.floor, tx, ty);
}
/** Where the party's own legs may take it: deep water is no wall to it, it swims (enemies and the cat stay out). */
export function isPartyTileWalkable(state: GameState, tx: number, ty: number, chunkReady?: (tx: number, ty: number) => boolean): boolean {
  // At the bottom of the pit and on top of the overhang only the ledge itself counts
  const level = onLevel(state);
  if (level) return levelCell(level, tx, ty);
  if (barredByIce(state, tx, ty)) return false;
  if (isFreeTileWalkable(state, tx, ty, chunkReady)) return true;
  if (deepAt(state, tx, ty)) return !crateAt(state, state.floor, tx, ty);
  // Over the border of a shared square the other map says what stops the body (seams.ts)
  return seamBeyond(state.floors, state.floor, tx, ty);
}

/** What of the squares stops the body of the free view. On the floors of the tower nothing does: their rails are drawn
 * in metres (clampToFloor), and their ways are narrower than the body is wide in squares, so walls of whole squares held
 * it fast. */
export function isBodyWalkable(state: GameState, tx: number, ty: number, chunkReady?: (tx: number, ty: number) => boolean): boolean {
  return !!floorOf(onLevel(state)) || isPartyTileWalkable(state, tx, ty, chunkReady);
}

/** Checks circle-vs-grid collision against any non-walkable neighboring tile */
export function collidesAt(
  x: number,
  y: number,
  radius: number,
  isWalkable: (tx: number, ty: number) => boolean
): boolean {
  const minTx = Math.floor(x - radius);
  const maxTx = Math.floor(x + radius);
  const minTy = Math.floor(y - radius);
  const maxTy = Math.floor(y + radius);

  for (let ty = minTy; ty <= maxTy; ty++) {
    for (let tx = minTx; tx <= maxTx; tx++) {
      if (isWalkable(tx, ty)) continue;
      // Closest point on solid tile AABB [tx, tx+1] x [ty, ty+1]
      const cx = Math.max(tx, Math.min(x, tx + 1));
      const cy = Math.max(ty, Math.min(y, ty + 1));
      const dx = x - cx;
      const dy = y - cy;
      if (dx * dx + dy * dy < radius * radius) {
        return true;
      }
    }
  }
  return false;
}

export interface FreeStepResult {
  x: number;
  y: number;
  movedDistance: number;
  blocked: boolean;
}

/**
 * Advances continuous 2D tile-space position with smooth axis-separated wall sliding.
 * Prevents corner snagging and never clips into solid walls or locked portcullises.
 */
export function stepFree3DPosition(
  curX: number,
  curY: number,
  yaw: number,
  input: Pick<FreeMoveInput, 'forward' | 'strafe' | 'sprint'>,
  dt: number,
  isWalkable: (tx: number, ty: number) => boolean,
  radius = FREE_PLAYER_RADIUS,
  /** Something in the floor that a step may not cross, e.g. a crack. */
  barrier: (fromX: number, fromY: number, toX: number, toY: number) => boolean = () => false
): FreeStepResult {
  const clampedDt = Math.min(Math.max(dt, 0), 0.08);
  let f = input.forward;
  let s = input.strafe;
  const mag = Math.hypot(f, s);
  if (mag < 1e-4 || clampedDt <= 0) {
    return { x: curX, y: curY, movedDistance: 0, blocked: false };
  }
  if (mag > 1) {
    f /= mag;
    s /= mag;
  }

  const speed = FREE_WALK_SPEED * (input.sprint ? FREE_SPRINT_MULT : 1);
  const fwdX = Math.cos(yaw);
  const fwdY = Math.sin(yaw);
  const rightX = -fwdY;
  const rightY = fwdX;

  const totalDx = (fwdX * f + rightX * s) * speed * clampedDt;
  const totalDy = (fwdY * f + rightY * s) * speed * clampedDt;

  // Sub-step if moving fast so we never tunnel through corners
  const steps = Math.max(1, Math.ceil(Math.hypot(totalDx, totalDy) / 0.08));
  const stepDx = totalDx / steps;
  const stepDy = totalDy / steps;

  let nx = curX;
  let ny = curY;
  let blocked = false;

  for (let i = 0; i < steps; i++) {
    const tryX = nx + stepDx;
    if (!collidesAt(tryX, ny, radius, isWalkable) && !barrier(nx, ny, tryX, ny)) {
      nx = tryX;
    } else {
      blocked = true;
    }

    const tryY = ny + stepDy;
    if (!collidesAt(nx, tryY, radius, isWalkable) && !barrier(nx, ny, nx, tryY)) {
      ny = tryY;
    } else {
      blocked = true;
    }
  }

  return {
    x: nx,
    y: ny,
    movedDistance: Math.hypot(nx - curX, ny - curY),
    blocked,
  };
}

export function readControlSettings(): ControlSettings {
  const autoLayout = defaultHudLayout();
  const baseDefaults: ControlSettings = {
    ...DEFAULT_CONTROL_SETTINGS,
    hudLayout: autoLayout,
    hudSections: { ...DEFAULT_HUD_SECTIONS },
  };
  if (typeof window === 'undefined') return baseDefaults;
  try {
    const raw = window.localStorage.getItem(CONTROL_STORAGE_KEY);
    if (!raw) return baseDefaults;
    const parsed = JSON.parse(raw) as Partial<ControlSettings>;
    const cameraMode: CameraControlMode = parsed.cameraMode === 'grid' ? 'grid' : 'free3d';
    const combatMode: CombatControlMode = parsed.combatMode === 'turn_based' ? 'turn_based' : 'realtime3d';
    const hudLayout: HudLayoutMode =
      parsed.hudLayout === 'classic' || parsed.hudLayout === 'compact' ? parsed.hudLayout : autoLayout;
    const hudDockCollapsed = Boolean(parsed.hudDockCollapsed);
    const rawSec: Partial<HudSectionsState> =
      parsed.hudSections && typeof parsed.hudSections === 'object' ? parsed.hudSections : {};
    const hudSections: HudSectionsState = {
      party: typeof rawSec.party === 'boolean' ? rawSec.party : DEFAULT_HUD_SECTIONS.party,
      controls: typeof rawSec.controls === 'boolean' ? rawSec.controls : DEFAULT_HUD_SECTIONS.controls,
      map: typeof rawSec.map === 'boolean' ? rawSec.map : DEFAULT_HUD_SECTIONS.map,
      chronicle: typeof rawSec.chronicle === 'boolean' ? rawSec.chronicle : DEFAULT_HUD_SECTIONS.chronicle,
    };
    const torchView: TorchView = TORCH_VIEWS.find((v) => v === parsed.torchView) ?? 'full';
    const mouseSensitivity =
      typeof parsed.mouseSensitivity === 'number' && Number.isFinite(parsed.mouseSensitivity)
        ? Math.max(0.3, Math.min(2.0, parsed.mouseSensitivity))
        : DEFAULT_CONTROL_SETTINGS.mouseSensitivity;
    const invertY = Boolean(parsed.invertY);
    const uiSkin: UiSkin = ALL_UI_SKINS.find((v) => v === parsed.uiSkin) ?? 'classic';
    return { uiSkin, cameraMode, combatMode, hudLayout, hudDockCollapsed, hudSections, torchView, weaponsAway: parsed.weaponsAway === true, mouseSensitivity, invertY, touchControls: parsed.touchControls !== false, touchLayout: parsed.touchLayout === 'onehand' ? 'onehand' : 'dual' };
  } catch {
    return baseDefaults;
  }
}

export function saveControlSettings(settings: ControlSettings): void {
  if (typeof window === 'undefined') return;
  try {
    window.localStorage.setItem(CONTROL_STORAGE_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage quota / privacy mode failures cleanly
  }
}

/** One press of an on-screen arrow in the free 3D view: a step to the middle of the next square or a quarter turn. */
export type PadMove = 'forward' | 'backward' | 'strafe_left' | 'strafe_right' | 'turn_left' | 'turn_right';
export interface PadGlide {
  x: number;
  y: number;
  yaw: number;
  /** Seconds after which it gives up, e.g. against somebody standing in the way. */
  left: number;
}
const PAD_TURN: Record<Exclude<PadMove, 'turn_left' | 'turn_right'>, number> = { forward: 0, strafe_right: 1, backward: 2, strafe_left: 3 };

/** Where the press leads. A press during a glide counts on from its goal, so that quick presses add up. */
export function padGlide(pose: { x: number; y: number; yaw: number }, running: PadGlide | null, move: PadMove): PadGlide {
  const from = running ?? pose;
  const dir = yawToCardinal(from.yaw);
  if (move === 'turn_left' || move === 'turn_right') {
    const to = (dir + (move === 'turn_right' ? 1 : 3)) % 4;
    return { x: from.x, y: from.y, yaw: DIR_TO_RAD[to as Direction], left: 1.2 };
  }
  const [dx, dy] = [[0, -1], [1, 0], [0, 1], [-1, 0]][(dir + PAD_TURN[move]) % 4];
  return { x: Math.floor(from.x) + 0.5 + dx, y: Math.floor(from.y) + 0.5 + dy, yaw: DIR_TO_RAD[dir], left: 1.6 };
}

/** Moves the pose along the glide by one frame; false once it is over. */
export function stepPadGlide(pose: FreeCameraPose, glide: PadGlide, dt: number, isWalkable: (tx: number, ty: number) => boolean,
  pace = 1, barrier: (fromX: number, fromY: number, toX: number, toY: number) => boolean = () => false): boolean {
  glide.left -= dt;
  const turn = normalizeAngle(glide.yaw - pose.yaw);
  const yawStep = Math.sign(turn) * Math.min(Math.abs(turn), dt * 5.2);
  pose.yaw = normalizeAngle(pose.yaw + yawStep);
  const dx = glide.x - pose.x;
  const dy = glide.y - pose.y;
  const dist = Math.hypot(dx, dy);
  const step = Math.min(dist, dt * FREE_WALK_SPEED * 1.35 * pace);
  if (dist > 1e-4) {
    const nx = pose.x + (dx / dist) * step;
    const ny = pose.y + (dy / dist) * step;
    if (!collidesAt(nx, pose.y, FREE_PLAYER_RADIUS, isWalkable) && !barrier(pose.x, pose.y, nx, pose.y)) pose.x = nx;
    if (!collidesAt(pose.x, ny, FREE_PLAYER_RADIUS, isWalkable) && !barrier(pose.x, pose.y, pose.x, ny)) pose.y = ny;
  }
  return glide.left > 0 && (dist - step > 0.02 || Math.abs(turn - yawStep) > 0.02);
}
