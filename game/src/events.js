// events.js — the laws of the game: offside checks, out-of-bounds decisions,
// and the referee's card decisions.
window.SG = window.SG || {};

SG.Events = (function () {
  // Offside: receiver in the attacking half, ahead of the ball, with fewer
  // than two opponents between him and the goal he attacks.
  function checkOffside(M, passer, receiver) {
    var atk = M.attackDir(passer.team);
    var rp = receiver.mesh.group.position;
    if (rp.x * atk <= 0.2) return false;                    // own half
    if (rp.x * atk <= M.ball.pos.x * atk + 0.05) return false; // behind the ball
    var depths = [];
    M.teamPlayers(passer.team === 'YOU' ? 'CPU' : 'YOU').forEach(function (o) {
      if (o.onField && !o.sentOff) depths.push(o.mesh.group.position.x * atk);
    });
    depths.sort(function (a, b) { return b - a; });          // deepest first
    var secondLast = depths.length >= 2 ? depths[1] : depths[0];
    return rp.x * atk > secondLast + 0.05;
  }

  // What happens when the ball leaves the field (goal case handled by match).
  function outOfBounds(M) {
    var b = M.ball.pos, last = M.lastTouch;
    if (Math.abs(b.z) > 22) {
      return { type: 'throw', team: last === 'YOU' ? 'CPU' : 'YOU', x: Math.max(-33, Math.min(33, b.x)), z: b.z > 0 ? 21.6 : -21.6 };
    }
    if (Math.abs(b.x) > 34) {
      var side = b.x > 0 ? 1 : -1;
      // the team attacking this goal:
      var atkTeam = M.attackDir('YOU') === side ? 'YOU' : 'CPU';
      var defTeam = atkTeam === 'YOU' ? 'CPU' : 'YOU';
      if (last === atkTeam) return { type: 'goalkick', team: defTeam, x: side * 28, z: 0 };
      return { type: 'corner', team: atkTeam, x: side * 33.4, z: (b.z >= 0 ? 1 : -1) * 21.4 };
    }
    return null;
  }

  // Card decision for a foul. severity: 1 clumsy, 2 hard, 3 dangerous.
  // Returns 'yellow' | 'red' | null. A second yellow becomes a red.
  function cardFor(offender, severity) {
    var r = Math.random();
    var card = null;
    if (severity >= 3) card = r < 0.45 ? 'red' : 'yellow';
    else if (severity === 2) card = r < 0.65 ? 'yellow' : null;
    else card = r < 0.22 ? 'yellow' : null;
    if (card === 'yellow' && offender.yellow >= 1) return 'red';
    return card;
  }

  return { checkOffside: checkOffside, outOfBounds: outOfBounds, cardFor: cardFor };
})();
