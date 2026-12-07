// match.js — the match itself: the clock, the score, kickoffs, goals, restarts and
// the full-time whistle, plus the actions players take with the ball (pass, shoot,
// tackle) and the stats the full-time screen reports.

import { PITCH, GOAL } from './pitch.js';
import { TEAMS, kickoffSpot } from './teams.js';
import { Player, PLAYER_R } from './players.js';
import { Ball } from './ball.js';
import { makeConfetti } from './pitch.js';

export const MATCH_SECONDS = 180; // a full match lasts 3 real minutes = 90 match minutes
const GOAL_CELEBRATION = 3.2;     // seconds the GOAL banner + confetti run
const KICKOFF_COUNTDOWN = 2.4;    // seconds of "KICK-OFF" before play resumes

export class Match {
  constructor(state) {
    this.state = state;
    this.phase = 'menu'; // menu | countdown | play | goal | fulltime
    this.phaseT = 0;
    this.elapsed = 0;    // real seconds of play (drives the match clock)
    this.score = [0, 0];
    this.kickoffTeam = 0;
    this.stats = {
      shots: [0, 0],
      onTarget: [0, 0],
      passes: [0, 0],
      tackles: [0, 0],
      possession: [0, 0], // seconds each team held the ball
      scorers: [],        // {name, team, minute}
    };
    this.lastScorer = null;
    this.lastShooter = null;
    this.goalFlash = 0;
  }

  get minutes() { return (this.elapsed / MATCH_SECONDS) * 90; }

