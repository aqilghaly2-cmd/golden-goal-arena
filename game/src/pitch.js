// pitch.js — the arena itself: pitch markings, stadium, stands, crowd, goals, confetti.
// Golden Goal Arena is drawn entirely with canvas primitives: striped grass, full
// markings, two netted goals, ad boards and a living crowd that reacts to the match.

export const VIEW = { w: 1280, h: 800 };

export const PITCH = {
  x: 100, y: 120, w: 1080, h: 560,
  get cx() { return this.x + this.w / 2; },
  get cy() { return this.y + this.h / 2; },
  get right() { return this.x + this.w; },
  get bottom() { return this.y + this.h; },
};

// Goal mouth: 120 px tall, 28 px deep, centred on the pitch's vertical middle.
export const GOAL = { half: 60, depth: 28 };

export const BOX = { penaltyDepth: 140, penaltyHalf: 150, sixDepth: 60, sixHalf: 90 };
export const SPOT = { dist: 100, arcR: 90 };
export const CENTRE_R = 85;

export const BOARDS = [
  'GOLDEN GOAL ARENA', 'TOP CORNER COLA', 'MAKE.FUN', 'SEPAK BOLA',
  'GOLDEN GOAL ARENA', 'VOLT ENERGY', 'MAKE.FUN', 'ARROW SPORTS',
];

// Crowd dots are generated once per arena from a seed so screenshots are stable.
export function makeCrowd(seed) {
  let s = seed >>> 0 || 1;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const dots = [];
  const palette = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa'];
  const push = (x, y) => dots.push({
    x, y, c: palette[Math.floor(rnd() * palette.length)],
    phase: rnd() * Math.PI * 2, speed: 0.7 + rnd() * 1.1, size: 2.2 + rnd() * 2.2,
  });
  for (let i = 0; i < 520; i++) push(8 + rnd() * 1264, 8 + rnd() * 88);          // top stand
  for (let i = 0; i < 520; i++) push(8 + rnd() * 1264, 704 + rnd() * 88);        // bottom stand
  for (let i = 0; i < 90; i++) push(8 + rnd() * 56, 150 + rnd() * 500);          // left strip
  for (let i = 0; i < 90; i++) push(1216 + rnd() * 56, 150 + rnd() * 500);       // right strip
  return dots;
}

export function drawStadium(ctx, state, t) {
  // Concrete bowl behind everything.
  ctx.fillStyle = '#1e293b';
  ctx.fillRect(0, 0, VIEW.w, VIEW.h);
  // Stand tiers: darker bands with a light walkway line.
  ctx.fillStyle = '#273449';
  ctx.fillRect(0, 0, VIEW.w, 100);
  ctx.fillRect(0, 700, VIEW.w, 100);
  ctx.fillStyle = '#334155';
  ctx.fillRect(0, 96, VIEW.w, 4);
  ctx.fillRect(0, 700, VIEW.w, 4);
  // Floodlight glow in the corners.
  const glow = (x, y) => {
    const g = ctx.createRadialGradient(x, y, 4, x, y, 130);
    g.addColorStop(0, 'rgba(255,244,190,0.55)');
    g.addColorStop(1, 'rgba(255,244,190,0)');
    ctx.fillStyle = g;
    ctx.fillRect(x - 130, y - 130, 260, 260);
  };
  glow(60, 40); glow(1220, 40); glow(60, 760); glow(1220, 760);
  drawCrowd(ctx, state, t);
  drawBoards(ctx);
}

function drawCrowd(ctx, state, t) {
  const excitement = state.crowdExcitement || 0; // 0 calm .. 1 erupting
  const wave = state.crowdWave || 0;
  for (const d of state.crowd) {
    const bounce = excitement * (6 + 4 * Math.sin(t * 9 + d.phase));
    const sway = Math.sin(t * d.speed + d.phase) * (0.6 + excitement * 1.6);
    const waveLift = wave > 0 ? Math.max(0, 5 * Math.sin((d.x / VIEW.w) * Math.PI * 4 - wave * 6)) : 0;
    ctx.fillStyle = d.c;
    ctx.beginPath();
    ctx.arc(d.x + sway, d.y - bounce - waveLift, d.size, 0, Math.PI * 2);
    ctx.fill();
  }
  // A few raised arms / flags when the crowd erupts.
  if (excitement > 0.45) {
    ctx.strokeStyle = 'rgba(226,232,240,0.85)';
    ctx.lineWidth = 1.5;
    for (let i = 0; i < 40; i++) {
      const d = state.crowd[(i * 37) % state.crowd.length];
      const lift = 6 + 5 * Math.sin(t * 11 + d.phase);
      ctx.beginPath();
      ctx.moveTo(d.x, d.y - 4);
      ctx.lineTo(d.x + 3, d.y - 4 - lift);
      ctx.stroke();
    }
  }
}

