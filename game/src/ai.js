// ai.js — the brains of both teams: teammates hold a shifting formation and make
// forward runs, defenders press and track back, the ball carrier dribbles, passes or
// shoots, and goalkeepers hold their line and rush shots. Difficulty ramps with the
// match clock so the second half bites harder.

import { PITCH, GOAL } from './pitch.js';
import { formationAnchor } from './teams.js';
import { PLAYER_R } from './players.js';

// Per-team difficulty: the away side starts steady and sharpens as the clock runs.
export function difficulty(matchMinutes) {
  return Math.min(1, 0.55 + matchMinutes / 200);
}

function dist(a, b) { return Math.hypot(a.x - b.x, a.y - b.y); }

function nearestTo(players, p) {
  let best = null, bd = Infinity;
  for (const pl of players) {
    const d = dist(pl, p);
    if (d < bd) { bd = d; best = pl; }
  }
  return { player: best, dist: bd };
}

// Where a player should stand when their team does NOT have the ball: their formation
// anchor, shifted toward the ball and pulled goalside when the danger is near.
function defensiveAnchor(state, pl) {
  const anchor = formationAnchor(pl.team, pl.index, PITCH);
  const ball = state.ball;
  const shift = (ball.x - PITCH.cx) * 0.28;
  let x = anchor.x + shift * pl.team.attackDir;
  let y = anchor.y + (ball.y - PITCH.cy) * 0.3;
  if (pl.role === 'GK') {
    const gx = pl.team.attackDir === 1 ? PITCH.x + 26 : PITCH.right - 26;
    return { x: gx, y: PITCH.cy + (ball.y - PITCH.cy) * 0.28 };
  }
  // Defenders drop goalside when the ball is in their third.
  const ownGoalX = pl.team.attackDir === 1 ? PITCH.x : PITCH.right;
  const danger = Math.abs(ball.x - ownGoalX) < 380;
  if (danger && pl.role === 'DF') {
    x = ownGoalX + pl.team.attackDir * 150;
    y = PITCH.cy + (ball.y - PITCH.cy) * 0.45;
  }
  return { x, y };
}

// Where a player should stand when their team HAS the ball: spread out, offer a lane,
// and push the forward line up.
function attackingAnchor(state, pl) {
  const anchor = formationAnchor(pl.team, pl.index, PITCH);
  const ball = state.ball;
  const push = pl.team.attackDir * 90;
  let x = anchor.x + push + (ball.x - PITCH.cx) * 0.22;
  let y = anchor.y + (ball.y - PITCH.cy) * 0.18;
  if (pl.role === 'FW') {
    // The striker makes a run in behind: sprint toward the far corner of the box.
    const targetX = pl.team.attackDir === 1 ? PITCH.right - 190 : PITCH.x + 190;
    const lane = ball.y < PITCH.cy ? PITCH.cy + 130 : PITCH.cy - 130;
    return { x: targetX, y: lane, sprint: true };
  }
  if (pl.role === 'GK') {
    const gx = pl.team.attackDir === 1 ? PITCH.x + 40 : PITCH.right - 40;
    return { x: gx, y: PITCH.cy + (ball.y - PITCH.cy) * 0.2 };
  }
  return { x, y };
}

// The carrier's decision, taken a few times a second: shoot when close, pass when
// pressed or a mate is free, otherwise dribble at the goal.
function carrierDecision(state, carrier, dt) {
  const team = carrier.team;
  const goalX = team.attackDir === 1 ? PITCH.right : PITCH.x;
  const goalY = PITCH.cy;
  const dGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);
  const diff = difficulty(state.match.minutes);
  const shootRange = 260 + diff * 50;
  const myTeam = state.players.filter((p) => p.team === team && p !== carrier);
  const foes = state.players.filter((p) => p.team !== team);
  const presser = nearestTo(foes, carrier);
  const pressed = presser.dist < 70;

  // Shoot: in range, roughly in front of goal, and the striker fancies it —
  // not every time, so moves are shaped instead of blasted from anywhere.
  if (dGoal < shootRange && Math.abs(carrier.y - goalY) < 150 && Math.random() < 0.55) {
    const aimY = goalY + (carrier.y < goalY ? -34 : 34) * (carrier.y === goalY ? 0 : 1) + (Math.random() - 0.5) * 44;
    return { action: 'shoot', x: goalX, y: aimY, power: Math.min(1, 0.55 + (1 - dGoal / shootRange) * 0.45) };
  }
  // Pass: pressed, or a teammate is clearly free upfield.
  if (pressed || Math.random() < dt * 0.5) {
    let best = null, bestScore = -Infinity;
    for (const mate of myTeam) {
      if (mate.role === 'GK') continue;
      const forward = (mate.x - carrier.x) * team.attackDir;
      const foeNear = nearestTo(foes, mate).dist;
      const score = forward * 1.1 + foeNear * 1.6 - dist(carrier, mate) * 0.25;
      if (score > bestScore) { bestScore = score; best = mate; }
    }
    if (best && (pressed || bestScore > 60)) {
      return { action: 'pass', x: best.x + best.vx * 0.25, y: best.y + best.vy * 0.25, power: 0.6 };
    }
  }
  // Dribble: at the goal, but swing wide of the nearest defender.
  let tx = goalX, ty = goalY + (carrier.y < goalY ? -60 : 60);
  if (presser.player) {
    const px = presser.player.x - carrier.x, py = presser.player.y - carrier.y;
    const pd = Math.max(1, Math.hypot(px, py));
    tx -= (px / pd) * 60;
    ty -= (py / pd) * 60;
  }
  return { action: 'dribble', x: tx, y: ty };
}

