// main.js — boot + game loop for Golden Goal Arena. Builds the shared state, steps
// the match, drives the human-controlled player, and renders stadium → pitch →
// players → ball → confetti → HUD, in that order, every frame.

import { VIEW, PITCH, makeCrowd, drawStadium, drawPitch, updateConfetti, drawConfetti } from './pitch.js';
import { Controls } from './controls.js';
import { SoundBank } from './audio.js';
import { Match, buildPlayers, buildBall } from './match.js';
import { updateAI } from './ai.js';
import {
  drawScoreboard, drawMeters, drawGoalBanner, drawCountdown,
  drawMenu, drawFullTime, drawPaused,
} from './hud.js';
import { parseParams, applyShot } from './shots.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
canvas.width = VIEW.w;
canvas.height = VIEW.h;

// Shared game state: every module reads and writes this one object.
const state = {
  time: 0,
  players: buildPlayers(),
  ball: buildBall(),
  controls: new Controls(canvas),
  sound: new SoundBank(),
  crowd: makeCrowd(20261207),
  confetti: [],
  crowdExcitement: 0.25,
  crowdWave: 0,
  controlled: null,
  autoplay: false,
  freezeCharge: false,
  frozen: false, // staged ?shot= states hold still for screenshots
  paused: false,
  seed: 1,
};
state.match = new Match(state);

function placeForMenu() {
  // Teams lined up in formation behind the title card.
  state.match.setupKickoff();
  state.match.phase = 'menu';
  state.match.phaseT = 0;
  state.match.score = [0, 0];
  state.match.elapsed = 0;
  state.ball.reset(PITCH.cx, PITCH.cy);
}

placeForMenu();

// Deterministic staging (?shot=) and autoplay (?autoplay=1) for screenshots/playtests.
const params = parseParams(window.location.search);
state.seed = params.seed;
if (params.autoplay) {
  state.autoplay = true;
  state.match.startMatch();
} else if (params.shot) {
  applyShot(state, params);
}

// Debug + playtest hook: window.__gga exposes live state (score, clock, phase).
window.__gga = {
  state,
  score: () => state.match.score.slice(),
  clock: () => state.match.clockText(),
  phase: () => state.match.phase,
  shots: () => state.match.stats.shots.slice(),
};

// Human input: drive the controlled player, pass, charge/release a shot, tackle.
function humanControl(dt) {
  const m = state.match;
  const c = state.controls;
  if (m.phase !== 'play' || state.autoplay) return;
  const pl = state.controlled;
  if (!pl) return;
  const mv = c.moveVector();
  if (mv) {
    pl.steer(pl.x + mv.x * 60, pl.y + mv.y * 60, dt, c.sprint);
  } else {
    // No input: ease to a stop, face the ball.
    pl.vx *= Math.pow(0.001, dt);
    pl.vy *= Math.pow(0.001, dt);
    pl.face = Math.atan2(state.ball.y - pl.y, state.ball.x - pl.x);
  }
  if (pl.hasBall) {
    // Aim with the mouse; Z or click passes, releasing X shoots.
    const aim = c.aimPoint(pl);
    if (c.wasPressed('z') || c.wasPressed('mouseclick')) {
      // Pass to the teammate nearest the aim point, upfield of the carrier.
      const mates = state.players.filter((p) => p.team === pl.team && p !== pl && p.role !== 'GK');
      let best = null, bd = Infinity;
      for (const mate of mates) {
        const d = Math.hypot(mate.x - aim.x, mate.y - aim.y) + Math.hypot(mate.x - pl.x, mate.y - pl.y) * 0.15;
        if (d < bd) { bd = d; best = mate; }
      }
      if (best) {
        const lead = 0.22;
        m.pass(pl, best.x + best.vx * lead, best.y + best.vy * lead, 0.6);
      }
    }
    const wasCharging = c.shotReleased;
    if (wasCharging && c.shotCharge > 0.08) {
      // Shot released: aim at the goal, toward the far post from the aim point.
      const goalX = pl.team.attackDir === 1 ? PITCH.right : PITCH.x;
      const post = aim.y < PITCH.cy ? PITCH.cy - 34 : PITCH.cy + 34;
      m.shoot(pl, goalX, post, c.shotCharge);
      c.shotCharge = 0;
    }
  } else if (c.wasPressed('c')) {
    // Press the ball carrier.
    const carrier = state.ball.owner;
    if (carrier && carrier.team.id !== pl.team.id) m.tackle(pl, carrier);
  }
}

function step(dt) {
  const m = state.match;
  const c = state.controls;
  // Global keys.
  if (c.wasPressed('m')) state.sound.toggleMute();
  if (c.wasPressed('p') && (m.phase === 'play' || m.phase === 'countdown')) state.paused = !state.paused;
  if (c.wasPressed('enter') || c.wasPressed('mouseclick')) {
    state.sound.unlock();
    if (m.phase === 'menu') { state.sound.click(); m.startMatch(); }
    else if (m.phase === 'fulltime') { state.sound.click(); m.startMatch(); }
  }
  if (state.paused) { c.endFrame(); return; }
  if (state.frozen) { c.endFrame(); return; } // staged shot: hold the frame as staged
  if (!state.freezeCharge) c.updateShotCharge(dt);

  // The match clock, goals and restarts.
  m.update(dt);
  // Ball first so players react to where it is now.
  state.ball.step(dt);
  if (m.phase === 'play') {
    m.collectBall();
    m.autoSwitch();
  }
  // Everyone moves: human, then AI.
  humanControl(dt);
  if (m.phase === 'play' || m.phase === 'countdown') updateAI(state, dt);
  for (const pl of state.players) pl.step(dt);
  // Confetti falls while a goal is celebrated.
  if (state.confetti.length) updateConfetti(state.confetti, dt);
  c.endFrame();
}

function render() {
  const m = state.match;
  ctx.clearRect(0, 0, VIEW.w, VIEW.h);
  drawStadium(ctx, state, state.time);
  drawPitch(ctx);
  // Players in y-order so nearer feet overlap farther ones.
  const ordered = [...state.players].sort((a, b) => a.y - b.y);
  for (const pl of ordered) pl.draw(ctx, state.time);
  state.ball.draw(ctx);
  if (state.confetti.length) drawConfetti(ctx, state.confetti);
  if (m.phase !== 'menu') {
    drawScoreboard(ctx, state);
    if (m.phase === 'play' || m.phase === 'countdown' || m.phase === 'goal') drawMeters(ctx, state);
  }
  if (m.phase === 'menu') drawMenu(ctx, state);
  if (m.phase === 'countdown') drawCountdown(ctx, state);
  if (m.phase === 'goal') drawGoalBanner(ctx, state);
  if (m.phase === 'fulltime') drawFullTime(ctx, state);
  if (state.paused) drawPaused(ctx);
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  state.time += dt;
  step(dt);
  render();
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);
