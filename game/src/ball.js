// ball.js — the ball: ground physics with friction, a height axis so shots rise and
// drop, a fading motion trail so it reads at speed, and a shadow that stays on the
// grass while the ball itself climbs.

import { PITCH, GOAL } from './pitch.js';

export const BALL_R = 7;
const FRICTION = 0.55;   // per second, exponential damping of ground speed
const GRAVITY = 900;     // px/s^2 pulling height back to the grass
const BOUNCE = 0.45;     // height kept after a bounce

export class Ball {
  constructor() {
    this.x = PITCH.cx; this.y = PITCH.cy;
    this.vx = 0; this.vy = 0;
    this.z = 0; this.vz = 0;   // height above the grass
    this.owner = null;         // Player carrying it, or null when loose
    this.trail = [];           // recent {x, y, z} samples for the motion trail
    this.spin = 0;
    this.lastTouch = null;     // team id that last touched it (for stats)
  }

  reset(x, y) {
    this.x = x; this.y = y;
    this.vx = 0; this.vy = 0; this.z = 0; this.vz = 0;
    this.owner = null;
    this.trail.length = 0;
  }

  // A ground pass: fast, flat, with a little lead toward the receiver's run.
  passTo(tx, ty, power) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const speed = Math.min(760, 340 + power * 420);
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    this.vz = 0;
    this.owner = null;
  }

  // A shot: rises off the boot, climbs, then drops back to the grass.
  // The launch angle is picked so the ball arcs and dips back under the bar
  // by the time it reaches the goal line, instead of sailing over it.
  shootAt(tx, ty, power) {
    const dx = tx - this.x, dy = ty - this.y;
    const d = Math.max(1, Math.hypot(dx, dy));
    const speed = 520 + power * 520;
    this.vx = (dx / d) * speed;
    this.vy = (dy / d) * speed;
    const t = d / speed; // seconds until the ball reaches its target
    this.vz = Math.min(330, (14 + 450 * t * t) / t);
    this.z = 2;
    this.owner = null;
  }

  // Loose-ball knock after a tackle: pops out sideways, stays low.
  knockLoose(angle, power) {
    this.vx = Math.cos(angle) * power;
    this.vy = Math.sin(angle) * power;
    this.vz = 90;
    this.z = 2;
    this.owner = null;
  }

  step(dt) {
    if (this.owner) {
      // Glued to the carrier's boot, a touch ahead of the run.
      const px = Math.cos(this.owner.face), py = Math.sin(this.owner.face);
      this.x = this.owner.x + px * 18;
      this.y = this.owner.y + py * 18;
      this.z = 0;
      this.vx = this.owner.vx; this.vy = this.owner.vy;
    } else {
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      const damp = Math.exp(-FRICTION * dt);
      this.vx *= damp;
      this.vy *= damp;
      if (this.z > 0 || this.vz > 0) {
        this.z += this.vz * dt;
        this.vz -= GRAVITY * dt;
        if (this.z <= 0) {
          this.z = 0;
          this.vz = Math.abs(this.vz) > 120 ? -this.vz * BOUNCE : 0;
          if (this.vz === 0) this.vz = 0;
        }
      }
      // Bounce off the touchlines and goal lines; the goal mouth swallows it instead.
      const inMouth = Math.abs(this.y - PITCH.cy) < GOAL.half - 2 && this.z < 26;
      if (!inMouth) {
        if (this.x < PITCH.x + BALL_R) { this.x = PITCH.x + BALL_R; this.vx = Math.abs(this.vx) * 0.55; }
        if (this.x > PITCH.right - BALL_R) { this.x = PITCH.right - BALL_R; this.vx = -Math.abs(this.vx) * 0.55; }
      }
      if (this.y < PITCH.y + BALL_R) { this.y = PITCH.y + BALL_R; this.vy = Math.abs(this.vy) * 0.55; }
      if (this.y > PITCH.bottom - BALL_R) { this.y = PITCH.bottom - BALL_R; this.vy = -Math.abs(this.vy) * 0.55; }
    }
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 60) this.spin += dt * speed / 6;
    this.trail.push({ x: this.x, y: this.y - this.z, z: this.z });
    if (this.trail.length > 14) this.trail.shift();
  }

  // True when the ball has crossed a goal line inside the mouth, low enough to count.
  goalSide() {
    if (this.owner) return 0;
    if (Math.abs(this.y - PITCH.cy) < GOAL.half - 2 && this.z < 24) {
      if (this.x <= PITCH.x - 4) return -1; // into the left goal
      if (this.x >= PITCH.right + 4) return 1; // into the right goal
    }
    return 0;
  }

  draw(ctx) {
    // Trail: fading dots behind a fast ball.
    const speed = Math.hypot(this.vx, this.vy);
    if (speed > 240 && !this.owner) {
      for (let i = 0; i < this.trail.length; i++) {
        const p = this.trail[i];
        const a = (i / this.trail.length) * 0.35;
        ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, BALL_R * (0.4 + 0.5 * (i / this.trail.length)), 0, Math.PI * 2);
        ctx.fill();
      }
    }
    const bx = this.x, by = this.y - this.z;
    // Shadow stays on the grass and shrinks as the ball climbs.
    const shadowScale = Math.max(0.4, 1 - this.z / 160);
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + 4, BALL_R * shadowScale, BALL_R * 0.45 * shadowScale, 0, 0, Math.PI * 2);
    ctx.fill();
    // Ball: white with black pentagon patches that spin with travel.
    ctx.fillStyle = '#f8fafc';
    ctx.beginPath();
    ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#0f172a';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(bx, by, BALL_R, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = '#0f172a';
    for (let i = 0; i < 5; i++) {
      const a = this.spin + (i * Math.PI * 2) / 5;
      ctx.beginPath();
      ctx.arc(bx + Math.cos(a) * 3.4, by + Math.sin(a) * 3.4, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.beginPath();
    ctx.arc(bx, by, 1.6, 0, Math.PI * 2);
    ctx.fill();
  }
}