  clockText() {
    const total = Math.round(this.minutes * 60);
    const m = Math.floor(total / 60);
    const s = total % 60;
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  possessionPct(team) {
    const total = this.stats.possession[0] + this.stats.possession[1];
    if (total < 1) return 50;
    return Math.round((this.stats.possession[team] / total) * 100);
  }

  startMatch() {
    this.phase = 'countdown';
    this.phaseT = 0;
    this.elapsed = 0;
    this.score = [0, 0];
    this.stats = {
      shots: [0, 0], onTarget: [0, 0], passes: [0, 0], tackles: [0, 0],
      possession: [0, 0], scorers: [],
    };
    this.kickoffTeam = 0;
    this.setupKickoff();
    this.state.sound.whistle(1);
  }

  setupKickoff() {
    const { players, ball } = this.state;
    for (const pl of players) {
      const spot = kickoffSpot(pl.team, pl.index, PITCH);
      pl.x = spot.x; pl.y = spot.y;
      pl.vx = 0; pl.vy = 0;
      pl.face = pl.team.attackDir === 1 ? 0 : Math.PI;
      pl.stamina = 100;
      pl.hasBall = false;
    }
    ball.reset(PITCH.cx, PITCH.cy);
    const fw = players.find((p) => p.team.id === this.kickoffTeam && p.role === 'FW');
    ball.owner = fw;
    if (fw) fw.hasBall = true;
    this.state.controlled = this.state.players.find(
      (p) => p.team.id === 0 && p.role === 'MF' && p.number === 10,
    ) || players[0];
    this.setControlled(this.state.controlled);
    this.state.crowdExcitement = 0.25;
  }

  setControlled(pl) {
    for (const p of this.state.players) p.controlled = false;
    if (pl) pl.controlled = true;
    this.state.controlled = pl;
  }

  // The human's nearest player takes over when the ball changes hands.
  autoSwitch() {
    const ball = this.state.ball;
    if (this.phase !== 'play' || this.state.autoplay) return;
    if (ball.owner && ball.owner.team.id === 0) {
      this.setControlled(ball.owner);
      return;
    }
    let best = null, bd = Infinity;
    for (const p of this.state.players) {
      if (p.team.id !== 0 || p.role === 'GK') continue;
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    if (best && best !== this.state.controlled) this.setControlled(best);
  }

  pass(from, tx, ty, power) {
    const ball = this.state.ball;
    if (ball.owner !== from) return;
    from.hasBall = false;
    ball.passTo(tx, ty, power);
    ball.lastTouch = from.team.id;
    this.stats.passes[from.team.id]++;
    this.state.sound.kick(power);
  }

  shoot(from, tx, ty, power) {
    const ball = this.state.ball;
    if (ball.owner !== from) return;
    from.hasBall = false;
    ball.shootAt(tx, ty, power);
    ball.lastTouch = from.team.id;
    this.lastShooter = from;
    this.stats.shots[from.team.id]++;
    if (Math.abs(ty - PITCH.cy) < 70) this.stats.onTarget[from.team.id]++;
    this.state.sound.kick(1);
  }

  tackle(by, carrier) {
    const res = by.tackle(carrier);
    if (!res || !res.loose) return;
    carrier.hasBall = false;
    carrier.stumble = 0.55; // the tackled player is down briefly; the ball is truly loose
    this.state.ball.knockLoose(res.angle, res.power);
    this.state.ball.lastTouch = by.team.id;
    this.stats.tackles[by.team.id]++;
    this.state.sound.thud();
  }

  // A loose ball is collected by the first player close enough and low enough.
  collectBall() {
    const ball = this.state.ball;
    if (ball.owner || ball.z > 26) return;
    let best = null, bd = Infinity;
    for (const p of this.state.players) {
      if (p.stumble > 0) continue; // a tackled player cannot pick it straight back up
      const d = Math.hypot(p.x - ball.x, p.y - ball.y);
      if (d < bd) { bd = d; best = p; }
    }
    const speed = Math.hypot(ball.vx, ball.vy);
    if (best && bd < PLAYER_R + 16) {
      if (speed >= 640 && best.role === 'GK') {
        // Parry: the keeper gets a glove to a fierce shot and pushes it away.
        const away = best.team.attackDir; // upfield, away from their own goal
        ball.vx = away * (220 + Math.random() * 220);
        ball.vy = (Math.random() - 0.5) * 520;
        ball.vz = 130;
        ball.z = 2;
        ball.lastTouch = best.team.id;
        this.state.sound.thud();
        return;
      }
      if (speed < 640) {
        ball.owner = best;
        best.hasBall = true;
        ball.vx = 0; ball.vy = 0;
        ball.lastTouch = best.team.id;
        if (best.team.id === 0) this.setControlled(best);
      }
    }
  }

  onGoal(scoringTeam) {
    this.score[scoringTeam]++;
    const scorerName = this.lastShooter && this.lastShooter.team.id === scoringTeam
      ? this.lastShooter.name
      : TEAMS[scoringTeam].players[6].name;
    this.stats.scorers.push({ name: scorerName, team: scoringTeam, minute: Math.max(1, Math.round(this.minutes)) });
    this.lastScorer = { name: scorerName, team: scoringTeam };
    this.phase = 'goal';
    this.phaseT = 0;
    this.goalFlash = 1;
    const goalX = scoringTeam === 0 ? PITCH.right : PITCH.x;
    this.state.confetti = makeConfetti(goalX, PITCH.cy, 170, (this.score[0] * 31 + this.score[1] * 17 + 5) >>> 0);
    this.state.crowdExcitement = 1;
    this.state.crowdWave = 1;
    this.state.sound.goalCheer();
    this.state.sound.whistle(1);
  }

  update(dt) {
    this.phaseT += dt;
    if (this.phase === 'countdown') {
      if (this.phaseT >= KICKOFF_COUNTDOWN) { this.phase = 'play'; this.phaseT = 0; }
      return;
    }
    if (this.phase === 'goal') {
      if (this.phaseT >= GOAL_CELEBRATION) {
        this.kickoffTeam = 1 - this.kickoffTeam;
        this.setupKickoff();
        this.phase = 'countdown';
        this.phaseT = 0;
      }
      return;
    }
    if (this.phase !== 'play') return;

    this.elapsed += dt;
    const ball = this.state.ball;
    if (ball.owner) this.stats.possession[ball.owner.team.id] += dt;

    // Crowd settles back down after a goal; a near miss lifts it a little.
    this.state.crowdExcitement = Math.max(0.12, this.state.crowdExcitement - dt * 0.25);
    if (this.state.crowdWave > 0) this.state.crowdWave = Math.max(0, this.state.crowdWave - dt * 0.4);

    // Goals first: a ball in the mouth corridor is not out of bounds.
    const inMouth = Math.abs(ball.y - PITCH.cy) < GOAL.half - 2 && ball.z < 26;
    const side = ball.goalSide();
    if (side !== 0) {
      // side -1 = ball entered the left goal → the right-attacking team scores.
      this.onGoal(side === -1 ? 0 : 1);
      return;
    }

    // Out of bounds: the nearest player of the team that did not touch it last
    // takes a quick restart from the touchline (throw-ins simplified to restarts).
    if (!inMouth && !ball.owner && (ball.x <= PITCH.x + 2 || ball.x >= PITCH.right - 2 ||
        ball.y <= PITCH.y + 2 || ball.y >= PITCH.bottom - 2)) {
      const other = ball.lastTouch === null ? 0 : 1 - ball.lastTouch;
      const rx = Math.max(PITCH.x + 30, Math.min(PITCH.right - 30, ball.x));
      const ry = Math.max(PITCH.y + 30, Math.min(PITCH.bottom - 30, ball.y));
      ball.reset(rx, ry);
      const taker = this.state.players
        .filter((p) => p.team.id === other && p.role !== 'GK')
        .sort((a, b) => Math.hypot(a.x - rx, a.y - ry) - Math.hypot(b.x - rx, b.y - ry))[0];
      if (taker) {
        taker.x = rx; taker.y = ry;
        ball.owner = taker; taker.hasBall = true;
        if (taker.team.id === 0) this.setControlled(taker);
      }
      this.state.sound.whistle(1);
      return;
    }

    if (this.elapsed >= MATCH_SECONDS) {
      this.phase = 'fulltime';
      this.phaseT = 0;
      this.state.crowdExcitement = 0.5;
      this.state.sound.whistle(3);
    }
  }
}

export function buildPlayers() {
  const players = [];
  for (const team of TEAMS) {
    team.players.forEach((def, i) => players.push(new Player(team, def, i)));
  }
  return players;
}

export function buildBall() { return new Ball(); }