export function updateAI(state, dt) {
  const ball = state.ball;
  const carrier = ball.owner;
  const myBall = carrier && carrier.team.id === 0;
  const theirBall = carrier && carrier.team.id === 1;
  const loose = !carrier;
  const diff = difficulty(state.match.minutes);

  for (const pl of state.players) {
    if (pl.controlled && !state.autoplay) continue; // human drives this one (unless AI runs both teams)
    const isHome = pl.team.id === 0;
    const hasIt = carrier === pl;

    if (hasIt) {
      if (isHome && !state.autoplay) continue; // the human drives their own carrier
      if (pl.decideCd > 0) {
        // Between decisions the carrier keeps driving at the goal.
        const goalX = pl.team.attackDir === 1 ? PITCH.right : PITCH.x;
        pl.steer(goalX, PITCH.cy, dt, false);
        continue;
      }
      const d = carrierDecision(state, pl, dt);
      pl.decideCd = 0.45 + Math.random() * 0.45;
      if (d.action === 'shoot') {
        state.match.shoot(pl, d.x, d.y, d.power);
      } else if (d.action === 'pass') {
        state.match.pass(pl, d.x, d.y, d.power);
      } else {
        pl.steer(d.x, d.y, dt, false);
      }
      continue;
    }

    // Goalkeeper: hold the line, rush a close shot.
    if (pl.role === 'GK') {
      const anchor = defensiveAnchor(state, pl);
      const myLine = pl.team.attackDir === 1 ? PITCH.x : PITCH.right;
      // A shot is coming when the ball's trajectory crosses our goal line
      // inside (or near) the mouth — judged by where it will arrive, not
      // where it is now, so wide-angle shots still trigger the rush.
      const towardUs = (pl.team.attackDir === 1 && ball.vx < 0) || (pl.team.attackDir === -1 && ball.vx > 0);
      let crossY = null;
      if (loose && towardUs && Math.abs(ball.vx) > 420) {
        const t = (myLine - ball.x) / ball.vx;
        if (t > 0 && t < 1.2) crossY = ball.y + ball.vy * t;
      }
      const shotComing = crossY !== null && Math.abs(crossY - PITCH.cy) < GOAL.half + 12;
      if (shotComing) {
        // Rush to where the ball will cross the line, not where it is now.
        const cy2 = Math.max(PITCH.cy - GOAL.half + 6,
          Math.min(PITCH.cy + GOAL.half - 6, crossY));
        pl.steer(myLine - pl.team.attackDir * 8, cy2, dt, true);
      } else pl.steer(anchor.x, anchor.y, dt, false);
      continue;
    }

    // Loose ball: nearest one or two chase it, the rest hold their shape.
    if (loose) {
      const mates = state.players.filter((p) => p.team === pl.team && p.role !== 'GK');
      const near = nearestTo(mates, ball);
      const second = mates.filter((p) => p !== near.player).sort((a, b) => dist(a, ball) - dist(b, ball))[0];
      if (pl === near.player || pl === second) {
        const lead = 0.18;
        pl.steer(ball.x + ball.vx * lead, ball.y + ball.vy * lead, dt, dist(pl, ball) > 120);
      } else {
        const anchor = defensiveAnchor(state, pl);
        pl.steer(anchor.x, anchor.y, dt, false);
      }
      continue;
    }

    // Defending: the closest outfielder presses the carrier, the rest hold shape.
    if ((theirBall && isHome) || (myBall && !isHome) || (state.autoplay && carrier)) {
      const mates = state.players.filter((p) => p.team === pl.team && p.role !== 'GK');
      const presser = nearestTo(mates, carrier).player;
      if (pl === presser) {
        // Press hard; lunge a tackle when close and the moment is right.
        const gap = dist(pl, carrier);
        pl.steer(carrier.x, carrier.y, dt, gap > 60);
        if (gap < PLAYER_R + 24 && pl.tackleCd <= 0 && Math.random() < dt * (1.1 + diff * 0.5)) {
          state.match.tackle(pl, carrier);
        }
        continue;
      }
      const anchor = defensiveAnchor(state, pl);
      pl.steer(anchor.x, anchor.y, dt, false);
      continue;
    }

    // Attacking shape: spread out and offer lanes; striker runs in behind.
    const anchor = attackingAnchor(state, pl);
    pl.steer(anchor.x, anchor.y, dt, !!anchor.sprint && dist(pl, anchor) > 140);
  }
}
