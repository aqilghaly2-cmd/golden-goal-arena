// players.js — the footballers: running, sprinting on a stamina gauge, tackling,
// and being drawn as readable kit-coloured figures with a number, a facing tick and
// a run-cycle bob. One player per object; the match owns the array of them.

import { PITCH, GOAL } from './pitch.js';

export const PLAYER_R = 13;
const BASE_SPEED = 215;
const SPRINT_SPEED = 305;
const STAMINA_MAX = 100;
const STAMINA_DRAIN = 26;   // per second while sprinting
const STAMINA_REGEN = 15;   // per second while not sprinting
const STAMINA_FLOOR = 18;   // below this the legs go heavy

export class Player {
  constructor(team, def, index) {
    this.team = team;
    this.name = def.name;
    this.number = def.number;
    this.role = def.role;
    this.index = index;
    this.x = 0; this.y = 0;
    this.vx = 0; this.vy = 0;
    this.face = team.attackDir; // facing angle in radians (0 = right)
    this.stamina = STAMINA_MAX;
    this.sprinting = false;
    this.runPhase = Math.random() * Math.PI * 2;
    this.hasBall = false;
    this.tackleCd = 0;
    this.decideCd = 0; // seconds until the carrier reconsiders pass/shoot/dribble
    this.stumble = 0; // seconds the player cannot move/collect after being tackled
    this.controlled = false; // the human's current player (home team only)
    this.pressing = false;
  }

  get speed() {
    const tired = this.stamina < STAMINA_FLOOR ? 0.82 : 1;
    return (this.sprinting && this.stamina > 1 ? SPRINT_SPEED : BASE_SPEED) * tired;
  }

  // Move toward a target point, or along a raw direction vector (already normalised).
  steer(tx, ty, dt, sprint) {
    const dx = tx - this.x;
    const dy = ty - this.y;
    const d = Math.hypot(dx, dy);
    if (d < 2) { this.vx *= 0.8; this.vy *= 0.8; return; }
    this.sprinting = sprint && this.stamina > 1;
    const sp = this.speed;
    this.vx = (dx / d) * sp;
    this.vy = (dy / d) * sp;
    this.face = Math.atan2(dy, dx);
  }

  step(dt) {
    if (this.tackleCd > 0) this.tackleCd -= dt;
    if (this.decideCd > 0) this.decideCd -= dt;
    if (this.stumble > 0) {
      this.stumble -= dt;
      this.vx = 0; this.vy = 0;
      this.runPhase += dt * 2;
      return;
    }
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    // Stay inside the pitch (goalkeepers may step a little into the goal mouth).
    const inGoalMouth = Math.abs(this.y - PITCH.cy) < GOAL.half;
    const overhang = this.role === 'GK' && inGoalMouth ? GOAL.depth : 0;
    this.x = Math.max(PITCH.x - overhang + 2, Math.min(PITCH.right + overhang - 2, this.x));
    this.y = Math.max(PITCH.y + 2, Math.min(PITCH.bottom - 2, this.y));
    // Stamina: sprint drains, rest refills; sprint locks out when empty.
    if (this.sprinting) this.stamina = Math.max(0, this.stamina - STAMINA_DRAIN * dt);
    else this.stamina = Math.min(STAMINA_MAX, this.stamina + STAMINA_REGEN * dt);
    const moving = Math.hypot(this.vx, this.vy);
    if (moving > 20) this.runPhase += dt * (moving / 24);
    // Ease velocity so players stop rather than slide.
    this.vx *= Math.pow(0.0001, dt);
    this.vy *= Math.pow(0.0001, dt);
  }

  // A shoulder press: a short lunge at the ball carrier. Returns true when it connects.
  tackle(ballCarrier) {
    if (this.tackleCd > 0 || !ballCarrier) return false;
    this.tackleCd = 0.9;
    const d = Math.hypot(ballCarrier.x - this.x, ballCarrier.y - this.y);
    if (d < PLAYER_R + 26) {
      // Knock the ball loose sideways with a little pop.
      const a = Math.atan2(this.y - ballCarrier.y, this.x - ballCarrier.x) + Math.PI;
      return { loose: true, angle: a, power: 330 };
    }
    return { loose: false };
  }

  draw(ctx, t) {
    const bob = Math.sin(this.runPhase) * (Math.hypot(this.vx, this.vy) > 30 ? 1.6 : 0.5);
    const isGK = this.role === 'GK';
    const shirt = isGK ? this.team.gkShirt : this.team.shirt;
    // Contact shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.ellipse(this.x, this.y + PLAYER_R * 0.85, PLAYER_R * 0.95, PLAYER_R * 0.38, 0, 0, Math.PI * 2);
    ctx.fill();
    // Legs: two small feet alternating with the run cycle.
    const step = Math.sin(this.runPhase) * 5;
    const px = Math.cos(this.face), py = Math.sin(this.face);
    const nx = -py, ny = px;
    ctx.fillStyle = this.team.shorts;
    ctx.beginPath();
    ctx.arc(this.x + nx * 5 + px * step, this.y + ny * 5 + py * step + 3, 4, 0, Math.PI * 2);
    ctx.arc(this.x - nx * 5 - px * step, this.y - ny * 5 - py * step + 3, 4, 0, Math.PI * 2);
    ctx.fill();
    // Body: kit circle with trim ring and number.
    ctx.fillStyle = shirt;
    ctx.beginPath();
    ctx.arc(this.x, this.y - bob, PLAYER_R, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = this.team.trim;
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(this.x, this.y - bob, PLAYER_R - 1, 0, Math.PI * 2);
    ctx.stroke();
    // Facing tick: a short nose in the running direction.
    ctx.strokeStyle = this.team.trim;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(this.x + px * (PLAYER_R - 3), this.y - bob + py * (PLAYER_R - 3));
    ctx.lineTo(this.x + px * (PLAYER_R + 5), this.y - bob + py * (PLAYER_R + 5));
    ctx.stroke();
    // Number.
    ctx.fillStyle = isGK ? '#ffffff' : this.team.trim;
    ctx.font = 'bold 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(this.number), this.x, this.y - bob + 0.5);
    // Controlled-player ring + name tag for the human's player.
    if (this.controlled) {
      ctx.strokeStyle = '#f8fafc';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(this.x, this.y - bob, PLAYER_R + 5 + Math.sin(t * 5) * 1.5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = 'rgba(15,23,42,0.85)';
      const label = this.name.toUpperCase();
      ctx.font = 'bold 10px system-ui, sans-serif';
      const w = ctx.measureText(label).width + 10;
      ctx.beginPath();
      ctx.roundRect(this.x - w / 2, this.y - bob - PLAYER_R - 22, w, 14, 7);
      ctx.fill();
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(label, this.x, this.y - bob - PLAYER_R - 14.5);
    }
  }
}
