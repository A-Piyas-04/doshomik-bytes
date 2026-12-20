/** Radians the stage turns per pixel dragged. */
const PER_PX = 0.011;
const FRICTION = 2.8;
const SPRING_K = 38;
const SPRING_C = 2 * Math.sqrt(SPRING_K) * 0.9;

/**
 * An artifact stage's turn, outside React, shared by the artifacts here (first written for the
 * student dropout forest, which was not merged): the finger turns it directly; on release it glides
 * on and slows to a stop; `spinTo` turns it on a spring (the shortest way) to an angle, such as a
 * tapped object to the front. The render loop calls `step(dt)` once a frame and stops asking for frames once
 * `moving()` is false.
 */
export class SpinController {
  private angle: number;
  private vel = 0;
  private target: number | null;
  private dragging = false;
  private dragFrom = 0;
  private finger = 0;
  private screen: { x: number; y: number }[] = [];
  private clock = 0;
  private wakeFn: (() => void) | null = null;

  constructor(start: number, settleTo: number | null) {
    this.angle = start;
    this.target = settleTo;
  }

  /** The canvas's "draw a frame" call, so touches can wake an idle canvas. */
  setWake(fn: () => void) {
    this.wakeFn = fn;
  }

  wake() {
    this.wakeFn?.();
  }

  /** Seconds of drawn frames since the scene appeared: the clock the voting runs on. */
  time() {
    return this.clock;
  }

  dragStart() {
    this.dragging = true;
    this.target = null;
    this.dragFrom = this.angle;
    this.finger = this.angle;
    this.vel = 0;
  }

  dragMove(translationX: number) {
    this.finger = this.dragFrom + translationX * PER_PX;
  }

  dragEnd(velocityX: number) {
    if (!this.dragging) return;
    this.dragging = false;
    this.vel = velocityX * PER_PX;
  }

  dragCancel() {
    this.dragging = false;
  }

  /** Turn to `angle` (or the same angle a whole turn away, whichever is nearer). */
  spinTo(angle: number) {
    const turn = Math.PI * 2;
    const delta = ((((angle - this.angle) % turn) + turn * 1.5) % turn) - turn / 2;
    this.target = this.angle + delta;
    this.dragging = false;
  }

  moving() {
    return this.dragging || this.target !== null || Math.abs(this.vel) > 0.004;
  }

  step(dt: number) {
    this.clock += dt;
    if (this.dragging) {
      const next = this.angle + (this.finger - this.angle) * Math.min(1, dt * 26);
      this.vel = (next - this.angle) / Math.max(dt, 1e-3);
      this.angle = next;
    } else if (this.target !== null) {
      const acc = (this.target - this.angle) * SPRING_K - this.vel * SPRING_C;
      this.vel += acc * dt;
      this.angle += this.vel * dt;
      if (Math.abs(this.target - this.angle) < 0.001 && Math.abs(this.vel) < 0.01) {
        this.angle = this.target;
        this.vel = 0;
        this.target = null;
      }
    } else {
      this.vel *= Math.exp(-FRICTION * dt);
      this.angle += this.vel * dt;
      if (Math.abs(this.vel) <= 0.004) this.vel = 0;
    }
    return this.angle;
  }

  setProjected(points: { x: number; y: number }[]) {
    this.screen = points;
  }

  /** The tree nearest a tap (stage coordinates), or null if none is close. */
  hit(x: number, y: number): number | null {
    let best: number | null = null;
    let bestD = 46;
    this.screen.forEach((p, i) => {
      const d = Math.hypot(p.x - x, p.y - y);
      if (d < bestD) {
        bestD = d;
        best = i;
      }
    });
    return best;
  }
}
