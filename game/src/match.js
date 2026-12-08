// match.js — the match engine: teams, possession, passing/shooting/tackling,
// fouls & cards, offsides, restarts, substitutions, clock, halves, stats,
// and deterministic demo setups used for screenshot verification.
window.SG = window.SG || {};

SG.Match = (function () {
  var HALF_SECONDS = 100; // real seconds per 45 match-minutes

  var FORMATION = [
    { role: 'GK', x: -32.5, z: 0 }, { role: 'DEF', x: -19, z: -8.5 }, { role: 'DEF', x: -19, z: 8.5 },
    { role: 'MID', x: -7.5, z: -7 }, { role: 'MID', x: -7.5, z: 7 },
    { role: 'FWD', x: -2, z: -4.5 }, { role: 'FWD', x: -2, z: 4.5 }
  ];
  var SPEED = { GK: 6.4, DEF: 7.5, MID: 8.0, FWD: 8.5 };
  var NAMES = {
    YOU: ['Rizky Ramdani', 'Bagas Prasetyo', 'Dimas Angga', 'Fajar Nugroho', 'Raka Aditya', 'Ilham Syahputra', 'Yoga Pratama'],
    CPU: ['Marco Vieri', 'Luca Bianchi', 'Alessandro Russo', 'Matteo Ricci', 'Davide Conti', 'Simone Greco', 'Andrea Leone']
  };
  var BENCH = {
    YOU: [{ name: 'Edo Saputra', role: 'MID' }, { name: 'Galih Ramadhan', role: 'FWD' }, { name: 'Tegar Wicaksono', role: 'DEF' }],
    CPU: [{ name: 'Paolo Ferri', role: 'MID' }, { name: 'Enzo Marino', role: 'FWD' }, { name: 'Marco Serra', role: 'DEF' }]
  };

  var M = {
    state: 'menu', minute: 0, half: 1, score: { YOU: 0, CPU: 0 },
    players: [], ball: null, owner: null, lastTouch: 'YOU',
    controlled: null, pendingReceiver: null, passFrom: null, noCapture: null,
    gkHold: null, shotInfo: null, keys: {}, charging: false, charge: 0,
    stats: null, subsUsed: { YOU: 0, CPU: 0 }, aiSubAt: { CPU: [57, 72] },
    eventT: 0, eventInfo: null, prevState: 'play', frozen: false, autopilot: false,
    firstKickoff: 'YOU', ref: null, linesman: null, ring: null, scene: null
  };

  function freshStats() {
    function s() { return { shots: 0, onTarget: 0, fouls: 0, corners: 0, offsides: 0, poss: 0, yellows: 0, reds: 0 }; }
    return { YOU: s(), CPU: s() };
  }
  M.stats = freshStats();

  function other(team) { return team === 'YOU' ? 'CPU' : 'YOU'; }
  function attackDir(team) { return M.half === 1 ? (team === 'YOU' ? 1 : -1) : (team === 'YOU' ? -1 : 1); }
  function teamPlayers(team) { return M.players.filter(function (p) { return p.team === team; }); }
  function pos(p) { return p.mesh.group.position; }
  function dist(a, b) { var pa = pos(a), pb = pos(b); return Math.hypot(pa.x - pb.x, pa.z - pb.z); }
  function distToBall(p) { var pp = pos(p); return Math.hypot(pp.x - M.ball.pos.x, pp.z - M.ball.pos.z); }
  function clockStr() {
    var m = Math.min(90, M.minute), mm = Math.floor(m), ss = Math.floor((m - mm) * 60);
    return (mm < 10 ? '0' : '') + mm + ':' + (ss < 10 ? '0' : '') + ss;
  }
  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  // ---------- setup ----------
  function makePlayer(team, name, role, home, seed, onField) {
    var mesh = SG.Players.create(SG.Players.kitFor(team, role === 'GK', seed));
    var p = {
      team: team, name: name, role: role, mesh: mesh, seed: seed,
      home: { x: home.x, z: home.z }, speed: SPEED[role],
      stamina: 100, yellow: 0, sentOff: false, onField: onField,
      goals: 0, tackleCd: 0, thinkT: Math.random() * 0.4, kickCd: 0, _sn: 0, leaving: false
    };
    mesh.group.visible = onField;
    M.scene.add(mesh.group);
    M.players.push(p);
    return p;
  }

  function init(scene) {
    M.scene = scene;
    M.ball = SG.Ball.create(scene);
    ['YOU', 'CPU'].forEach(function (team, ti) {
      FORMATION.forEach(function (f, i) {
        makePlayer(team, NAMES[team][i], f.role, f, ti * 7 + i, true);
      });
      BENCH[team].forEach(function (b, i) {
        makePlayer(team, b.name, b.role, { x: -10, z: 0 }, ti * 7 + 7 + i, false);
      });
    });
    M.ref = SG.Players.createReferee();
    M.ref.group.position.set(8, 0, -13);
    scene.add(M.ref.group);
    M.linesman = SG.Players.createLinesman();
    M.linesman.group.position.set(0, 0, -23.4);
    M.linesman.group.rotation.y = Math.PI / 2;
    scene.add(M.linesman.group);
    var ring = new THREE.Mesh(
      new THREE.RingGeometry(0.55, 0.72, 24),
      new THREE.MeshBasicMaterial({ color: 0xffd21f, transparent: true, opacity: 0.9, side: THREE.DoubleSide })
    );
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.03;
    M.ring = ring; scene.add(ring);
    layoutKickoff('YOU');
    bindKeys();
    SG.HUD.setTeams(SG.Teams.clubFor('YOU'), SG.Teams.clubFor('CPU'));
  }

  // Re-skin every player in the currently picked clubs and refresh the
  // scorebug chips — used when the user changes clubs in the menu.
  function applyKits() {
    M.players.forEach(function (p) {
      p.mesh.setKit(SG.Players.kitFor(p.team, p.role === 'GK', p.seed));
    });
    SG.HUD.setTeams(SG.Teams.clubFor('YOU'), SG.Teams.clubFor('CPU'));
  }

  function layoutKickoff(team) {
    M.players.forEach(function (p) {
      if (!p.onField) return;
      var atk = attackDir(p.team);
      pos(p).set(p.home.x * atk, 0, p.home.z);
      p.mesh.group.rotation.y = atk > 0 ? Math.PI / 2 : -Math.PI / 2;
      p.mesh.group.position.y = 0;
    });
    var taker = null;
    teamPlayers(team).forEach(function (p) {
      if (p.role === 'FWD' && (!taker || Math.abs(p.home.z) < Math.abs(taker.home.z))) taker = p;
    });
    if (taker) { pos(taker).set(-0.8 * attackDir(team), 0, 0.8); }
    M.ball.place(0, 0);
    M.owner = taker; M.lastTouch = team;
    M.pendingReceiver = null; M.passFrom = null; M.gkHold = null; M.shotInfo = null;
    if (team === 'YOU' && taker) M.controlled = taker;
  }

  function startMatch() {
    M.score = { YOU: 0, CPU: 0 };
    M.stats = freshStats();
    M.minute = 0; M.half = 1;
    M.subsUsed = { YOU: 0, CPU: 0 };
    M.aiSubAt = { CPU: [57, 72] };
    // restore original starters/bench and reset every player's match state
    M.players.forEach(function (p, i) {
      var starter = (i % 10) < 7;
      p.stamina = 100; p.yellow = 0; p.sentOff = false; p.goals = 0;
      p.leaving = false; p.subbedOut = false;
      p.onField = starter; p.mesh.group.visible = starter;
    });
    M.firstKickoff = 'YOU';
    applyKits();
    layoutKickoff('YOU');
    M.state = 'play';
    SG.HUD.hideOverlay('menu');
    SG.HUD.hideOverlay('fulltime');
    SG.HUD.updateScorebug(M.score, clockStr(), M.half);
    SG.Commentary.say('kickoff');
    SG.Audio.whistle(1);
  }

  // ---------- movement ----------
  function movePlayer(p, tx, tz, dt, speedMul) {
    var pp = pos(p);
    var dx = tx - pp.x, dz = tz - pp.z;
    var d = Math.hypot(dx, dz);
    var stamF = p.stamina < 25 ? 0.78 : 1;
    var maxSp = p.speed * (speedMul || 1) * stamF;
    if (d < 0.08) { p._sn = 0; return 0; }
    var step = Math.min(d, maxSp * dt);
    pp.x += (dx / d) * step; pp.z += (dz / d) * step;
    var targetRot = Math.atan2(dx, dz);
    var cur = p.mesh.group.rotation.y;
    var diff = targetRot - cur;
    while (diff > Math.PI) diff -= Math.PI * 2;
    while (diff < -Math.PI) diff += Math.PI * 2;
    p.mesh.group.rotation.y = cur + diff * Math.min(1, dt * 12);
    p._sn = clamp((step / dt) / 9, 0, 1.15);
    return step / dt;
  }

  function faceBall(p) {
    var pp = pos(p);
    p.mesh.group.rotation.y = Math.atan2(M.ball.pos.x - pp.x, M.ball.pos.z - pp.z);
  }

  // ---------- actions ----------
  function passBall(p, target, through) {
    if (!target) return;
    var offside = SG.Events.checkOffside(M, p, target);
    var bp = M.ball.pos, tp = pos(target);
    var lead = through ? 4.5 : 1.2;
    var tx = tp.x + Math.sin(target.mesh.group.rotation.y) * lead;
    var tz = tp.z + Math.cos(target.mesh.group.rotation.y) * lead;
    var dx = tx - bp.x, dz = tz - bp.z;
    var d = Math.hypot(dx, dz) || 1;
    var power = clamp(d * 1.25 + 5, 9, 23);
    M.ball.kick(new THREE.Vector3(dx / d, 0, dz / d), power, through ? 0.1 : 0.03);
    p.mesh.kick();
    M.owner = null;
    M.pendingReceiver = target;
    M.passFrom = { player: p, receiver: target, offside: offside };
    M.noCapture = { player: p, t: 0.35 };
    M.lastTouch = p.team;
    if (through && Math.random() < 0.6) SG.Commentary.say('pass');
  }

  function shoot(p, aimZ, power01) {
    var atk = attackDir(p.team);
    var bp = M.ball.pos;
    var goalX = 34 * atk;
    var dx = goalX - bp.x, dz = aimZ - bp.z;
    var d = Math.hypot(dx, dz) || 1;
    var power = 17 + 11 * (power01 || 0.7);
    M.ball.kick(new THREE.Vector3(dx / d, 0, dz / d), power, 0.06 + 0.22 * (power01 || 0.7));
    p.mesh.kick();
    M.owner = null; M.pendingReceiver = null; M.passFrom = null;
    M.noCapture = { player: p, t: 0.4 };
    M.lastTouch = p.team;
    M.stats[p.team].shots++;
    var t = (goalX - bp.x) / M.ball.vel.x;
    var zAt = bp.z + M.ball.vel.z * t;
    var onT = Math.abs(zAt) < 3.66;
    if (onT) M.stats[p.team].onTarget++;
    M.shotInfo = { team: p.team, onTarget: onT, counted: false };
    if (Math.random() < 0.55) SG.Commentary.say('chance', { name: p.name });
  }

  function attemptTackle(att, car) {
    if (att.tackleCd > 0 || !car) return;
    att.tackleCd = 1.15;
    att.mesh.kick();
    var ap = pos(att), cp = pos(car);
    var toAtt = Math.atan2(ap.x - cp.x, ap.z - cp.z);
    var carFace = car.mesh.group.rotation.y;
    var diff = ((toAtt - carFace + Math.PI * 3) % (Math.PI * 2)) - Math.PI;
    var behind = Math.abs(diff) > 2.0; // attacker arrived from behind the carrier
    var winP = 0.52, foulP = behind ? 0.4 : 0.2;
    var r = Math.random();
    if (r < winP) {
      M.owner = att; M.lastTouch = att.team;
      car.mesh.stumble();
      if (att.team === 'YOU') M.controlled = att;
      if (Math.random() < 0.4) SG.Commentary.say('tackle');
    } else if (r < winP + foulP) {
      foul(att, car, behind);
    } else {
      att.mesh.stumble();
    }
  }

  function foul(offender, victim, behind) {
    M.stats[offender.team].fouls++;
    var severity = behind ? (Math.random() < 0.4 ? 3 : 2) : (Math.random() < 0.55 ? 1 : 2);
    var card = SG.Events.cardFor(offender, severity);
    SG.Audio.whistle(1);
    SG.Commentary.say('foul', { name: offender.name });
    var sub = offender.name + ' (' + SG.Teams.clubFor(offender.team).short + ')';
    if (card === 'yellow') {
      offender.yellow++;
      M.stats[offender.team].yellows++;
      SG.HUD.showBanner('YELLOW CARD', sub, 'yellow', 2600);
      SG.Commentary.say('yellow', { name: offender.name });
    } else if (card === 'red') {
      M.stats[offender.team].reds++;
      SG.HUD.showBanner('RED CARD!', sub + ' — sent off!', 'red', 3200);
      SG.Commentary.say('red', { name: offender.name });
      offender.sentOff = true; offender.leaving = true;
      if (M.owner === offender) M.owner = null;
      if (M.controlled === offender) switchControlled();
    } else {
      SG.HUD.showBanner('FOUL', sub, 'info', 1700);
    }
    M.state = 'event';
    M.eventT = card ? 3.0 : 2.1;
    M.eventInfo = { type: 'foul', team: victim.team, x: M.ball.pos.x, z: M.ball.pos.z };
    M.refTarget = { x: M.ball.pos.x + 1.5, z: M.ball.pos.z - 1.5 };
  }

  function offsideEvent(receiver) {
    M.stats[receiver.team].offsides++;
    SG.Audio.whistle(1);
    SG.HUD.showBanner('OFFSIDE!', receiver.name + ' is caught offside', 'info', 2400);
    SG.Commentary.say('offside', { name: receiver.name });
    M.linesman.raiseFlag();
    M.state = 'event';
    M.eventT = 2.4;
    M.eventInfo = { type: 'offside', team: other(receiver.team), x: pos(receiver).x, z: pos(receiver).z };
  }

  function goalScored(team, scorer) {
    M.score[team]++;
    if (scorer) scorer.goals++;
    SG.HUD.updateScorebug(M.score, clockStr(), M.half);
    SG.HUD.showBanner('GOOOAL!', scorer ? scorer.name + ' — ' + SG.Teams.clubFor('YOU').short + ' ' + M.score.YOU + ' - ' + M.score.CPU + ' ' + SG.Teams.clubFor('CPU').short : SG.Teams.clubFor(team).name, 'goal', 4200);
    SG.Commentary.say('goal', { name: scorer ? scorer.name : team });
    SG.Audio.cheer();
    SG.Pitch.erupt();
    var gx = attackDir(team) * 34;
    SG.Pitch.confettiBurst(gx * 0.9, 0);
    if (scorer) scorer.mesh.celebrate(4.2);
    teamPlayers(team).forEach(function (p) {
      if (p.onField && !p.sentOff && p !== scorer && Math.random() < 0.5) p.mesh.celebrate(3.4);
    });
    M.state = 'goal';
    M.eventT = 4.4;
    M.eventInfo = { type: 'goal', team: other(team) };
    M.owner = null; M.shotInfo = null;
  }

  // ---------- restarts ----------
  function startOutEvent(ob) {
    SG.Audio.whistle(1);
    M.state = 'event';
    M.eventInfo = { type: 'out', ob: ob };
    var obShort = SG.Teams.clubFor(ob.team).short;
    var obName = SG.Teams.clubFor(ob.team).name;
    if (ob.type === 'throw') {
      M.eventT = 1.5;
      SG.HUD.showBanner('THROW-IN', 'for ' + obShort, 'info', 1400);
      SG.Commentary.say('throwin', { team: obName });
    } else if (ob.type === 'corner') {
      M.eventT = 1.8;
      M.stats[ob.team].corners++;
      SG.HUD.showBanner('CORNER', 'for ' + obShort, 'info', 1600);
      SG.Commentary.say('corner', { team: obName });
    } else {
      M.eventT = 1.6;
      SG.HUD.showBanner('GOAL KICK', 'for ' + obShort, 'info', 1500);
      SG.Commentary.say('goalkick', { team: obName });
    }
    M.owner = null; M.pendingReceiver = null; M.passFrom = null; M.shotInfo = null;
  }

  function nearestFieldPlayer(team, x, z, roles) {
    var best = null, bd = 1e9;
    teamPlayers(team).forEach(function (p) {
      if (!p.onField || p.sentOff) return;
      if (roles && roles.indexOf(p.role) < 0) return;
      var pp = pos(p), d = Math.hypot(pp.x - x, pp.z - z);
      if (d < bd) { bd = d; best = p; }
    });
    return best;
  }

  function applyRestart() {
    var info = M.eventInfo;
    if (!info) { M.state = 'play'; return; }
    if (info.type === 'foul' || info.type === 'offside') {
      M.ball.place(clamp(info.x, -33, 33), clamp(info.z, -21, 21));
      var taker = nearestFieldPlayer(info.team, info.x, info.z, ['DEF', 'MID', 'FWD']);
      if (taker) { pos(taker).set(M.ball.pos.x - attackDir(info.team) * 0.8, 0, M.ball.pos.z); M.owner = taker; M.lastTouch = info.team; if (info.team === 'YOU') M.controlled = taker; }
      if (info.type === 'offside') M.linesman.lowerFlag();
    } else if (info.type === 'out') {
      var ob = info.ob;
      if (ob.type === 'throw') {
        M.ball.place(ob.x, ob.z);
        var tp = nearestFieldPlayer(ob.team, ob.x, ob.z, ['DEF', 'MID', 'FWD']);
        if (tp) { pos(tp).set(ob.x, 0, ob.z); M.owner = tp; M.lastTouch = ob.team; if (ob.team === 'YOU') M.controlled = tp; }
      } else if (ob.type === 'corner') {
        M.ball.place(ob.x, ob.z);
        var cp = nearestFieldPlayer(ob.team, ob.x, ob.z, ['MID', 'FWD', 'DEF']);
        if (cp) { pos(cp).set(ob.x, 0, ob.z); M.owner = cp; M.lastTouch = ob.team; if (ob.team === 'YOU') M.controlled = cp; }
        // pack the box
        var atk = attackDir(ob.team), gx = 34 * atk;
        ['YOU', 'CPU'].forEach(function (tm) {
          var n = 0;
          teamPlayers(tm).forEach(function (p) {
            if (p.onField && !p.sentOff && (p.role === 'FWD' || p.role === 'DEF') && n < 2) {
              pos(p).set(gx - atk * (5 + n * 2.5), 0, (n === 0 ? -2.5 : 2.8) * (tm === ob.team ? 1 : -1));
              n++;
            }
          });
        });
      } else { // goal kick -> GK holds and punts
        var gk = teamPlayers(ob.team).filter(function (p) { return p.role === 'GK'; })[0];
        M.ball.place(attackDir(ob.team) * -29, 0);
        if (gk) { pos(gk).set(M.ball.pos.x, 0, 0); M.owner = gk; M.gkHold = { p: gk, t: 1.2 }; M.lastTouch = ob.team; }
      }
    }
    M.eventInfo = null;
    M.state = 'play';
  }

  // ---------- substitutions ----------
  function doSub(team, outP, inP) {
    if (M.subsUsed[team] >= 3 || !outP.onField || inP.onField || outP.sentOff || inP.subbedOut) return false;
    var op = pos(outP);
    inP.home = { x: outP.home.x, z: outP.home.z };
    inP.onField = true; inP.mesh.group.visible = true;
    pos(inP).set(op.x, 0, op.z);
    inP.mesh.group.rotation.y = outP.mesh.group.rotation.y;
    outP.onField = false; outP.subbedOut = true; outP.mesh.group.visible = false;
    if (M.owner === outP) M.owner = inP;
    if (M.controlled === outP) M.controlled = inP;
    if (M.pendingReceiver === outP) M.pendingReceiver = inP;
    M.subsUsed[team]++;
    SG.Commentary.say('sub', { out: outP.name, 'in': inP.name });
    SG.Audio.uiClick();
    return true;
  }

  function openSubs() {
    if (M.state !== 'play' && M.state !== 'event') return;
    M.prevState = M.state;
    M.state = 'sub';
    SG.Audio.init();
    SG.HUD.showSubs(
      teamPlayers('YOU'),
      teamPlayers('YOU').filter(function (p) { return !p.subbedOut; }),
      3 - M.subsUsed.YOU,
      function (outP, inP) { doSub('YOU', outP, inP); },
      function () { M.state = M.prevState; }
    );
  }

  function aiSubs() {
    M.aiSubAt.CPU = M.aiSubAt.CPU.filter(function (at) {
      if (M.minute >= at) {
        var field = teamPlayers('CPU').filter(function (p) { return p.onField && !p.sentOff && p.role !== 'GK'; });
        field.sort(function (a, b) { return a.stamina - b.stamina; });
        var bench = teamPlayers('CPU').filter(function (p) { return !p.onField && !p.subbedOut; });
        if (field.length && bench.length) {
          var outP = field[0];
          var inP = bench.filter(function (b) { return b.role === outP.role; })[0] || bench[0];
          doSub('CPU', outP, inP);
        }
        return false;
      }
      return true;
    });
  }

  // ---------- input ----------
  function bindKeys() {
    window.addEventListener('keydown', function (e) {
      M.keys[e.code] = true;
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].indexOf(e.code) >= 0) e.preventDefault();
      if (e.code === 'KeyB') openSubs();
      if (e.code === 'KeyQ') switchControlled();
      if (e.code === 'KeyI') humanTackle();
      if (e.code === 'KeyJ') humanPass(false);
      if (e.code === 'KeyK') humanPass(true);
      if (e.code === 'KeyL' && !M.charging) startCharge();
    });
    window.addEventListener('keyup', function (e) {
      M.keys[e.code] = false;
      if (e.code === 'KeyL' && M.charging) releaseShot();
    });
  }

  function inputDir() {
    var x = 0, z = 0;
    if (M.keys['KeyA'] || M.keys['ArrowLeft']) x -= 1;
    if (M.keys['KeyD'] || M.keys['ArrowRight']) x += 1;
    if (M.keys['KeyW'] || M.keys['ArrowUp']) z -= 1;
    if (M.keys['KeyS'] || M.keys['ArrowDown']) z += 1;
    var d = Math.hypot(x, z);
    return d > 0 ? { x: x / d, z: z / d } : null;
  }

  function switchControlled() {
    var best = null, bd = 1e9;
    teamPlayers('YOU').forEach(function (p) {
      if (!p.onField || p.sentOff || p.role === 'GK' || p === M.controlled) return;
      var d = distToBall(p);
      if (d < bd) { bd = d; best = p; }
    });
    if (best) M.controlled = best;
  }

  function humanPass(through) {
    if (M.state !== 'play' || !M.owner || M.owner.team !== 'YOU') return;
    var t = SG.AI.bestPassTarget(M.owner, M, through);
    if (t) passBall(M.owner, t, through);
  }

  function humanTackle() {
    if (M.state !== 'play' || !M.owner || M.owner.team !== 'CPU' || !M.controlled) return;
    if (dist(M.controlled, M.owner) < 1.8) attemptTackle(M.controlled, M.owner);
  }

  function startCharge() {
    if (M.state !== 'play' || !M.owner || M.owner.team !== 'YOU') return;
    M.charging = true; M.charge = 0;
  }

  function releaseShot() {
    M.charging = false;
    SG.HUD.setPower(null);
    if (!M.owner || M.owner.team !== 'YOU') return;
    var gk = teamPlayers('CPU').filter(function (p) { return p.role === 'GK'; })[0];
    var aimZ = gk && pos(gk).z > 0 ? -2.3 : 2.3;
    var dir = inputDir();
    if (dir) aimZ = clamp(M.ball.pos.z + dir.z * 5, -3.1, 3.1);
    shoot(M.owner, aimZ, M.charge);
    M.charge = 0;
  }

  // ---------- per-frame ----------
  function gkLogic(p, dt) {
    var atk = attackDir(p.team);
    var ownGoalX = -34 * atk;
    var bp = M.ball.pos;
    var pp = pos(p);
    var shotComing = M.ball.vel.x * atk < -6 && Math.sign(bp.x - ownGoalX) === atk;
    if (M.owner === p) return; // holding: handled by gkHold
    if (shotComing && Math.abs(bp.x - ownGoalX) < 22) {
      var t = (ownGoalX - bp.x) / M.ball.vel.x;
      var zAt = clamp(bp.z + M.ball.vel.z * t, -4.4, 4.4);
      movePlayer(p, ownGoalX + atk * 0.8, zAt, dt, 1.55);
      if (Math.abs(bp.x - ownGoalX) < 3 && Math.abs(bp.z - pp.z) < 1.5) p.mesh.group.rotation.z = pp.z < bp.z ? -0.7 : 0.7;
      return;
    }
    p.mesh.group.rotation.z = 0;
    if (!M.owner && Math.abs(bp.x - ownGoalX) < 11 && Math.abs(bp.z) < 9 && M.ball.speed2D() < 5) {
      movePlayer(p, bp.x, bp.z, dt, 1.25); // rush out to collect
      return;
    }
    var home = SG.AI.homeTarget(p, M);
    movePlayer(p, home.x, home.z, dt, 0.9);
  }

  function carrierControl(p, dt) {
    var atk = attackDir(p.team);
    var pp = pos(p);
    var goalX = 34 * atk;
    // dribble toward goal, steering away from the nearest opponent & the lines
    var dx = goalX - pp.x, dz = (0 - pp.z) * 0.35;
    var best = null, bd = 1e9;
    M.players.forEach(function (o) {
      if (o.team !== p.team && o.onField && !o.sentOff) { var d = dist(p, o); if (d < bd) { bd = d; best = o; } }
    });
    if (best && bd < 3.2) {
      var op = pos(best);
      dz += (pp.z - op.z) * 1.4;
      dx += (pp.x - op.x) * 0.4;
    }
    if (pp.z > 19) dz -= 2; if (pp.z < -19) dz += 2;
    var dl = Math.hypot(dx, dz) || 1;
    var sprint = bd > 5 && p.stamina > 30;
    movePlayer(p, pp.x + (dx / dl) * 4, pp.z + (dz / dl) * 4, dt, sprint ? 1.22 : 0.92);
    p.stamina = clamp(p.stamina - dt * (sprint ? 5 : 1.2), 0, 100);
    p.thinkT -= dt;
    if (p.thinkT <= 0) {
      p.thinkT = 0.38;
      var act = SG.AI.carrierThink(p, M);
      if (act.act === 'shoot') shoot(p, act.aimZ, 0.55 + Math.random() * 0.35);
      else if (act.act === 'pass') passBall(p, act.target, act.through);
    }
  }

  function updatePlayers(dt) {
    var human = !M.autopilot;
    M.players.forEach(function (p) {
      if (!p.onField || p.sentOff) {
        if (p.leaving) { // sent-off player walks to the tunnel
          movePlayer(p, pos(p).x, 25, dt, 0.8);
          if (pos(p).z > 23.5) { p.leaving = false; p.onField = false; p.mesh.group.visible = false; }
        }
        return;
      }
      p.tackleCd = Math.max(0, p.tackleCd - dt);
      p.kickCd = Math.max(0, p.kickCd - dt);
      var pp = pos(p);

      if (p.role === 'GK') { gkLogic(p, dt); return; }

      if (M.owner === p) {
        if (human && p.team === 'YOU') {
          var dir = inputDir();
          var sprint = (M.keys['ShiftLeft'] || M.keys['ShiftRight']) && p.stamina > 5;
          if (dir) {
            movePlayer(p, pp.x + dir.x * 4, pp.z + dir.z * 4, dt, (sprint ? 1.3 : 0.95) * (M.charging ? 0.45 : 1));
            p.stamina = clamp(p.stamina - dt * (sprint ? 9 : 1), 0, 100);
          } else { p._sn = 0; faceBall(p); }
          if (M.charging) { M.charge = clamp(M.charge + dt / 0.85, 0, 1); SG.HUD.setPower(M.charge); }
        } else {
          carrierControl(p, dt);
        }
        return;
      }

      if (human && p === M.controlled && M.state === 'play') {
        var dir2 = inputDir();
        var sprint2 = (M.keys['ShiftLeft'] || M.keys['ShiftRight']) && p.stamina > 5;
        if (dir2) {
          movePlayer(p, pp.x + dir2.x * 4, pp.z + dir2.z * 4, dt, sprint2 ? 1.3 : 0.95);
          p.stamina = clamp(p.stamina - dt * (sprint2 ? 9 : 1), 0, 100);
        } else { p._sn = 0; faceBall(p); }
        return;
      }

      if (M.pendingReceiver === p && !M.owner) {
        movePlayer(p, M.ball.pos.x, M.ball.pos.z, dt, 1.15);
        return;
      }

      var tgt = SG.AI.offBallTarget(p, M);
      var spd = tgt.run ? 1.12 : 0.72;
      movePlayer(p, tgt.x, tgt.z, dt, spd);
      p.stamina = clamp(p.stamina - dt * (tgt.run ? 1.6 : 0.5) + dt * 0.35, 0, 100);
      if (tgt.press && M.owner && dist(p, M.owner) < 1.55) attemptTackle(p, M.owner);
    });
  }

  function updateBallAndRules(dt) {
    var wasOwner = M.owner;
    M.ball.update(dt);
    var bp = M.ball.pos;

    if (M.noCapture) { M.noCapture.t -= dt; if (M.noCapture.t <= 0) M.noCapture = null; }

    // goal?
    if (Math.abs(bp.x) > 34.3 && Math.abs(bp.z) < 3.66 && bp.y < 2.44) {
      var team = (bp.x > 0) === (attackDir('YOU') === 1) ? 'YOU' : 'CPU';
      var scorer = M.lastShooter || nearestFieldPlayer(team, bp.x, bp.z, ['FWD', 'MID']);
      goalScored(team, scorer);
      return;
    }
    // post?
    if (M.shotInfo && !M.shotInfo.counted && Math.abs(Math.abs(bp.x) - 34) < 0.4 && Math.abs(Math.abs(bp.z) - 3.66) < 0.35) {
      M.shotInfo.counted = true;
      SG.Commentary.say('post');
      SG.Audio.groan();
    }
    // out of bounds?
    if (Math.abs(bp.x) > 34.45 || Math.abs(bp.z) > 22.4) {
      var ob = SG.Events.outOfBounds(M);
      if (ob) { startOutEvent(ob); return; }
    }
    // GK save / catch
    if (!M.owner && M.ball.speed2D() > 3) {
      for (var i = 0; i < M.players.length; i++) {
        var gk = M.players[i];
        if (gk.role !== 'GK' || !gk.onField) continue;
        var gp = pos(gk);
        if (Math.hypot(gp.x - bp.x, gp.z - bp.z) < 1.25 && bp.y < 2.2) {
          if (M.ball.speed2D() > 19) {
            M.ball.vel.x *= -0.35; M.ball.vel.z = (Math.random() - 0.5) * 8; M.ball.vel.y = 3;
            if (M.shotInfo) { SG.Commentary.say('save'); SG.Audio.gasp(); }
          } else {
            M.owner = gk; M.gkHold = { p: gk, t: 1.15 }; M.lastTouch = gk.team;
            if (M.shotInfo) { SG.Commentary.say('save'); SG.Audio.gasp(); }
          }
          M.shotInfo = null;
          break;
        }
      }
      if (M.owner) return;
    }
    // loose-ball capture
    if (!M.owner && M.ball.speed2D() < 7.5 && bp.y < 1.2) {
      var best = null, bd = 1.05;
      M.players.forEach(function (p) {
        if (!p.onField || p.sentOff || p.role === 'GK') return;
        if (M.noCapture && M.noCapture.player === p) return;
        var d = distToBall(p);
        if (d < bd) { bd = d; best = p; }
      });
      if (best) {
        var pf = M.passFrom;
        M.owner = best; M.lastTouch = best.team;
        M.pendingReceiver = null; M.passFrom = null;
        if (best.team === 'YOU' && !M.autopilot) M.controlled = best;
        if (pf && pf.offside && pf.receiver === best && best !== pf.player) {
          offsideEvent(best);
          return;
        }
      }
    }
    // shot resolved without goal?
    if (M.shotInfo && M.ball.speed2D() < 2) {
      if (!M.shotInfo.onTarget && Math.random() < 0.7) { SG.Commentary.say('miss'); SG.Audio.groan(); }
      M.shotInfo = null;
    }
    if (wasOwner && !M.owner) { /* ball just released */ }
  }

  function update(dt) {
    // animate every visible mesh
    M.players.forEach(function (p) {
      if (p.mesh.group.visible) p.mesh.update(dt, p._sn || 0);
      p._sn = 0;
    });
    if (M.ref) M.ref.update(dt, 0.15);
    if (M.linesman) M.linesman.update(dt, 0);

    // controlled-player ring tracks even in frozen demo setups
    if (M.ring && M.controlled) {
      var rcp = pos(M.controlled);
      M.ring.position.set(rcp.x, 0.03, rcp.z);
      M.ring.visible = true;
    }
    if (M.frozen) return;

    // officials drift
    if (M.ref) {
      var rt = M.refTarget || { x: M.ball.pos.x * 0.6, z: -12 };
      var rp = M.ref.group.position;
      rp.x += (rt.x - rp.x) * dt * 1.6; rp.z += (rt.z - rp.z) * dt * 1.6;
      if (M.state !== 'event') M.refTarget = null;
    }
    if (M.linesman) {
      M.linesman.group.position.x += (clamp(M.ball.pos.x, -33, 33) - M.linesman.group.position.x) * dt * 2.5;
    }

    switch (M.state) {
      case 'play': {
        M.minute += dt * (45 / HALF_SECONDS);
        if (M.owner) M.stats[M.owner.team].poss += dt;
        updatePlayers(dt);
        updateBallAndRules(dt);
        if (M.gkHold) {
          M.gkHold.t -= dt;
          var gk = M.gkHold.p;
          M.ball.place(pos(gk).x + attackDir(gk.team) * 0.6, pos(gk).z);
          if (M.gkHold.t <= 0) {
            M.gkHold = null; M.owner = null;
            var target = nearestFieldPlayer(gk.team, 0, pos(gk).z, ['MID', 'DEF']);
            var tp = target ? pos(target) : { x: 0, z: 0 };
            var dx = tp.x - M.ball.pos.x, dz = tp.z - M.ball.pos.z, d = Math.hypot(dx, dz) || 1;
            M.ball.kick(new THREE.Vector3(dx / d, 0, dz / d), 23, 0.5);
            M.lastTouch = gk.team;
            M.noCapture = { player: gk, t: 0.5 };
          }
        }
        aiSubs();
        SG.HUD.updateScorebug(M.score, clockStr(), M.half);
        // the crowd rises as the ball nears either goal, and holds its
        // breath while a shot is live
        var exc = Math.abs(M.ball.pos.x) > 23 ? 0.8 : (Math.abs(M.ball.pos.x) > 13 ? 0.45 : 0.22);
        if (M.shotInfo) exc = 0.95;
        SG.Audio.setExcitement(exc);
        if (M.controlled) SG.HUD.setStamina(M.controlled.stamina / 100);
        if (M.minute >= 45 && M.half === 1) {
          M.state = 'halftime'; M.eventT = 4.2;
          SG.Audio.whistle(2);
          SG.HUD.showBanner('HALF TIME', SG.Teams.clubFor('YOU').short + ' ' + M.score.YOU + ' - ' + M.score.CPU + ' ' + SG.Teams.clubFor('CPU').short, 'info', 3800);
          SG.Commentary.say('halftime');
        } else if (M.minute >= 90) {
          fullTime();
        }
        break;
      }
      case 'goal': {
        M.ball.vel.multiplyScalar(Math.max(0, 1 - 5 * dt));
        M.ball.update(dt);
        M.players.forEach(function (p) { if (p.onField && !p.sentOff && p.mesh.celebrateT <= 0) { var h = SG.AI.homeTarget(p, M); movePlayer(p, h.x, h.z, dt, 0.5); } });
        M.eventT -= dt;
        if (M.eventT <= 0) { layoutKickoff(M.eventInfo.team); M.state = 'play'; SG.Commentary.say('kickoff'); }
        break;
      }
      case 'event': {
        updatePlayersIdle(dt);
        M.eventT -= dt;
        if (M.eventT <= 0) applyRestart();
        break;
      }
      case 'halftime': {
        updatePlayersIdle(dt);
        M.eventT -= dt;
        if (M.eventT <= 0) {
          M.half = 2;
          layoutKickoff(other(M.firstKickoff));
          M.state = 'play';
          SG.HUD.updateScorebug(M.score, clockStr(), M.half);
          SG.Commentary.say('kickoff');
          SG.Audio.whistle(1);
        }
        break;
      }
      default: break; // menu / sub / fulltime: frozen playfield, idle anims only
    }

    // controlled-player ring
    if (M.ring) {
      var showRing = M.controlled && M.state === 'play' && !M.autopilot;
      M.ring.visible = !!showRing;
      if (showRing) {
        var cp = pos(M.controlled);
        M.ring.position.set(cp.x, 0.03, cp.z);
      }
    }
  }

  function updatePlayersIdle(dt) {
    M.players.forEach(function (p) {
      if (p.leaving) { // sent-off player walks to the tunnel in every state
        movePlayer(p, pos(p).x, 25, dt, 0.8);
        if (pos(p).z > 23.5) { p.leaving = false; p.onField = false; p.mesh.group.visible = false; }
        return;
      }
      if (!p.onField || p.sentOff) return;
      var h = SG.AI.homeTarget(p, M);
      movePlayer(p, h.x, h.z, dt, 0.55);
    });
  }

  function fullTime() {
    M.state = 'fulltime';
    M.minute = 90;
    SG.HUD.updateScorebug(M.score, clockStr(), M.half);
    SG.Audio.whistle(3);
    SG.Commentary.say('fulltime');
    var s = M.stats;
    var total = s.YOU.poss + s.CPU.poss || 1;
    var youName = SG.Teams.clubFor('YOU').name, cpuName = SG.Teams.clubFor('CPU').name;
    var verdict = M.score.YOU > M.score.CPU ? 'Victory for ' + youName + '! A superb team performance!' :
      (M.score.YOU < M.score.CPU ? cpuName + ' take the win this time. Run it back in the rematch!' : 'It ends all square — honours even!');
    SG.HUD.showFulltime(M.score, verdict, [
      ['Shots', s.YOU.shots, s.CPU.shots],
      ['On target', s.YOU.onTarget, s.CPU.onTarget],
      ['Possession', Math.round(s.YOU.poss / total * 100) + '%', Math.round(s.CPU.poss / total * 100) + '%'],
      ['Corners', s.YOU.corners, s.CPU.corners],
      ['Offsides', s.YOU.offsides, s.CPU.offsides],
      ['Fouls', s.YOU.fouls, s.CPU.fouls],
      ['Yellow cards', s.YOU.yellows, s.CPU.yellows],
      ['Red cards', s.YOU.reds, s.CPU.reds],
      ['Substitutions used', M.subsUsed.YOU, M.subsUsed.CPU]
    ]);
  }

  // ---------- demo setups (screenshot verification) ----------
  function demo(mode) {
    SG.HUD.hideOverlay('menu');
    startMatch();
    function scatter() {
      M.players.forEach(function (p) {
        if (!p.onField) return;
        var h = SG.AI.homeTarget(p, M);
        pos(p).set(h.x, 0, h.z);
      });
    }
    if (mode === 'kickoff') { M.frozen = true; return; }
    if (mode === 'play') {
      M.autopilot = true;
      // Deterministic soak test: simulate two match-minutes of autopilot play
      // synchronously (rAF in headless shells advances too slowly to reach
      // real gameplay), then publish the outcome for the DOM dump.
      var steps = 0;
      try {
        for (var i = 0; i < 3600 && M.state !== 'fulltime'; i++) { update(1 / 30); steps++; }
      } catch (err) {
        window.__errors.push('sim: ' + (err && err.message));
      }
      var marker = 'SIM steps=' + steps + ' minute=' + M.minute.toFixed(1) +
        ' score=' + M.score.YOU + '-' + M.score.CPU +
        ' shots=' + M.stats.YOU.shots + '/' + M.stats.CPU.shots +
        ' fouls=' + M.stats.YOU.fouls + '/' + M.stats.CPU.fouls +
        ' state=' + M.state + ' errors=' + window.__errors.length;
      var el = document.getElementById('errlog');
      if (el) el.textContent = marker;
      window.__sim = marker;
      return;
    }
    M.frozen = true;
    if (mode === 'midfield') {
      M.minute = 23.4; M.score.YOU = 1;
      scatter();
      var mid = teamPlayers('YOU').filter(function (p) { return p.role === 'MID'; })[0];
      pos(mid).set(-4, 0, 2.5);
      mid.mesh.group.rotation.y = Math.PI / 2;
      M.ball.place(-3.4, 2.5);
      M.owner = mid; M.controlled = mid;
      SG.HUD.updateScorebug(M.score, clockStr(), M.half);
      SG.Commentary.say('chance', { name: mid.name });
    } else if (mode === 'shot') {
      M.minute = 67.2; M.score.YOU = 1; M.score.CPU = 1;
      scatter();
      var fwd = teamPlayers('YOU').filter(function (p) { return p.role === 'FWD'; })[0];
      pos(fwd).set(23.5, 0, -2.6);
      fwd.mesh.group.rotation.y = Math.PI / 2;
      fwd.mesh.kick();
      var gk = teamPlayers('CPU').filter(function (p) { return p.role === 'GK'; })[0];
      pos(gk).set(33.2, 0, 0.9);
      gk.mesh.group.rotation.z = -0.75;
      M.ball.place(28.6, -0.9, 1.15);
      M.owner = null;
      SG.HUD.updateScorebug(M.score, clockStr(), M.half);
      SG.Commentary.say('chance', { name: fwd.name });
    } else if (mode === 'goal') {
      M.minute = 78.5; M.score.YOU = 2; M.score.CPU = 1;
      scatter();
      var scorer = teamPlayers('YOU').filter(function (p) { return p.role === 'FWD'; })[1];
      pos(scorer).set(29.5, 0, 1.5);
      scorer.mesh.celebrate(9999);
      teamPlayers('YOU').forEach(function (p) { if (p.onField && p !== scorer && Math.random() < 0.6) p.mesh.celebrate(9999); });
      M.ball.place(34.7, 0.4);
      M.owner = null;
      SG.HUD.updateScorebug(M.score, clockStr(), M.half);
      SG.HUD.showBanner('GOOOAL!', scorer.name + ' — ' + SG.Teams.clubFor('YOU').short + ' 2 - 1 ' + SG.Teams.clubFor('CPU').short, 'goal', 100000);
      SG.Commentary.say('goal', { name: scorer.name });
      SG.Pitch.erupt();
      SG.Pitch.confettiBurst(30, 0);
    } else if (mode === 'fulltime') {
      M.minute = 90; M.score.YOU = 2; M.score.CPU = 1;
      M.stats.YOU.shots = 9; M.stats.CPU.shots = 7;
      M.stats.YOU.onTarget = 5; M.stats.CPU.onTarget = 3;
      M.stats.YOU.poss = 112; M.stats.CPU.poss = 88;
      M.stats.YOU.corners = 4; M.stats.CPU.corners = 2;
      M.stats.YOU.offsides = 1; M.stats.CPU.offsides = 2;
      M.stats.YOU.fouls = 6; M.stats.CPU.fouls = 8;
      M.stats.YOU.yellows = 1; M.stats.CPU.yellows = 2; M.stats.CPU.reds = 1;
      scatter();
      fullTime();
    }
  }

  // track last shooter for goal attribution
  var _shoot = shoot;
  shoot = function (p, aimZ, power01) { M.lastShooter = p; _shoot(p, aimZ, power01); };

  M.init = init; M.startMatch = startMatch; M.update = update; M.demo = demo;
  M.applyKits = applyKits;
  M.openSubs = openSubs; M.doSub = doSub;
  M.attackDir = attackDir; M.teamPlayers = teamPlayers; M.dist = dist; M.distToBall = distToBall;
  M.clockStr = clockStr; M.passBall = passBall; M.shoot = shoot;
  Object.defineProperty(M, 'ballObj', { get: function () { return M.ball; } });
  return M;
})();
