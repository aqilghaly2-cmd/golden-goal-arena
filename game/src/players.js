// players.js — low-poly PS1 footballers as proper articulated figures:
// sphere head with hair cap, tapered torso in the club shirt, jointed arms
// (shoulder + elbow) and legs (hip + knee), boots. Procedural run / kick /
// celebrate / stumble animation, plus referee & linesman. Kits can be
// re-applied live (setKit) when the player changes clubs in the menu.
window.SG = window.SG || {};

SG.Players = (function () {
  var SKIN = [0xf2c79b, 0xc98d5f, 0x8a5a33, 0xf7d7ae];
  var HAIR = [0x1c1410, 0x3a2415, 0x6e4a22, 0x0d0d0d, 0xb8b0a4];
  var BOOT = 0x17181c;

  function lam(color) { return new THREE.MeshLambertMaterial({ color: color }); }

  function cyl(rt, rb, h, seg, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    return m;
  }
  function sph(r, mat, x, y, z, w, h) {
    var m = new THREE.Mesh(new THREE.SphereGeometry(r, w || 10, h || 8), mat);
    m.position.set(x, y, z);
    return m;
  }
  function box(w, h, d, mat, x, y, z) {
    var m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    return m;
  }

  // kit: { shirtTex|null, shirtColor, shorts, socks, skin, hair }
  function create(kit) {
    var g = new THREE.Group();

    // --- materials (kept so setKit can re-skin the figure) ---
    var matTorso = new THREE.MeshLambertMaterial({ map: kit.shirtTex || null, color: kit.shirtTex ? 0xffffff : kit.shirtColor });
    var matSleeve = lam(kit.shirtColor);
    var matShorts = lam(kit.shorts);
    var matSocks = lam(kit.socks);
    var matSkin = lam(kit.skin);
    var matHair = lam(kit.hair);
    var matBoot = lam(BOOT);

    // --- legs: hip pivot -> thigh (shorts) -> knee pivot -> shin (socks) + boot ---
    function makeLeg(side) {
      var hip = new THREE.Group(); hip.position.set(0.11 * side, 0.96, 0);
      hip.add(cyl(0.088, 0.06, 0.44, 7, matShorts, 0, -0.21, 0));       // thigh
      var knee = new THREE.Group(); knee.position.set(0, -0.44, 0);
      knee.add(cyl(0.05, 0.038, 0.42, 7, matSocks, 0, -0.2, 0));         // shin
      knee.add(box(0.115, 0.08, 0.27, matBoot, 0, -0.455, 0.055));      // boot
      hip.add(knee);
      g.add(hip);
      return { hip: hip, knee: knee };
    }
    var legL = makeLeg(-1), legR = makeLeg(1);

    // --- pelvis + torso + shoulders ---
    g.add(cyl(0.185, 0.16, 0.26, 9, matShorts, 0, 1.04, 0));            // shorts/pelvis
    g.add(cyl(0.205, 0.15, 0.58, 10, matTorso, 0, 1.44, 0));            // torso (club shirt)
    var shoulders = sph(0.205, matTorso, 0, 1.7, 0, 10, 8);             // shoulder yoke
    shoulders.scale.set(1.18, 0.52, 0.82);
    g.add(shoulders);
    g.add(cyl(0.05, 0.055, 0.09, 7, matSkin, 0, 1.78, 0));               // neck

    // --- arms: shoulder pivot -> upper arm (sleeve) -> elbow pivot -> forearm + hand ---
    function makeArm(side) {
      var sh = new THREE.Group(); sh.position.set(0.28 * side, 1.66, 0);
      sh.add(cyl(0.056, 0.047, 0.3, 7, matSleeve, 0, -0.14, 0));        // upper arm
      var el = new THREE.Group(); el.position.set(0, -0.3, 0);
      el.add(cyl(0.042, 0.035, 0.27, 7, matSkin, 0, -0.13, 0));         // forearm
      el.add(sph(0.052, matSkin, 0, -0.3, 0, 7, 6));                    // hand
      sh.add(el);
      g.add(sh);
      return { sh: sh, el: el };
    }
    var armL = makeArm(-1), armR = makeArm(1);

    // --- head: sphere + hair cap ---
    var headG = new THREE.Group(); headG.position.set(0, 1.88, 0);
    headG.add(sph(0.16, matSkin, 0, 0.02, 0, 12, 10));
    var hair = sph(0.166, matHair, 0, 0.085, -0.014, 12, 10);
    hair.scale.set(1, 0.74, 1);
    headG.add(hair);
    g.add(headG);

    g.traverse(function (o) { if (o.isMesh) o.castShadow = true; });

    var P = {
      group: g,
      legL: legL.hip, legR: legR.hip, shinL: legL.knee, shinR: legR.knee,
      armL: armL.sh, armR: armR.sh, foreL: armL.el, foreR: armR.el,
      phase: Math.random() * 6, kickT: 0, celebrateT: 0, stumbleT: 0,
      setKit: function (k) {
        matTorso.map = k.shirtTex || null;
        matTorso.color.set(k.shirtTex ? 0xffffff : k.shirtColor);
        matTorso.needsUpdate = true;
        matSleeve.color.set(k.shirtColor);
        matShorts.color.set(k.shorts);
        matSocks.color.set(k.socks);
      },
      update: function (dt, speedNorm) {
        var s = speedNorm || 0;
        if (this.celebrateT > 0) {
          this.celebrateT -= dt;
          this.group.position.y = Math.abs(Math.sin(this.celebrateT * 10)) * 0.35;
          this.armL.rotation.z = 2.6; this.armR.rotation.z = -2.6;
          this.foreL.rotation.x = -0.5; this.foreR.rotation.x = -0.5;
          this.legL.rotation.x = 0.2; this.legR.rotation.x = -0.2;
          return;
        }
        this.group.position.y = 0;
        this.armL.rotation.z = 0.12; this.armR.rotation.z = -0.12;
        if (s > 0.03) {
          this.phase += dt * (7 + s * 9);
          var sw = Math.sin(this.phase) * 0.8 * Math.min(1, s + 0.25);
          this.legL.rotation.x = sw; this.legR.rotation.x = -sw;
          this.shinL.rotation.x = Math.max(0, -sw) * 0.9;
          this.shinR.rotation.x = Math.max(0, sw) * 0.9;
          this.armL.rotation.x = -sw * 0.7; this.armR.rotation.x = sw * 0.7;
          this.foreL.rotation.x = -0.35 - Math.max(0, sw) * 0.3;
          this.foreR.rotation.x = -0.35 - Math.max(0, -sw) * 0.3;
          this.group.position.y = Math.abs(Math.cos(this.phase)) * 0.05 * s;
        } else {
          this.legL.rotation.x *= 0.8; this.legR.rotation.x *= 0.8;
          this.armL.rotation.x *= 0.8; this.armR.rotation.x *= 0.8;
          this.foreL.rotation.x += (-0.3 - this.foreL.rotation.x) * 0.2;
          this.foreR.rotation.x += (-0.3 - this.foreR.rotation.x) * 0.2;
        }
        if (this.kickT > 0) {
          this.kickT -= dt * 5;
          var k = Math.sin(Math.max(0, this.kickT) * Math.PI);
          this.legR.rotation.x = -k * 1.5;
          this.shinR.rotation.x = k * 0.6;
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
    return P;
  }

  function kitFor(team, isGK, seed) {
    var skin = SKIN[seed % SKIN.length], hair = HAIR[(seed * 3 + 1) % HAIR.length];
    if (isGK) {
      return {
        shirtTex: null, shirtColor: team === 'YOU' ? 0xf7c948 : 0xff7f2a,
        shorts: 0x14181f, socks: 0xf2f2f2, skin: skin, hair: hair
      };
    }
    var clubDef = SG.Teams.clubFor(team);
    return {
      shirtTex: SG.Teams.shirtTexture(clubDef),
      shirtColor: parseInt(clubDef.sleeve.slice(1), 16),
      shorts: clubDef.shorts, socks: clubDef.socks,
      skin: skin, hair: hair
    };
  }

  function officialKit(seed) {
    return { shirtTex: null, shirtColor: 0x23262e, shorts: 0x14161c, socks: 0x23262e, skin: SKIN[seed % SKIN.length], hair: HAIR[seed % HAIR.length] };
  }

  function createReferee() {
    return create(officialKit(1));
  }

  function createLinesman() {
    var p = create(officialKit(2));
    var flag = box(0.05, 0.34, 0.24, lam(0xffd21f), 0, -0.3, 0.12);
    p.foreR.add(flag);
    p.raiseFlag = function () { p.armR.rotation.z = -2.7; };
    p.lowerFlag = function () { p.armR.rotation.z = -0.12; };
    return p;
  }

  return { create: create, kitFor: kitFor, createReferee: createReferee, createLinesman: createLinesman };
})();
