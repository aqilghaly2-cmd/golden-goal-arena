// hud.js — everything drawn over the pitch: the scoreboard bug with team names,
// score and match clock, the stamina gauge and shot power meter, the GOAL banner,
// the title menu and the full-time screen with result and match stats.

import { VIEW } from './pitch.js';
import { TEAMS } from './teams.js';

function pill(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, r);
  ctx.fill();
}

export function drawScoreboard(ctx, state) {
  const m = state.match;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = 460, h = 40, x = (VIEW.w - w) / 2, y = 10;
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  pill(ctx, x, y, w, h, 12);
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.stroke();
  // Team colour chips.
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.beginPath(); ctx.arc(x + 26, y + h / 2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.beginPath(); ctx.arc(x + w - 26, y + h / 2, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText(TEAMS[0].short, x + 96, y + h / 2 + 1);
  ctx.fillText(TEAMS[1].short, x + w - 96, y + h / 2 + 1);
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillText(`${m.score[0]}  –  ${m.score[1]}`, x + w / 2, y + h / 2 + 1);
  // Clock chip on the right of the board.
  ctx.fillStyle = 'rgba(15,23,42,0.92)';
  pill(ctx, x + w + 10, y, 86, h, 12);
  ctx.strokeStyle = '#f5b301';
  ctx.beginPath(); ctx.roundRect(x + w + 10, y, 86, h, 12); ctx.stroke();
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillText(m.clockText(), x + w + 53, y + h / 2 + 1);
  ctx.restore();
}

export function drawMeters(ctx, state) {
  const c = state.controls;
  const pl = state.controlled;
  ctx.save();
  // Bottom-left: stamina gauge of the controlled player + shot power meter.
  const x = 24, y = VIEW.h - 66;
  ctx.fillStyle = 'rgba(15,23,42,0.85)';
  pill(ctx, x - 8, y - 8, 250, 58, 10);
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.fillText('STAMINA', x, y + 6);
  const sw = 150;
  ctx.fillStyle = '#334155';
  pill(ctx, x + 62, y - 1, sw, 12, 6);
  const stamina = pl ? pl.stamina / 100 : 1;
  ctx.fillStyle = stamina > 0.35 ? '#34d399' : '#f87171';
  pill(ctx, x + 62, y - 1, Math.max(6, sw * stamina), 12, 6);
  if (pl && pl.sprinting) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 10px system-ui, sans-serif';
    ctx.fillText('SPRINT', x + 62 + sw + 8, y + 6);
  }
  // Power meter: fills while X is held, flashes at full power.
  ctx.fillStyle = '#e2e8f0';
  ctx.fillText('SHOT POWER', x, y + 28);
  ctx.fillStyle = '#334155';
  pill(ctx, x + 62, y + 21, sw, 12, 6);
  const charge = c.shotCharge;
  if (charge > 0) {
    const grad = ctx.createLinearGradient(x + 62, 0, x + 62 + sw, 0);
    grad.addColorStop(0, '#fbbf24');
    grad.addColorStop(0.7, '#fb923c');
    grad.addColorStop(1, '#ef4444');
    ctx.fillStyle = grad;
    pill(ctx, x + 62, y + 21, Math.max(6, sw * charge), 12, 6);
    if (charge >= 1) {
      ctx.fillStyle = '#ffffff';
      ctx.font = 'bold 10px system-ui, sans-serif';
      ctx.fillText('MAX!', x + 62 + sw + 8, y + 28);
    }
  }
  // Bottom-right: controls hint.
  ctx.textAlign = 'right';
  ctx.fillStyle = 'rgba(226,232,240,0.9)';
  ctx.font = '12px system-ui, sans-serif';
  ctx.fillText('WASD move · SHIFT sprint · Z pass · hold X shoot · C tackle · M mute', VIEW.w - 24, VIEW.h - 22);
  ctx.restore();
}

export function drawGoalBanner(ctx, state) {
  const m = state.match;
  const t = m.phaseT;
  const pop = t < 0.25 ? t / 0.25 : 1;
  const alpha = t > 2.4 ? Math.max(0, 1 - (t - 2.4) / 0.8) : 1;
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.translate(VIEW.w / 2, 300);
  ctx.scale(pop, pop);
  ctx.rotate(Math.sin(t * 2) * 0.02);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 96px system-ui, sans-serif';
  ctx.lineWidth = 14;
  ctx.strokeStyle = '#1c2f5e';
  ctx.strokeText('GOAL!', 0, 0);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText('GOAL!', 0, 0);
  const scorer = m.lastScorer;
  if (scorer) {
    ctx.font = 'bold 24px system-ui, sans-serif';
    ctx.lineWidth = 6;
    ctx.strokeStyle = '#0f172a';
    const line = `${scorer.name.toUpperCase()}  ·  ${TEAMS[scorer.team].name}  ·  ${m.score[0]}–${m.score[1]}`;
    ctx.strokeText(line, 0, 74);
    ctx.fillStyle = '#f8fafc';
    ctx.fillText(line, 0, 74);
  }
  ctx.restore();
}

export function drawCountdown(ctx, state) {
  const m = state.match;
  const n = 3 - Math.floor(m.phaseT / 0.8);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = '900 72px system-ui, sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#0f172a';
  ctx.strokeText(n > 0 ? String(n) : 'KICK-OFF!', VIEW.w / 2, 320);
  ctx.fillStyle = '#fbbf24';
  ctx.fillText(n > 0 ? String(n) : 'KICK-OFF!', VIEW.w / 2, 320);
  ctx.restore();
}

export function drawMenu(ctx, state) {
  ctx.save();
  // Dim the pitch, then the title card.
  ctx.fillStyle = 'rgba(2,6,23,0.55)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 640, h = 470, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2 - 10;
  ctx.fillStyle = 'rgba(15,23,42,0.95)';
  pill(ctx, x, y, w, h, 20);
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 58px system-ui, sans-serif';
  ctx.fillText('GOLDEN GOAL', VIEW.w / 2, y + 72);
  ctx.fillStyle = '#f8fafc';
  ctx.fillText('ARENA', VIEW.w / 2, y + 132);
  ctx.fillStyle = '#94a3b8';
  ctx.font = '16px system-ui, sans-serif';
  ctx.fillText('Seven-a-side football under the lights — pass, press, shoot, win.', VIEW.w / 2, y + 168);
  // The fixture.
  ctx.font = 'bold 20px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].shirt;
  ctx.fillText(TEAMS[0].name, VIEW.w / 2 - 150, y + 214);
  ctx.fillStyle = TEAMS[1].shirt;
  ctx.fillText(TEAMS[1].name, VIEW.w / 2 + 150, y + 214);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('VS', VIEW.w / 2, y + 214);
  // Controls.
  ctx.textAlign = 'left';
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px system-ui, sans-serif';
  const lines = [
    ['WASD / Arrows', 'Move your player'],
    ['Mouse', 'Aim passes and shots'],
    ['Z  or  Click', 'Ground pass to a teammate'],
    ['Hold X', 'Charge a shot — release to strike'],
    ['SHIFT', 'Sprint (drains stamina)'],
    ['C', 'Shoulder press / tackle'],
  ];
  let ly = y + 258;
  for (const [k, v] of lines) {
    ctx.fillStyle = '#fbbf24';
    ctx.font = 'bold 15px system-ui, sans-serif';
    ctx.fillText(k, x + 90, ly);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '15px system-ui, sans-serif';
    ctx.fillText(v, x + 260, ly);
    ly += 26;
  }
  // Kick-off prompt, pulsing.
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.textAlign = 'center';
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 22px system-ui, sans-serif';
  ctx.fillText('CLICK OR PRESS ENTER TO KICK OFF', VIEW.w / 2, y + h - 30);
  ctx.restore();
}

export function drawFullTime(ctx, state) {
  const m = state.match;
  const s = m.stats;
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.6)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  const w = 620, h = 480, x = (VIEW.w - w) / 2, y = (VIEW.h - h) / 2;
  ctx.fillStyle = 'rgba(15,23,42,0.96)';
  pill(ctx, x, y, w, h, 20);
  ctx.strokeStyle = '#f5b301';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 20); ctx.stroke();
  ctx.textAlign = 'center';
  const winner = m.score[0] > m.score[1] ? 0 : m.score[0] < m.score[1] ? 1 : -1;
  ctx.fillStyle = '#fbbf24';
  ctx.font = '900 44px system-ui, sans-serif';
  ctx.fillText('FULL-TIME', VIEW.w / 2, y + 56);
  ctx.fillStyle = '#f8fafc';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].short}  ${m.score[0]} – ${m.score[1]}  ${TEAMS[1].short}`, VIEW.w / 2, y + 108);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = winner === -1 ? '#e2e8f0' : TEAMS[winner].shirt;
  ctx.fillText(
    winner === -1 ? 'A hard-fought draw under the lights.'
      : `${TEAMS[winner].name} take the three points!`,
    VIEW.w / 2, y + 142,
  );
  // Stats table.
  const rows = [
    ['Shots', s.shots[0], s.shots[1]],
    ['Shots on target', s.onTarget[0], s.onTarget[1]],
    ['Passes', s.passes[0], s.passes[1]],
    ['Tackles won', s.tackles[0], s.tackles[1]],
    ['Possession', `${m.possessionPct(0)}%`, `${m.possessionPct(1)}%`],
  ];
  ctx.font = '16px system-ui, sans-serif';
  let ry = y + 186;
  for (const [label, a, b] of rows) {
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(label, VIEW.w / 2, ry);
    ctx.fillStyle = '#f8fafc';
    ctx.font = 'bold 16px system-ui, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(String(a), VIEW.w / 2 - 90, ry);
    ctx.textAlign = 'left';
    ctx.fillText(String(b), VIEW.w / 2 + 90, ry);
    ctx.textAlign = 'center';
    ctx.font = '16px system-ui, sans-serif';
    ry += 28;
  }
  // Scorers.
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 15px system-ui, sans-serif';
  ctx.fillText('SCORERS', VIEW.w / 2, ry + 8);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px system-ui, sans-serif';
  if (s.scorers.length === 0) {
    ctx.fillText('No goals — defences on top tonight.', VIEW.w / 2, ry + 34);
  } else {
    const shown = s.scorers.slice(0, 5);
    shown.forEach((sc, i) => {
      ctx.fillText(`${sc.name} (${TEAMS[sc.team].short})  ${sc.minute}'`, VIEW.w / 2, ry + 34 + i * 19);
    });
    if (s.scorers.length > 5) {
      ctx.fillText(`+ ${s.scorers.length - 5} more`, VIEW.w / 2, ry + 34 + 5 * 19);
    }
  }
  const pulse = 0.65 + 0.35 * Math.sin(state.time * 4);
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#fbbf24';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('PRESS ENTER FOR A REMATCH', VIEW.w / 2, y + h - 18);
  ctx.restore();
}

export function drawPaused(ctx) {
  ctx.save();
  ctx.fillStyle = 'rgba(2,6,23,0.5)';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f8fafc';
  ctx.font = '900 48px system-ui, sans-serif';
  ctx.fillText('PAUSED', VIEW.w / 2, VIEW.h / 2);
  ctx.font = '18px system-ui, sans-serif';
  ctx.fillText('Press P to resume', VIEW.w / 2, VIEW.h / 2 + 40);
  ctx.restore();
}
