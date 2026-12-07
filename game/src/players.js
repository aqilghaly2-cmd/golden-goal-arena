// players.js — low-poly PS1 footballers built from boxes + an icosahedron head.
// Procedural run / kick / celebrate animation; also builds referee & linesman.
window.SG = window.SG || {};

SG.Players = (function () {
  var SKIN = [0xf2c79b, 0xc98d5f, 0x8a5a33, 0xf7d7ae];
  var HAIR = [0x1c1410, 0x3a2415, 0x6e4a22, 0x0d0d0d, 0xb8b0a4];

  function box(w, h, d, color, x, y, z) {
    var m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      new THREE.MeshLambertMaterial({ color: color })
    );
    m.position.set(x, y, z);
    m.castShadow = true;
    return m;
  }

  // kit: { shirt, shorts, socks, skin, hair }
  function create(kit) {
    var g = new THREE.Group();

    var legL = new THREE.Group(); legL.position.set(-0.12, 0.98, 0);
    var legR = new THREE.Group(); legR.position.set(0.12, 0.98, 0);
    [legL, legR].forEach(function (leg) {
      leg.add(box(0.15, 0.4, 0.15, kit.shorts, 0, -0.18, 0));       // thigh (shorts)
      var shin = new THREE.Group(); shin.position.set(0, -0.38, 0);
      shin.add(box(0.12, 0.42, 0.12, kit.socks, 0, -0.2, 0));        // shin (socks)
      shin.add(box(0.13, 0.09, 0.27, 0x141414, 0, -0.44, 0.05));     // boot
      leg.add(shin);
      leg.userData.shin = shin;
      g.add(leg);
    });

    var torso = box(0.54, 0.64, 0.27, kit.shirt, 0, 1.3, 0);
    g.add(torso);
    g.add(box(0.56, 0.1, 0.29, kit.shorts, 0, 0.99, 0));             // shorts band

    var armL = new THREE.Group(); armL.position.set(-0.34, 1.56, 0);
    var armR = new THREE.Group(); armR.position.set(0.34, 1.56, 0);
    [armL, armR].forEach(function (arm) {
      arm.add(box(0.12, 0.56, 0.12, kit.shirt, 0, -0.26, 0));
      arm.add(box(0.11, 0.12, 0.11, kit.skin, 0, -0.58, 0));
      g.add(arm);
    });

    var head = new THREE.Mesh(
      new THREE.IcosahedronGeometry(0.17, 0),
      new THREE.MeshLambertMaterial({ color: kit.skin, flatShading: true })
    );
    head.position.set(0, 1.8, 0); head.castShadow = true; g.add(head);
    g.add(box(0.3, 0.09, 0.3, kit.hair, 0, 1.93, -0.01));            // hair cap

    return {
      group: g, legL: legL, legR: legR, armL: armL, armR: armR,
      phase: Math.random() * 6, kickT: 0, celebrateT: 0, stumbleT: 0,
      update: function (dt, speedNorm) {
        var s = speedNorm || 0;
        if (this.celebrateT > 0) {
          this.celebrateT -= dt;
          this.group.position.y = Math.abs(Math.sin(this.celebrateT * 10)) * 0.35;
          this.armL.rotation.z = 2.6; this.armR.rotation.z = -2.6;
          this.legL.rotation.x = 0.2; this.legR.rotation.x = -0.2;
          return;
        }
        this.group.position.y = 0;
        this.armL.rotation.z = 0.12; this.armR.rotation.z = -0.12;
        if (s > 0.03) {
          this.phase += dt * (7 + s * 9);
          var sw = Math.sin(this.phase) * 0.8 * Math.min(1, s + 0.25);
          this.legL.rotation.x = sw; this.legR.rotation.x = -sw;
          this.legL.userData.shin.rotation.x = Math.max(0, -sw) * 0.9;
          this.legR.userData.shin.rotation.x = Math.max(0, sw) * 0.9;
          this.armL.rotation.x = -sw * 0.7; this.armR.rotation.x = sw * 0.7;
          this.group.position.y = Math.abs(Math.cos(this.phase)) * 0.05 * s;
        } else {
          this.legL.rotation.x *= 0.8; this.legR.rotation.x *= 0.8;
          this.armL.rotation.x *= 0.8; this.armR.rotation.x *= 0.8;
        }
        if (this.kickT > 0) {
          this.kickT -= dt * 5;
          var k = Math.sin(Math.max(0, this.kickT) * Math.PI);
          this.legR.rotation.x = -k * 1.5;
          this.legR.userData.shin.rotation.x = k * 0.6;
        }
        if (this.stumbleT > 0) {
          this.stumbleT -= dt;
          this.group.rotation.x = Math.sin(this.stumbleT * 14) * 0.12;
        } else this.group.rotation.x = 0;
      },
      kick: function () { this.kickT = 1; },
      celebrate: function (t) { this.celebrateT = t || 3; },
      stumble: function () { this.stumbleT = 0.5; }
    };
  }

  function kitFor(team, isGK, seed) {
    var skin = SKIN[seed % SKIN.length], hair = HAIR[(seed * 3 + 1) % HAIR.length];
    if (isGK) return { shirt: team === 'YOU' ? 0xf7c948 : 0xff7f2a, shorts: 0x14181f, socks: 0xf2f2f2, skin: skin, hair: hair };
    if (team === 'YOU') return { shirt: 0x1256c9, shorts: 0xf2f2f2, socks: 0x1256c9, skin: skin, hair: hair };
    return { shirt: 0xc9232e, shorts: 0x14181f, socks: 0xc9232e, skin: skin, hair: hair };
  }

  function createReferee() {
    var p = create({ shirt: 0x181818, shorts: 0x181818, socks: 0x181818, skin: SKIN[1], hair: HAIR[0] });
    return p;
  }

  function createLinesman() {
    var p = create({ shirt: 0x181818, shorts: 0x181818, socks: 0x181818, skin: SKIN[2], hair: HAIR[3] });
    var flag = box(0.05, 0.34, 0.24, 0xffd21f, 0, -0.62, 0.14);
    p.armR.add(flag);
    p.raiseFlag = function () { p.armR.rotation.z = -2.7; };
    p.lowerFlag = function () { p.armR.rotation.z = -0.12; };
    return p;
  }

  return { create: create, kitFor: kitFor, createReferee: createReferee, createLinesman: createLinesman };
})();
