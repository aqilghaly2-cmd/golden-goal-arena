// pitch.js — PS1-style low-poly stadium: striped pitch with painted lines,
// goals with nets, tiered stands, an instanced bouncing crowd, floodlights,
// and a confetti system for goal celebrations.
window.SG = window.SG || {};

SG.Pitch = (function () {
  var FIELD_L = 68, FIELD_W = 44; // playing surface, metres (x by z)
  var crowd = null, crowdBase = [], crowdPhase = [], crowdDummy = null;
  var confetti = null, confettiData = [], confettiLife = 0;
  var excitement = 0; // 0 idle .. 1 erupting

  function grassTexture() {
    var cw = 1024, ch = 692;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    var px = cw / 76, pz = ch / 52; // plane is 76 x 52, field centred
    function X(x) { return (x + 38) * px; }
    function Z(z) { return (z + 26) * pz; }
    // mowing stripes along x
    for (var i = 0; i < 19; i++) {
      g.fillStyle = i % 2 ? '#37953d' : '#41a548';
      g.fillRect(i * 4 * px, 0, 4 * px, ch);
    }
    // apron wear noise (PS1 grit)
    g.fillStyle = 'rgba(0,0,0,0.05)';
    for (var n = 0; n < 900; n++) g.fillRect(Math.random() * cw, Math.random() * ch, 3, 3);
    // lines
    g.strokeStyle = '#f4f6f0'; g.fillStyle = '#f4f6f0'; g.lineWidth = 3;
    g.strokeRect(X(-34), Z(-22), 68 * px, 44 * pz);
    g.beginPath(); g.moveTo(X(0), Z(-22)); g.lineTo(X(0), Z(22)); g.stroke();
    g.beginPath(); g.arc(X(0), Z(0), 6.5 * px, 0, Math.PI * 2); g.stroke();
    g.beginPath(); g.arc(X(0), Z(0), 4, 0, Math.PI * 2); g.fill();
    [-1, 1].forEach(function (s) {
      var gx = s * 34;
      g.strokeRect(Math.min(X(gx), X(gx - s * 12)), Z(-13), 12 * px, 26 * pz); // penalty box
      g.strokeRect(Math.min(X(gx), X(gx - s * 4.5)), Z(-7), 4.5 * px, 14 * pz); // six-yard
      g.beginPath(); g.arc(X(gx - s * 8), Z(0), 4, 0, Math.PI * 2); g.fill(); // penalty spot
    });
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.LinearFilter;
    return tex;
  }

  function netTexture() {
    var c = document.createElement('canvas'); c.width = 64; c.height = 64;
    var g = c.getContext('2d');
    g.clearRect(0, 0, 64, 64);
    g.strokeStyle = 'rgba(255,255,255,0.85)'; g.lineWidth = 1;
    for (var i = 0; i <= 64; i += 8) {
      g.beginPath(); g.moveTo(i, 0); g.lineTo(i, 64); g.stroke();
      g.beginPath(); g.moveTo(0, i); g.lineTo(64, i); g.stroke();
    }
    var t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(6, 3);
    return t;
  }

  function makeGoal(dir, netTex) {
    var grp = new THREE.Group();
    var white = new THREE.MeshLambertMaterial({ color: 0xf2f2f2 });
    var postGeo = new THREE.CylinderGeometry(0.09, 0.09, 2.44, 6);
    [-3.66, 3.66].forEach(function (z) {
      var p = new THREE.Mesh(postGeo, white);
      p.position.set(0, 1.22, z); p.castShadow = true; grp.add(p);
    });
    var bar = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 7.5, 6), white);
    bar.rotation.x = Math.PI / 2; bar.position.set(0, 2.44, 0); grp.add(bar);
    var netMat = new THREE.MeshBasicMaterial({ map: netTex, transparent: true, side: THREE.DoubleSide, depthWrite: false });
    var back = new THREE.Mesh(new THREE.PlaneGeometry(7.32, 2.44), netMat);
    back.position.set(dir * 1.4, 1.22, 0); back.rotation.y = Math.PI / 2; grp.add(back);
    var top = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 7.32), netMat);
    top.rotation.x = -Math.PI / 2; top.rotation.z = Math.PI / 2; top.position.set(dir * 0.7, 2.44, 0); grp.add(top);
    [-3.66, 3.66].forEach(function (z) {
      var side = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 2.44), netMat);
      side.position.set(dir * 0.7, 1.22, z); grp.add(side);
    });
    grp.position.set(dir * 34, 0, 0);
    return grp;
  }

  function buildCrowd(scene) {
    var geo = new THREE.BoxGeometry(0.55, 0.8, 0.4);
    var mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    var spots = [];
    // One crowd row per stand tier, standing exactly on that tier's top face
    // (tier boxes: centre 0.95 + tier*1.9, height 1.9 -> top = 1.9 + tier*1.9;
    // crowd box is 0.8 tall, so its centre sits 0.4 above the top).
    function stand(axis, sign) {
      for (var tier = 0; tier < 3; tier++) {
        var y = 2.3 + tier * 1.9;
        var off = (axis === 'z' ? 27.5 : 39.5) + tier * 2.4;
        var len = axis === 'z' ? 84 : 56;
        var count = Math.floor(len / 1.05);
        for (var i = 0; i < count; i++) {
          var t = -len / 2 + i * 1.05 + (Math.random() - 0.5) * 0.3;
          if (axis === 'z') spots.push({ x: t, y: y, z: sign * off });
          else spots.push({ x: sign * off, y: y, z: t });
        }
      }
    }
    stand('z', -1); stand('z', 1);
    stand('x', -1); stand('x', 1);
    crowd = new THREE.InstancedMesh(geo, mat, spots.length);
    crowd.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    var palette = [0xd94f4f, 0x4f7ad9, 0xf2e3c9, 0x53b06a, 0xe8b13c, 0x9a6ad9, 0xe8e8e8, 0x3c4656, 0x1256c9, 0xc9232e];
    var col = new THREE.Color();
    crowdDummy = new THREE.Object3D();
    for (var i = 0; i < spots.length; i++) {
      crowdBase.push(spots[i]);
      crowdPhase.push(Math.random() * Math.PI * 2);
      col.setHex(palette[(Math.random() * palette.length) | 0]);
      crowd.setColorAt(i, col);
      crowdDummy.position.set(spots[i].x, spots[i].y, spots[i].z);
      crowdDummy.updateMatrix();
      crowd.setMatrixAt(i, crowdDummy.matrix);
    }
    if (crowd.instanceColor) crowd.instanceColor.needsUpdate = true;
    scene.add(crowd);
  }

  function buildConfetti(scene) {
    var geo = new THREE.PlaneGeometry(0.22, 0.14);
    var mat = new THREE.MeshBasicMaterial({ side: THREE.DoubleSide });
    confetti = new THREE.InstancedMesh(geo, mat, 260);
    var col = new THREE.Color();
    var palette = [0xffd21f, 0xff5347, 0x4f7ad9, 0x53d769, 0xff9ff3, 0xffffff];
    for (var i = 0; i < 260; i++) {
      confettiData.push({
        x: 0, y: -10, z: 0, vx: 0, vy: 0, vz: 0,
        rx: Math.random() * 3, rz: Math.random() * 3, s: 0.6 + Math.random()
      });
      col.setHex(palette[i % palette.length]);
      confetti.setColorAt(i, col);
    }
    if (confetti.instanceColor) confetti.instanceColor.needsUpdate = true;
    confetti.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    scene.add(confetti);
  }

  function confettiBurst(x, z) {
    confettiLife = 4.2;
    for (var i = 0; i < confettiData.length; i++) {
      var p = confettiData[i];
      p.x = x + (Math.random() - 0.5) * 14;
      p.z = z + (Math.random() - 0.5) * 12;
      p.y = 9 + Math.random() * 5;
      p.vx = (Math.random() - 0.5) * 1.4;
      p.vy = -(1.2 + Math.random() * 1.6);
      p.vz = (Math.random() - 0.5) * 1.4;
    }
  }

  function build(scene) {
    // ground / apron
    var apron = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 100),
      new THREE.MeshLambertMaterial({ color: 0x2c7a33 })
    );
    apron.rotation.x = -Math.PI / 2; apron.position.y = -0.03; apron.receiveShadow = true;
    scene.add(apron);

    var pitch = new THREE.Mesh(
      new THREE.PlaneGeometry(76, 52),
      new THREE.MeshLambertMaterial({ map: grassTexture() })
    );
    pitch.rotation.x = -Math.PI / 2; pitch.receiveShadow = true;
    scene.add(pitch);

    var netTex = netTexture();
    scene.add(makeGoal(1, netTex));
    scene.add(makeGoal(-1, netTex));

    // stands: simple tiered boxes
    var standMat = new THREE.MeshLambertMaterial({ color: 0x27334d });
    var standMat2 = new THREE.MeshLambertMaterial({ color: 0x1b2740 });
    function standBox(w, h, d, x, y, z, m) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m || standMat);
      b.position.set(x, y, z); scene.add(b);
    }
    for (var t = 0; t < 3; t++) {
      standBox(88, 1.9, 2.2, 0, 0.95 + t * 1.9, -(27.5 + t * 2.4), t % 2 ? standMat2 : standMat);
      standBox(88, 1.9, 2.2, 0, 0.95 + t * 1.9, (27.5 + t * 2.4), t % 2 ? standMat : standMat2);
      standBox(2.2, 1.9, 58, -(39.5 + t * 2.4), 0.95 + t * 1.9, 0, t % 2 ? standMat : standMat2);
      standBox(2.2, 1.9, 58, (39.5 + t * 2.4), 0.95 + t * 1.9, 0, t % 2 ? standMat2 : standMat);
    }
    // roof strips
    standBox(90, 0.4, 10, 0, 8.6, -31, standMat2);
    standBox(90, 0.4, 10, 0, 8.6, 31, standMat2);

    // floodlight pylons
    var poleMat = new THREE.MeshLambertMaterial({ color: 0x555f6e });
    var lampMat = new THREE.MeshBasicMaterial({ color: 0xfff6c9 });
    [[-42, -30], [42, -30], [-42, 30], [42, 30]].forEach(function (xz) {
      var pole = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.24, 13, 5), poleMat);
      pole.position.set(xz[0], 6.5, xz[1]); scene.add(pole);
      var head = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.3, 0.3), lampMat);
      head.position.set(xz[0], 13.2, xz[1]);
      head.lookAt(0, 0, 0); scene.add(head);
    });

    // ad boards (PES vibe)
    var boardCols = [0x1256c9, 0xffb400, 0xe8e8e8, 0xc9232e];
    for (var b = 0; b < 8; b++) {
      var bd = new THREE.Mesh(new THREE.BoxGeometry(9, 1, 0.2),
        new THREE.MeshLambertMaterial({ color: boardCols[b % 4] }));
      bd.position.set(-31.5 + b * 9, 0.5, -24.6); scene.add(bd);
      var bd2 = bd.clone(); bd2.position.z = 24.6; scene.add(bd2);
    }

    buildCrowd(scene);
    buildConfetti(scene);
  }

  function update(dt, t) {
    // crowd bounce; amplitude grows with excitement
    excitement = Math.max(0, excitement - dt * 0.25);
    var amp = 0.1 + excitement * 0.55;
    var sp = 3 + excitement * 5;
    for (var i = 0; i < crowdBase.length; i++) {
      var b = crowdBase[i];
      crowdDummy.position.set(b.x, b.y + Math.abs(Math.sin(t * sp + crowdPhase[i])) * amp, b.z);
      crowdDummy.rotation.set(0, 0, 0);
      crowdDummy.updateMatrix();
      crowd.setMatrixAt(i, crowdDummy.matrix);
    }
    crowd.instanceMatrix.needsUpdate = true;

    if (confettiLife > 0) {
      confettiLife -= dt;
      for (var j = 0; j < confettiData.length; j++) {
        var p = confettiData[j];
        p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(t * 3 + j) * dt * 0.7; p.z += p.vz * dt;
        if (p.y < 0.1) p.y = 0.1;
        crowdDummy.position.set(p.x, p.y, p.z);
        crowdDummy.rotation.set(p.rx + t * 2, 0, p.rz + t * 1.6);
        crowdDummy.scale.setScalar(p.s);
        crowdDummy.updateMatrix();
        confetti.setMatrixAt(j, crowdDummy.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
      crowdDummy.scale.setScalar(1);
    }
  }

  function erupt() { excitement = 1; }

  return {
    build: build, update: update, erupt: erupt, confettiBurst: confettiBurst,
    FIELD_L: FIELD_L, FIELD_W: FIELD_W
  };
})();
