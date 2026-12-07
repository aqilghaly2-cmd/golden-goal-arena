// teams.js — the two squads of Golden Goal Arena: names, kits, numbers and 7v7 formations.
// Home: Golden Arrows (gold shirts, navy trim). Away: Harbour Blues (royal blue, white trim).
// Every player is an original character; no real club, player or kit is copied.

export const TEAMS = [
  {
    id: 0,
    name: 'GOLDEN ARROWS',
    short: 'ARR',
    shirt: '#f5b301',
    trim: '#1c2f5e',
    shorts: '#1c2f5e',
    socks: '#f5b301',
    gkShirt: '#22c55e',
    attackDir: 1, // attacks the right-hand goal
    players: [
      { name: 'Raka', number: 1, role: 'GK' },
      { name: 'Dimas', number: 4, role: 'DF' },
      { name: 'Bagas', number: 5, role: 'DF' },
      { name: 'Fajar', number: 8, role: 'MF' },
      { name: 'Ilham', number: 10, role: 'MF' },
      { name: 'Yoga', number: 7, role: 'MF' },
      { name: 'Zaki', number: 9, role: 'FW' },
    ],
  },
  {
    id: 1,
    name: 'HARBOUR BLUES',
    short: 'HAR',
    shirt: '#2563eb',
    trim: '#f8fafc',
    shorts: '#f8fafc',
    socks: '#2563eb',
    gkShirt: '#f97316',
    attackDir: -1, // attacks the left-hand goal
    players: [
      { name: 'Bimo', number: 1, role: 'GK' },
      { name: 'Ardi', number: 3, role: 'DF' },
      { name: 'Rizky', number: 6, role: 'DF' },
      { name: 'Eko', number: 8, role: 'MF' },
      { name: 'Doni', number: 11, role: 'MF' },
      { name: 'Tono', number: 7, role: 'MF' },
      { name: 'Agus', number: 9, role: 'FW' },
    ],
  },
];

// Formation anchors, as fractions of the pitch from the team's own goal line
// (u: 0 = own goal line, 1 = opponent goal line; v: 0 = top touchline, 1 = bottom).
// The anchor is mirrored for the team attacking the other way.
const FORMATION = [
  { u: 0.055, v: 0.50 }, // GK
  { u: 0.24, v: 0.26 },  // DF
  { u: 0.24, v: 0.74 },  // DF
  { u: 0.44, v: 0.20 },  // MF
  { u: 0.46, v: 0.50 },  // MF
  { u: 0.44, v: 0.80 },  // MF
  { u: 0.62, v: 0.50 },  // FW
];

export function formationAnchor(team, index, pitch) {
  const f = FORMATION[index];
  const u = team.attackDir === 1 ? f.u : 1 - f.u;
  return {
    x: pitch.x + pitch.w * u,
    y: pitch.y + pitch.h * f.v,
  };
}

// Kickoff spots: the forward on the centre spot, the rest behind the halfway line.
export function kickoffSpot(team, index, pitch) {
  const anchor = formationAnchor(team, index, pitch);
  if (team.players[index].role === 'FW') return { x: pitch.cx, y: pitch.cy + 14 };
  const behind = team.attackDir === 1
    ? Math.min(anchor.x, pitch.cx - 40)
    : Math.max(anchor.x, pitch.cx + 40);
  return { x: behind, y: anchor.y };
}
