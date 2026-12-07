// shots.js — deterministic staging for screenshots and playtests. A `?shot=` query
// puts the game into a fixed, seeded state so every capture shows the same moment:
//   play — mid-match attack, ball flying at goal, 2–1, 63:24, power meter charged
//   goal — GOAL banner, scorer celebrating, confetti, crowd erupting
//   menu — title screen over the lined-up teams
//   end  — full-time screen with the result and match stats
// `?seed=` picks the crowd/confetti seed; `?autoplay=1` lets the AI run both teams.

import { PITCH } from './pitch.js';
import { formationAnchor } from './teams.js';
import { makeConfetti } from './pitch.js';

function mulberry(seed) {
  let s = seed >>> 0 || 1;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function parseParams(search) {
  const q = new URLSearchParams(search || '');
  return {
    shot: q.get('shot') || '',
    seed: Number.parseInt(q.get('seed') || '1', 10) || 1,
    autoplay: q.get('autoplay') === '1',
  };
}

function lineUp(state, jitter, rnd) {
  for (const pl of state.players) {
    const a = formationAnchor(pl.team, pl.index, PITCH);
    pl.x = a.x + (rnd() - 0.5) * jitter;
    pl.y = a.y + (rnd() - 0.5) * jitter;
    pl.vx = 0; pl.vy = 0;
    pl.face = pl.team.attackDir === 1 ? 0 : Math.PI;
    pl.hasBall = false;
    pl.stamina = 100;
  }
  state.ball.reset(PITCH.cx, PITCH.cy);
}

function findPlayer(state, teamId, role, number) {
  return state.players.find((p) => p.team.id === teamId &&
    p.role === role && (number === undefined || p.number === number));
}

export function applyShot(state, params) {
  const rnd = mulberry(params.seed * 7919 + 13);
  const m = state.match;
  // Staged shots are frozen: the frame is captured exactly as staged, with the
  // crowd still animating around it (state.time keeps advancing in the loop).
  state.frozen = true;

  if (params.shot === 'menu') {
    lineUp(state, 12, rnd);
    m.phase = 'menu';
    m.phaseT = 0;
    m.score = [0, 0];
    m.elapsed = 0;
    state.crowdExcitement = 0.3;
    state.crowdWave = 0.6;
    return;
  }

  if (params.shot === 'play') {
    // Cover: 63:24, Golden Arrows 2–1 up, Zaki driving at goal, ball rising toward
    // the far post, power meter charged, crowd on its feet.
    lineUp(state, 60, rnd);
    m.phase = 'play';
    m.phaseT = 0;
    m.score = [2, 1];
    m.elapsed = (63.4 / 90) * 180;
    m.stats.shots = [9, 6];
    m.stats.onTarget = [5, 3];
    m.stats.passes = [96, 88];
    m.stats.tackles = [8, 10];
    m.stats.possession = [68, 59];
    m.stats.scorers = [
      { name: 'Zaki', team: 0, minute: 18 },
      { name: 'Ilham', team: 0, minute: 47 },
      { name: 'Agus', team: 1, minute: 55 },
    ];
    const zaki = findPlayer(state, 0, 'FW', 9);
    const ilham = findPlayer(state, 0, 'MF', 10);
    const fajar = findPlayer(state, 0, 'MF', 8);
    const ardi = findPlayer(state, 1, 'DF', 3);
    const rizky = findPlayer(state, 1, 'DF', 6);
    const bimo = findPlayer(state, 1, 'GK', 1);
    const agus = findPlayer(state, 1, 'FW', 9);
    zaki.x = 880; zaki.y = 372; zaki.face = 0; zaki.sprinting = true;
    ilham.x = 760; ilham.y = 470; ilham.face = 0.3;
    fajar.x = 700; fajar.y = 300; fajar.face = 0.2;
    ardi.x = 1010; ardi.y = 330; ardi.face = Math.PI;
    rizky.x = 1020; rizky.y = 452; rizky.face = Math.PI;
    bimo.x = PITCH.right - 34; bimo.y = 372; bimo.face = Math.PI;
    agus.x = 560; agus.y = 520; agus.face = Math.PI;
    const ball = state.ball;
    ball.reset(950, 352);
    ball.vx = 640; ball.vy = 26;
    ball.z = 16; ball.vz = 170;
    ball.lastTouch = 0;
    // Pre-fill the motion trail behind the ball so it reads at speed.
    for (let i = 14; i >= 1; i--) {
      ball.trail.push({ x: 950 - i * 16, y: 352 - i * 0.7, z: Math.max(0, 16 - i * 1.1) });
    }
    state.controls.shotCharge = 0.72;
    state.freezeCharge = true;
    m.setControlled(zaki);
    state.crowdExcitement = 0.55;
    state.crowdWave = 0.4;
    return;
  }

  if (params.shot === 'goal') {
    // Zaki has just buried it: 3–1, 71st minute, banner up, confetti falling.
    lineUp(state, 80, rnd);
    m.phase = 'goal';
    m.phaseT = 0.9;
    m.score = [3, 1];
    m.elapsed = (71 / 90) * 180;
    m.lastScorer = { name: 'Zaki', team: 0 };
    m.stats.scorers = [
      { name: 'Zaki', team: 0, minute: 18 },
      { name: 'Ilham', team: 0, minute: 47 },
      { name: 'Agus', team: 1, minute: 55 },
      { name: 'Zaki', team: 0, minute: 71 },
    ];
    m.stats.shots = [11, 6];
    m.stats.onTarget = [6, 3];
    m.stats.passes = [104, 90];
    m.stats.possession = [76, 64];
    const zaki = findPlayer(state, 0, 'FW', 9);
    const ilham = findPlayer(state, 0, 'MF', 10);
    const bimo = findPlayer(state, 1, 'GK', 1);
    zaki.x = PITCH.right - 150; zaki.y = PITCH.cy + 40; zaki.face = -Math.PI / 2;
    ilham.x = PITCH.right - 240; ilham.y = PITCH.cy - 60; ilham.face = 0;
    bimo.x = PITCH.right - 20; bimo.y = PITCH.cy + 70; bimo.face = Math.PI;
    state.ball.reset(PITCH.right - 12, PITCH.cy + 6);
    state.confetti = makeConfetti(PITCH.right - 60, PITCH.cy, 170, 1234);
    for (const p of state.confetti) p.life = Math.max(p.life - 0.9, 0.6);
    state.crowdExcitement = 1;
    state.crowdWave = 1;
    return;
  }

  if (params.shot === 'end') {
    // Full-time: Arrows win 3–2, stats filled, crowd still buzzing.
    lineUp(state, 90, rnd);
    m.phase = 'fulltime';
    m.phaseT = 0;
    m.elapsed = 180;
    m.score = [3, 2];
    m.stats.shots = [14, 9];
    m.stats.onTarget = [7, 5];
    m.stats.passes = [132, 118];
    m.stats.tackles = [11, 14];
    m.stats.possession = [97, 83];
    m.stats.scorers = [
      { name: 'Zaki', team: 0, minute: 18 },
      { name: 'Ilham', team: 0, minute: 47 },
      { name: 'Agus', team: 1, minute: 55 },
      { name: 'Zaki', team: 0, minute: 71 },
      { name: 'Doni', team: 1, minute: 83 },
    ];
    state.ball.reset(PITCH.cx, PITCH.cy);
    state.crowdExcitement = 0.5;
    state.crowdWave = 0.5;
    return;
  }
}