function drawBoards(ctx) {
  ctx.save();
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(PITCH.x - 4, PITCH.y - 18, PITCH.w + 8, 16);
  ctx.fillRect(PITCH.x - 4, PITCH.bottom + 2, PITCH.w + 8, 16);
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const cols = ['#fbbf24', '#e2e8f0', '#60a5fa', '#f87171'];
  for (let i = 0; i < 4; i++) {
    const cx = PITCH.x + (PITCH.w / 4) * (i + 0.5);
    ctx.fillStyle = cols[i];
    ctx.fillText(BOARDS[i], cx, PITCH.y - 10);
    ctx.fillStyle = cols[(i + 2) % 4];
    ctx.fillText(BOARDS[i + 4], cx, PITCH.bottom + 10);
  }
  ctx.restore();
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Striped grass.
  const stripes = 12;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#2fa14f' : '#2a8f47';
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  // Soft centre light.
  const sheen = ctx.createRadialGradient(PITCH.cx, PITCH.cy, 60, PITCH.cx, PITCH.cy, 620);
  sheen.addColorStop(0, 'rgba(255,255,255,0.07)');
  sheen.addColorStop(1, 'rgba(0,0,0,0.10)');
  ctx.fillStyle = sheen;
  ctx.fillRect(x, y, w, h);

  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(PITCH.cx, y);
  ctx.lineTo(PITCH.cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, CENTRE_R, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.cx, PITCH.cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Boxes, spots and arcs for both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;          // goal line x
    const dir = side === 0 ? 1 : -1;            // inward direction
    ctx.strokeRect(
      side === 0 ? x : x + w - BOX.penaltyDepth, PITCH.cy - BOX.penaltyHalf,
      BOX.penaltyDepth, BOX.penaltyHalf * 2,
    );
    ctx.strokeRect(
      side === 0 ? x : x + w - BOX.sixDepth, PITCH.cy - BOX.sixHalf,
      BOX.sixDepth, BOX.sixHalf * 2,
    );
    const sx = gx + dir * SPOT.dist;
    ctx.beginPath();
    ctx.arc(sx, PITCH.cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc, clipped to outside the box.
    ctx.beginPath();
    const a0 = side === 0 ? -Math.PI / 3.1 : Math.PI - Math.PI / 3.1;
    const a1 = side === 0 ? Math.PI / 3.1 : Math.PI + Math.PI / 3.1;
    ctx.arc(sx, PITCH.cy, SPOT.arcR, a0, a1);
    ctx.stroke();
  }
  // Corner arcs + flags.
  ctx.lineWidth = 2.5;
  for (const [cx, cy, s] of [
    [x, y, 0], [x + w, y, Math.PI / 2], [x + w, y + h, Math.PI], [x, y + h, -Math.PI / 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 12, s, s + Math.PI / 2);
    ctx.stroke();
  }
  drawCornerFlags(ctx);
  drawGoals(ctx);
}

function drawCornerFlags(ctx) {
  const { x, y, w, h } = PITCH;
  ctx.strokeStyle = '#fbbf24';
  ctx.lineWidth = 2;
  ctx.fillStyle = '#fbbf24';
  for (const [fx, fy] of [[x, y], [x + w, y], [x + w, y + h], [x, y + h]]) {
    ctx.beginPath();
    ctx.moveTo(fx, fy);
    ctx.lineTo(fx, fy - 16);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(fx, fy - 16);
    ctx.lineTo(fx + 10, fy - 12);
    ctx.lineTo(fx, fy - 8);
    ctx.closePath();
    ctx.fill();
  }
}

function drawGoals(ctx) {
  const { x, y, w } = PITCH;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1; // net extends outward
    const gx0 = gx + dir * 0;
    const gx1 = gx + dir * GOAL.depth;
    // Net: translucent white mesh.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx0, gx1), PITCH.cy - GOAL.half, GOAL.depth, GOAL.half * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.75)';
    ctx.lineWidth = 1;
    for (let i = 0; i <= 4; i++) {
      const ny = PITCH.cy - GOAL.half + (GOAL.half * 2 * i) / 4;
      ctx.beginPath(); ctx.moveTo(gx0, ny); ctx.lineTo(gx1, ny); ctx.stroke();
    }
    for (let i = 0; i <= 2; i++) {
      const nx = gx0 + dir * (GOAL.depth * i) / 2;
      ctx.beginPath(); ctx.moveTo(nx, PITCH.cy - GOAL.half); ctx.lineTo(nx, PITCH.cy + GOAL.half); ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#f8fafc';
    ctx.lineWidth = 5;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.cy - GOAL.half);
    ctx.lineTo(gx, PITCH.cy + GOAL.half);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.cy - GOAL.half);
    ctx.lineTo(gx1, PITCH.cy - GOAL.half);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(gx, PITCH.cy + GOAL.half);
    ctx.lineTo(gx1, PITCH.cy + GOAL.half);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

// Confetti pieces spawned on a goal; each falls, flutters and fades.
export function makeConfetti(x, y, count, seed) {
  let s = seed >>> 0 || 7;
  const rnd = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const colours = ['#fbbf24', '#f472b6', '#60a5fa', '#34d399', '#f8fafc', '#fb923c'];
  const pieces = [];
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: x + (rnd() - 0.5) * 260, y: y - rnd() * 60,
      vx: (rnd() - 0.5) * 160, vy: 40 + rnd() * 120,
      w: 5 + rnd() * 5, h: 3 + rnd() * 4, rot: rnd() * Math.PI * 2,
      vr: (rnd() - 0.5) * 9, c: colours[Math.floor(rnd() * colours.length)],
      life: 2.4 + rnd() * 1.2,
    });
  }
  return pieces;
}

export function updateConfetti(pieces, dt) {
  for (const p of pieces) {
    if (p.life <= 0) continue;
    p.life -= dt;
    p.vy = Math.min(p.vy + 30 * dt, 150);
    p.x += p.vx * dt + Math.sin(p.life * 9 + p.rot) * 22 * dt;
    p.y += p.vy * dt;
    p.rot += p.vr * dt;
  }
}

export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    if (p.life <= 0) continue;
    ctx.save();
    ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.c;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}
