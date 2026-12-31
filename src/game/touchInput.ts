/** Pure input state for free3d. Pointer roles never swap when a finger crosses the centre. */
export type MoveAxes = { forward: number; strafe: number };
export type TouchRole = 'move' | 'look';
export type TouchLayout = 'dual' | 'onehand';
export type TouchBeginOptions = { layout?: TouchLayout; lowerY?: number; startedAt?: number };
export const ONE_HAND_LOWER_ZONE = .54;
export const TAP_MAX_MS = 250;
export const TAP_MAX_PX = 9;
/** Pointer capability can report 'fine' on an installed foldable PWA. */
export function detectTouchDevice(maxPoints: number, coarse: boolean, small: boolean, standalone: boolean) {
  return coarse || (maxPoints > 0 && (small || standalone));
}
type Finger = { id: number; x: number; y: number };
export const TOUCH_RADIUS = 52;
export const TOUCH_DEADZONE = 0.16;

export function joystickVector(dx: number, dy: number, radius = TOUCH_RADIUS, deadzone = TOUCH_DEADZONE) {
  const length = Math.hypot(dx, dy);
  const reach = Math.min(length, radius);
  const strength = Math.max(0, (reach / radius - deadzone) / (1 - deadzone));
  const ux = length > 0 ? dx / length : 0;
  const uy = length > 0 ? dy / length : 0;
  return { forward: strength ? -uy * strength : 0, strafe: strength ? ux * strength : 0, knobX: ux * reach, knobY: uy * reach };
}

/** Keep existing keyboard semantics. Touch never adds speed on top of held keys. */
export function movementAxes(keys: ReadonlySet<string>, touch: MoveAxes): MoveAxes {
  const forward = Number(keys.has('KeyW') || keys.has('ArrowUp')) - Number(keys.has('KeyS') || keys.has('ArrowDown'));
  const strafe = Number(keys.has('KeyD')) - Number(keys.has('KeyA'));
  return forward || strafe ? { forward, strafe } : touch;
}

export class TouchInput {
  moveFinger: Finger | null = null;
  lookFinger: Finger | null = null;
  movement: MoveAxes = { forward: 0, strafe: 0 };
  knobX = 0;
  knobY = 0;
  radius = TOUCH_RADIUS;
  turnYaw = 0;
  private moveLayout: TouchLayout = 'dual';
  private lookStart = { at: 0, x: 0, y: 0, maxDistance: 0 };

  begin(id: number, x: number, y: number, middleX: number, radius = TOUCH_RADIUS, options: TouchBeginOptions = {}): TouchRole | null {
    if (this.owns(id)) return null;
    const layout = options.layout ?? 'dual';
    if (layout === 'onehand' && (this.moveFinger || this.lookFinger)) return null;
    const movementZone = layout === 'onehand' ? y >= (options.lowerY ?? Infinity) : x < middleX;
    if (movementZone) {
      if (this.moveFinger) return null;
      this.moveFinger = { id, x, y };
      this.radius = radius;
      this.moveLayout = layout;
      this.movement = { forward: 0, strafe: 0 };
      this.turnYaw = 0;
      this.knobX = this.knobY = 0;
      return 'move';
    }
    if (this.lookFinger) return null;
    this.lookFinger = { id, x, y };
    this.lookStart = { at: options.startedAt ?? 0, x, y, maxDistance: 0 };
    return 'look';
  }
  owns(id: number) { return this.moveFinger?.id === id || this.lookFinger?.id === id; }
  update(id: number, x: number, y: number): { role: TouchRole; dx: number; dy: number } | null {
    if (this.moveFinger?.id === id) {
      const axes = joystickVector(x - this.moveFinger.x, y - this.moveFinger.y, this.radius);
      this.movement = { forward: axes.forward, strafe: this.moveLayout === 'onehand' ? 0 : axes.strafe };
      this.turnYaw = this.moveLayout === 'onehand' ? axes.strafe : 0;
      this.knobX = axes.knobX;
      this.knobY = axes.knobY;
      return { role: 'move', dx: 0, dy: 0 };
    }
    if (this.lookFinger?.id === id) {
      const dx = x - this.lookFinger.x, dy = y - this.lookFinger.y;
      this.lookStart.maxDistance = Math.max(this.lookStart.maxDistance, Math.hypot(x - this.lookStart.x, y - this.lookStart.y));
      this.lookFinger.x = x;
      this.lookFinger.y = y;
      return { role: 'look', dx, dy };
    }
    return null;
  }
  isLookTap(id: number, now: number, x?: number, y?: number) {
    const start = this.lookStart;
    const releaseDistance = x === undefined || y === undefined ? 0 : Math.hypot(x - start.x, y - start.y);
    return this.lookFinger?.id === id && now >= start.at && now - start.at <= TAP_MAX_MS &&
      Math.max(start.maxDistance, releaseDistance) <= TAP_MAX_PX;
  }
  end(id: number) {
    if (this.moveFinger?.id === id) {
      this.moveFinger = null;
      this.movement = { forward: 0, strafe: 0 };
      this.turnYaw = 0;
      this.knobX = this.knobY = 0;
      return true;
    }
    if (this.lookFinger?.id === id) { this.lookFinger = null; return true; }
    return false;
  }
  reset(): number[] {
    const ids = [this.moveFinger?.id, this.lookFinger?.id].filter((id): id is number => id !== undefined);
    for (const id of ids) this.end(id);
    return ids;
  }
}
