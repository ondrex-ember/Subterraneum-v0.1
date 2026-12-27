/**
 * The ball of a flail on its chain: a rope of a few links under real gravity, no rendering.
 * It lives in world space, so walking off, turning round and every swing of the arm reach the ball through the chain alone.
 */
export type V3 = [number, number, number];
const STEP = 1 / 120;
const GRAVITY = 9.81;
/** Part of the speed relative to the hand that is lost in a second: air, and the links rubbing on each other. */
const DRAG = 1.9;

export class FlailChain {
  /** Joints from the end of the haft to the middle of the ball. */
  readonly points: V3[];
  private readonly before: V3[];
  private readonly lengths: number[];
  private hand: V3 = [0, 0, 0];
  private rest = true;
  private left = 0;
  /** Twist of the ball around its chain, radians. */
  twist = 0;
  private twistSpeed = 0;

  constructor(links: number, private readonly link: number, private readonly toBall: number, private readonly ballRadius: number, private readonly haftRadius: number) {
    this.points = Array.from({ length: links + 2 }, () => [0, 0, 0] as V3);
    this.before = this.points.map(() => [0, 0, 0] as V3);
    this.lengths = Array.from({ length: links + 1 }, (_, i) => (i === links ? toBall : link));
  }
  get length(): number {
    return this.lengths.reduce((a, b) => a + b, 0);
  }
  get ball(): V3 {
    return this.points[this.points.length - 1];
  }
  /** Forgets the past: the weapon has just been taken out or the party has been moved elsewhere. */
  reset(): void {
    this.rest = true;
  }
  private hang(tip: V3, foot: V3): void {
    let y = tip[1];
    this.points.forEach((p, i) => {
      if (i) y -= this.lengths[i - 1];
      p[0] = tip[0] + i * 1e-3;
      p[1] = y;
      p[2] = tip[2];
    });
    for (let n = 0; n < 40; n++) {
      this.keepOffHaft(tip, foot);
      for (let i = this.points.length - 2; i >= 0; i--) this.tie(i, i === 0 ? 1 : 0.5);
      for (let i = 0; i < this.points.length - 1; i++) this.tie(i, 1);
    }
    this.points.forEach((p, i) => (this.before[i] = [...p]));
    this.hand = [...tip];
    this.rest = false;
    this.left = 0;
    this.twistSpeed = 0;
  }
  /** The ball has struck something: it loses its force and springs back a little. */
  strike(): void {
    const i = this.points.length - 1;
    for (let j = 1; j <= i; j++) {
      const back = j === i ? -0.35 : 0.2;
      for (let k = 0; k < 3; k++) this.before[j][k] = this.points[j][k] - (this.points[j][k] - this.before[j][k]) * back;
    }
    this.twistSpeed += 9;
  }
  /** `tip` is the end of the haft and `grip` its other end, both in world space, now. */
  step(tip: V3, grip: V3, dt: number): void {
    const jump = Math.hypot(tip[0] - this.hand[0], tip[1] - this.hand[1], tip[2] - this.hand[2]);
    if (this.rest || jump > 1.2) this.hang(tip, grip);
    if (dt <= 0) return;
    this.left = Math.min(0.1, this.left + dt);
    const steps = Math.floor(this.left / STEP);
    if (!steps) return;
    this.left -= steps * STEP;
    const from = this.hand;
    const move: V3 = [(tip[0] - from[0]) / steps, (tip[1] - from[1]) / steps, (tip[2] - from[2]) / steps];
    const keep = Math.exp(-DRAG * STEP);
    const last = this.points.length - 1;
    for (let s = 1; s <= steps; s++) {
      const hand: V3 = [from[0] + move[0] * s, from[1] + move[1] * s, from[2] + move[2] * s];
      const foot: V3 = [grip[0] - tip[0] + hand[0], grip[1] - tip[1] + hand[1], grip[2] - tip[2] + hand[2]];
      for (let i = 1; i <= last; i++) {
        const p = this.points[i], q = this.before[i];
        for (let k = 0; k < 3; k++) {
          // Drag works against the speed relative to the hand, a steady walk does not blow the ball back
          const v = p[k] - q[k];
          const next = p[k] + move[k] + (v - move[k]) * keep + (k === 1 ? -GRAVITY * STEP * STEP : 0);
          q[k] = p[k];
          p[k] = next;
        }
      }
      this.points[0] = hand;
      for (let n = 0; n < 14; n++) {
        for (let i = 0; i < last; i++) this.tie(i, i === 0 ? 1 : i + 1 === last ? 0.12 : 0.5);
        this.keepOffHaft(hand, foot);
      }
      // The chain never stretches, whatever is left over
      for (let i = 0; i < last; i++) this.tie(i, 1);
      this.twistSpeed *= Math.exp(-1.4 * STEP);
      this.twist += this.twistSpeed * STEP;
    }
    const b = this.ball, o = this.before[last];
    this.twistSpeed += ((b[0] - o[0] - move[0]) * 0.6 + (b[2] - o[2] - move[2]) * 0.4) * 6;
    this.hand = [...tip];
  }
  /** Brings joint i+1 to its distance from joint i; `share` is how much of it the lower one moves. */
  private tie(i: number, share: number): void {
    const a = this.points[i], b = this.points[i + 1];
    const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], d = Math.hypot(dx, dy, dz) || 1e-6;
    const off = (d - this.lengths[i]) / d;
    b[0] -= dx * off * share;
    b[1] -= dy * off * share;
    b[2] -= dz * off * share;
    if (share < 1) {
      a[0] += dx * off * (1 - share);
      a[1] += dy * off * (1 - share);
      a[2] += dz * off * (1 - share);
    }
  }
  private keepOffHaft(tip: V3, foot: V3): void {
    const b = this.ball, ax = foot[0] - tip[0], ay = foot[1] - tip[1], az = foot[2] - tip[2];
    const t = Math.max(0, Math.min(1, ((b[0] - tip[0]) * ax + (b[1] - tip[1]) * ay + (b[2] - tip[2]) * az) / (ax * ax + ay * ay + az * az || 1)));
    const dx = b[0] - tip[0] - ax * t, dy = b[1] - tip[1] - ay * t, dz = b[2] - tip[2] - az * t;
    const d = Math.hypot(dx, dy, dz) || 1e-6, min = this.ballRadius + this.haftRadius;
    if (d >= min) return;
    const push = (min - d) / d;
    b[0] += dx * push;
    b[1] += dy * push;
    b[2] += dz * push;
  }
}
