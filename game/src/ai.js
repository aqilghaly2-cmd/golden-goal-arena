// ai.js — formation movement, pressing, and ball-carrier decisions for the CPU
// team (and for the player's off-ball teammates / demo autopilot).
window.SG = window.SG || {};

SG.AI = (function () {
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // Where a player should be when not directly involved: formation home,
  // shifted toward the ball (teams slide as a unit, PES-style).
  function homeTarget(p, M) {
    var atk = M.attackDir(p.team);
    var bx = M.ball.pos.x, bz = M.ball.pos.z;
    if (p.role === 'GK') {
      return { x: -32.6 * atk, z: clamp(bz * 0.42, -3.6, 3.6) };
    }
    var hx = p.home.x * atk + bx * 0.24;
    var hz = p.home.z + bz * 0.16;
    // defenders never cross halfway when their team doesn't have the ball
    if (p.role === 'DEF' && M.owner && M.owner.team !== p.team) hx = Math.min(hx * atk, 2) * atk;
    return { x: hx, z: clamp(hz, -20.5, 20.5) };
  }

  function nearestOppDist(p, M) {
    var best = 1e9;
    for (var i = 0; i < M.players.length; i++) {
      var o = M.players[i];
      if (o.team === p.team || !o.onField || o.sentOff) continue;
      var d = M.dist(p, o);
      if (d < best) best = d;
    }
    return best;
  }

  function bestPassTarget(p, M, through) {
    var atk = M.attackDir(p.team);
    var best = null, bestScore = -1e9;
    for (var i = 0; i < M.players.length; i++) {
      var t = M.players[i];
      if (t === p || t.team !== p.team || !t.onField || t.sentOff || t.role === 'GK') continue;
      var tp = t.mesh.group.position, pp = p.mesh.group.position;
      var d = Math.hypot(tp.x - pp.x, tp.z - pp.z);
      if (d < 3 || d > 30) continue;
      var ahead = (tp.x - pp.x) * atk;                       // forward progress
      var open = nearestOppDist(t, M);                        // space around receiver
      var score = open * 1.6 + ahead * 0.55 - d * 0.12 + Math.random() * 2;
      if (through) score += ahead * 0.8;
      if (score > bestScore) { bestScore = score; best = t; }
    }
    return best;
  }

  // Decisions for the AI ball carrier; returns an action for match.js to run.
  function carrierThink(p, M) {
    var atk = M.attackDir(p.team);
    var pp = p.mesh.group.position;
    var goalX = 34 * atk;
    var dGoal = Math.hypot(goalX - pp.x, pp.z);
    var press = nearestOppDist(p, M);
    if (dGoal < 16.5 && Math.abs(pp.z) < 13) {
      return { act: 'shoot', aimZ: (Math.random() < 0.5 ? -1 : 1) * (1.4 + Math.random() * 1.6) };
    }
    if (press < 2.6 || Math.random() < 0.3) {
      var t = bestPassTarget(p, M, Math.random() < 0.35);
      if (t) return { act: 'pass', target: t, through: Math.random() < 0.3 };
    }
    if (dGoal < 30 && Math.random() < 0.22) {
      var t2 = bestPassTarget(p, M, true);
      if (t2) return { act: 'pass', target: t2, through: true };
    }
    return { act: 'dribble' };
  }

  // Movement target for a non-carrier AI player this frame.
  function offBallTarget(p, M) {
    var owner = M.owner;
    var ballP = M.ball.pos;
    if (!owner) {
      // loose ball: the closest two on each team chase it
      var mates = M.teamPlayers(p.team).filter(function (q) { return q.onField && !q.sentOff; });
      mates.sort(function (a, b) { return M.distToBall(a) - M.distToBall(b); });
      if (mates[0] === p || mates[1] === p) return { x: ballP.x, z: ballP.z, run: true };
      return homeTarget(p, M);
    }
    if (owner.team === p.team) {
      var ht = homeTarget(p, M);
      // forwards make themselves available ahead of the ball
      if (p.role === 'FWD') ht.x += M.attackDir(p.team) * 4;
      return ht;
    }
    // defending: closest presses the carrier, second contains, rest hold shape
    var defs = M.teamPlayers(p.team).filter(function (q) { return q.onField && !q.sentOff && q.role !== 'GK'; });
    defs.sort(function (a, b) { return M.dist(a, owner) - M.dist(b, owner); });
    if (defs[0] === p) return { x: owner.mesh.group.position.x, z: owner.mesh.group.position.z, run: true, press: true };
    if (defs[1] === p) {
      var op = owner.mesh.group.position;
      return { x: op.x - M.attackDir(p.team) * 3.5, z: op.z * 0.8, run: true };
    }
    return homeTarget(p, M);
  }

  return { homeTarget: homeTarget, carrierThink: carrierThink, offBallTarget: offBallTarget, bestPassTarget: bestPassTarget, nearestOppDist: nearestOppDist };
})();
