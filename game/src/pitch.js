// pitch.js — PS1-style low-poly stadium: gradient-shaded striped pitch with
// painted lines, goals with nets, tiered stands, a PES-style crowd of ~800
// individual little people (instanced heads + torsos, a cheering subset with
// raised arms), floodlights, and a confetti system for goal celebrations.
window.SG = window.SG || {};

SG.Pitch = (function () {
  var FIELD_L = 68, FIELD_W = 44; // playing surface, metres (x by z)
  var fans = [], headMesh = null, torsoMesh = null, cheerMesh = null, fanDummy = null;
  var confetti = null, confettiData = [], confettiLife = 0, confettiDummy = null;
  var excitement = 0; // 0 idle .. 1 erupting

  // ---------- textures ----------
  function grassTexture() {
    var cw = 2048, ch = 1384;
    var c = document.createElement('canvas'); c.width = cw; c.height = ch;
    var g = c.getContext('2d');
    var px = cw / 76, pz = ch / 52; // plane is 76 x 52, field centred
    function X(x) { return (x + 38) * px; }
    function Z(z) { return (z + 26) * pz; }
    // mowing stripes along x — deep natural greens, only a whisper of tonal
    // difference between bands (real turf, not candy stripes)
    for (var i = 0; i < 19; i++) {
      g.fillStyle = i % 2 ? '#3c6d30' : '#426f34';
      g.fillRect(Math.floor(i * 4 * px), 0, Math.ceil(4 * px) + 1, ch);
    }
    // faint cross-cut, barely there
    g.fillStyle = 'rgba(255,255,255,0.028)';
    for (var j = 0; j < 13; j += 2) g.fillRect(0, j * 4 * pz, cw, 4 * pz);
    // large soft mottling — patches of slightly different hue so the surface
    // never reads as one flat synthetic green
    var blobCols = ['rgba(96,124,52,0.10)', 'rgba(52,92,44,0.10)', 'rgba(120,128,66,0.07)', 'rgba(44,80,52,0.09)'];
    for (var b = 0; b < 90; b++) {
      var bx = Math.random() * cw, by = Math.random() * ch, br = 90 + Math.random() * 260;
      var bg2 = g.createRadialGradient(bx, by, 0, bx, by, br);
      bg2.addColorStop(0, blobCols[(Math.random() * blobCols.length) | 0]);
      bg2.addColorStop(1, 'rgba(0,0,0,0)');
      g.fillStyle = bg2; g.fillRect(bx - br, by - br, br * 2, br * 2);
    }
    // fine blade grain at a much smaller scale: 1px flecks + tiny strokes
    for (var n = 0; n < 15000; n++) {
      var r = Math.random();
      g.fillStyle = r < 0.42 ? 'rgba(24,48,18,0.16)' : (r < 0.78 ? 'rgba(88,128,62,0.13)' : 'rgba(140,168,102,0.10)');
      g.fillRect(Math.random() * cw, Math.random() * ch, 1.4, 1.4);
    }
    for (var s2 = 0; s2 < 5000; s2++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(30,58,22,0.12)' : 'rgba(110,150,80,0.10)';
      g.fillRect(Math.random() * cw, Math.random() * ch, 1.2, 2.6 + Math.random() * 1.6);
    }
    // wear: scuffed, desaturated olive patches where play concentrates
    function wear(x, z, rad, a) {
      g.save(); g.translate(X(x), Z(z));
      var wg = g.createRadialGradient(0, 0, 0, 0, 0, rad * px);
      wg.addColorStop(0, 'rgba(126,116,70,' + a + ')');
      wg.addColorStop(0.7, 'rgba(110,104,64,' + (a * 0.5) + ')');
      wg.addColorStop(1, 'rgba(110,104,64,0)');
      g.fillStyle = wg;
      g.beginPath(); g.arc(0, 0, rad * px, 0, Math.PI * 2); g.fill();
      g.restore();
    }
    wear(0, 0, 7.5, 0.13);            // centre circle
    wear(-28, 0, 6.5, 0.11); wear(28, 0, 6.5, 0.11);   // penalty boxes
    wear(-33, 0, 3.4, 0.15); wear(33, 0, 3.4, 0.15);   // goal mouths
    wear(-26, 0, 2.0, 0.10); wear(26, 0, 2.0, 0.10);   // penalty spots
    // gentle light falloff: bright centre, shaded edges
    var rg = g.createRadialGradient(cw / 2, ch / 2, ch * 0.3, cw / 2, ch / 2, cw * 0.62);
    rg.addColorStop(0, 'rgba(255,255,235,0.05)');
    rg.addColorStop(0.6, 'rgba(0,0,0,0)');
    rg.addColorStop(1, 'rgba(6,26,8,0.20)');
    g.fillStyle = rg; g.fillRect(0, 0, cw, ch);
    // lines sit ON the grass: soft dark underlay, then slightly grey off-white
    function lines(off, style, w) {
      g.strokeStyle = style; g.fillStyle = style; g.lineWidth = w;
      g.save(); g.translate(off, off);
      g.strokeRect(X(-34), Z(-22), 68 * px, 44 * pz);
      g.beginPath(); g.moveTo(X(0), Z(-22)); g.lineTo(X(0), Z(22)); g.stroke();
      g.beginPath(); g.arc(X(0), Z(0), 6.5 * px, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(X(0), Z(0), 8, 0, Math.PI * 2); g.fill();
      [-1, 1].forEach(function (s) {
        var gx = s * 34;
        g.strokeRect(Math.min(X(gx), X(gx - s * 12)), Z(-13), 12 * px, 26 * pz);
        g.strokeRect(Math.min(X(gx), X(gx - s * 4.5)), Z(-7), 4.5 * px, 14 * pz);
        g.beginPath(); g.arc(X(gx - s * 8), Z(0), 8, 0, Math.PI * 2); g.fill();
      });
      g.restore();
    }
    lines(3, 'rgba(16,34,12,0.16)', 9);
    lines(0, 'rgba(238,240,230,0.95)', 5.5);
    // a whisper of grain over the paint too, so the lines share the surface
    for (var q = 0; q < 2600; q++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(40,70,30,0.05)' : 'rgba(255,255,255,0.04)';
      g.fillRect(Math.random() * cw, Math.random() * ch, 1.4, 1.4);
    }
    var tex = new THREE.CanvasTexture(c);
    tex.magFilter = THREE.LinearFilter;
    tex.anisotropy = 8;
    return tex;
  }

  function apronTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 256;
    var g = c.getContext('2d');
    var rg = g.createRadialGradient(128, 128, 30, 128, 128, 180);
    rg.addColorStop(0, '#3a632e');
    rg.addColorStop(0.55, '#2f5527');
    rg.addColorStop(1, '#1d3a1a');
    g.fillStyle = rg; g.fillRect(0, 0, 256, 256);
    for (var i = 0; i < 2600; i++) {
      g.fillStyle = Math.random() < 0.5 ? 'rgba(20,42,14,0.14)' : 'rgba(104,140,76,0.10)';
      g.fillRect(Math.random() * 256, Math.random() * 256, 1.4, 1.4);
    }
    return new THREE.CanvasTexture(c);
  }

  function standTexture(top, bottom) {
    var c = document.createElement('canvas'); c.width = 32; c.height = 128;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 128);
    grad.addColorStop(0, top); grad.addColorStop(1, bottom);
    g.fillStyle = grad; g.fillRect(0, 0, 32, 128);
    return new THREE.CanvasTexture(c);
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

  // ---------- goals ----------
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

  // ---------- crowd: individual little people, instanced ----------
  // Merge simple geometries (with transforms) into one BufferGeometry so a
  // "cheering fan" (torso + both arms raised) is a single instanced draw.
  function mergeParts(parts) {
    var pos = [], nor = [], uv = [];
    var v = new THREE.Vector3(), nrm = new THREE.Vector3();
    parts.forEach(function (p) {
      var geo = p.geo.index ? p.geo.toNonIndexed() : p.geo;
      var m = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(p.rx || 0, p.ry || 0, p.rz || 0));
      m.setPosition(p.x || 0, p.y || 0, p.z || 0);
      var nm = new THREE.Matrix3().getNormalMatrix(m);
      var pa = geo.attributes.position.array, na = geo.attributes.normal.array;
      var ua = geo.attributes.uv ? geo.attributes.uv.array : null;
      for (var i = 0; i < pa.length; i += 3) {
        v.fromArray(pa, i).applyMatrix4(m); pos.push(v.x, v.y, v.z);
        nrm.fromArray(na, i).applyMatrix3(nm).normalize(); nor.push(nrm.x, nrm.y, nrm.z);
        uv.push(ua ? ua[(i / 3) * 2] : 0, ua ? ua[(i / 3) * 2 + 1] : 0);
      }
    });
    var out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    out.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    out.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    return out;
  }

  function buildCrowd(scene) {
    // one fan per spot, standing on a stand tier (tier top = 1.9 + tier*1.9)
    var spots = [];
    function stand(axis, sign) {
      for (var tier = 0; tier < 3; tier++) {
        var feet = 1.9 + tier * 1.9;
        var off = (axis === 'z' ? 27.5 : 39.5) + tier * 2.4;
        var len = axis === 'z' ? 84 : 56;
        var count = Math.floor(len / 1.05);
        for (var i = 0; i < count; i++) {
          var t = -len / 2 + i * 1.05 + (Math.random() - 0.5) * 0.3;
          if (Math.random() < 0.12) continue; // gaps in the crowd read as real
          if (axis === 'z') spots.push({ x: t, feet: feet, z: sign * off, rot: sign < 0 ? 0 : Math.PI });
          else spots.push({ x: sign * off, feet: feet, z: t, rot: sign < 0 ? Math.PI / 2 : -Math.PI / 2 });
        }
      }
    }
    stand('z', -1); stand('z', 1);
    stand('x', -1); stand('x', 1);

    var shirtPal = [0xd94f4f, 0x4f7ad9, 0xf2e3c9, 0x53b06a, 0xe8b13c, 0x9a6ad9, 0xe8e8e8, 0x3c4656, 0x1256c9, 0xc9232e, 0xf4f4f6, 0x22262e, 0xff8c42, 0x3fb6b2];
    var skinPal = [0xf2c79b, 0xc98d5f, 0x8a5a33, 0xf7d7ae, 0x6e4525];
    var col = new THREE.Color();

    var torsoGeo = new THREE.CylinderGeometry(0.19, 0.27, 0.62, 5);
    var armGeo = new THREE.BoxGeometry(0.09, 0.52, 0.09);
    var cheerGeo = mergeParts([
      { geo: torsoGeo, x: 0, y: 0, z: 0 },
      { geo: armGeo, x: -0.31, y: 0.42, z: 0, rz: 0.55 },
      { geo: armGeo, x: 0.31, y: 0.42, z: 0, rz: -0.55 }
    ]);
    var headGeo = new THREE.SphereGeometry(0.155, 6, 5);

    var cheerCount = 0, plainCount = 0;
    spots.forEach(function (s) {
      var cheer = Math.random() < 0.32;
      fans.push({
        x: s.x, z: s.z, feet: s.feet, rot: s.rot + (Math.random() - 0.5) * 0.3,
        phase: Math.random() * Math.PI * 2, scale: 0.92 + Math.random() * 0.16,
        cheer: cheer, ti: cheer ? cheerCount++ : plainCount++
      });
    });

    var mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    headMesh = new THREE.InstancedMesh(headGeo, mat, fans.length);
    torsoMesh = new THREE.InstancedMesh(torsoGeo, mat.clone(), Math.max(1, plainCount));
    cheerMesh = new THREE.InstancedMesh(cheerGeo, mat.clone(), Math.max(1, cheerCount));
    [headMesh, torsoMesh, cheerMesh].forEach(function (mm) {
      mm.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      scene.add(mm);
    });
    fanDummy = new THREE.Object3D();
    fans.forEach(function (f, i) {
      col.setHex(skinPal[(Math.random() * skinPal.length) | 0]);
      headMesh.setColorAt(i, col);
      col.setHex(shirtPal[(Math.random() * shirtPal.length) | 0]);
      (f.cheer ? cheerMesh : torsoMesh).setColorAt(f.ti, col);
      // initial matrices (update() refreshes every frame anyway)
      fanDummy.position.set(f.x, f.feet + 0.31 * f.scale, f.z);
      fanDummy.rotation.set(0, f.rot, 0);
      fanDummy.scale.setScalar(f.scale);
      fanDummy.updateMatrix();
      (f.cheer ? cheerMesh : torsoMesh).setMatrixAt(f.ti, fanDummy.matrix);
      fanDummy.position.y = f.feet + 0.79 * f.scale;
      fanDummy.updateMatrix();
      headMesh.setMatrixAt(i, fanDummy.matrix);
    });
    [headMesh, torsoMesh, cheerMesh].forEach(function (mm) {
      if (mm.instanceColor) mm.instanceColor.needsUpdate = true;
    });
  }

  // ---------- confetti ----------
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
    confettiDummy = new THREE.Object3D();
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

  // ---------- sponsor boards: fictional brands, LED-style ----------
  // Invented commercial-style brands drawn as bold text + a simple shape
  // mark on a gradient panel. Two texture sets cycle like real LED boards.
  var SPONSORS = [
    { name: 'VOLT COLA', tag: 'TASTE THE CHARGE', bg: ['#23233d', '#0d0d18'], fg: '#ffd21f', accent: '#ffd21f', mark: 'bolt' },
    { name: 'AERONOVA', tag: 'FLY FURTHER', bg: ['#0f5e9e', '#083a66'], fg: '#ffffff', accent: '#7fd4ff', mark: 'arc' },
    { name: 'TURBOMIE', tag: 'INSTANT NOODLES', bg: ['#d63c14', '#8f1d08'], fg: '#fff3d6', accent: '#ffb400', mark: 'cup' },
    { name: 'NEXBYTE', tag: 'POWER YOUR PLAY', bg: ['#182238', '#0a0f1a'], fg: '#e8f6ff', accent: '#22d3ee', mark: 'chip' },
    { name: 'GRIPMAX', tag: 'TYRES THAT GRIP', bg: ['#2b2f36', '#14161a'], fg: '#f2f2f2', accent: '#ff5347', mark: 'ring' },
    { name: 'ZESTA', tag: 'NATURAL ENERGY', bg: ['#1d7a3a', '#0f4d24'], fg: '#eaffea', accent: '#a3e635', mark: 'leaf' },
    { name: 'ORBITA BANK', tag: 'BANKING WITHOUT BORDERS', bg: ['#4c1d95', '#2a0a57'], fg: '#f3e8ff', accent: '#c084fc', mark: 'orbit' },
    { name: 'SOLARA', tag: 'CATCH THE SUN', bg: ['#0e7490', '#083f52'], fg: '#fef9c3', accent: '#facc15', mark: 'sun' },
    { name: 'PULSE', tag: 'SPORTSWEAR', bg: ['#9d1150', '#5c0a30'], fg: '#ffffff', accent: '#ff7ab8', mark: 'pulse' },
    { name: 'STARLUX', tag: 'SLEEP LIKE A STAR', bg: ['#123a6d', '#0a2142'], fg: '#ffffff', accent: '#ffd21f', mark: 'star' }
  ];
  var boardMats = [], boardTexSets = null, boardTimer = 0, boardSet = 0;

  function drawMark(g, kind, cx, cy, col) {
    g.fillStyle = col; g.strokeStyle = col; g.lineCap = 'round'; g.lineJoin = 'round';
    var i, a;
    if (kind === 'bolt') {
      g.beginPath();
      g.moveTo(cx + 4, cy - 17); g.lineTo(cx - 9, cy + 3); g.lineTo(cx - 1, cy + 3);
      g.lineTo(cx - 4, cy + 17); g.lineTo(cx + 10, cy - 4); g.lineTo(cx + 2, cy - 4);
      g.closePath(); g.fill();
    } else if (kind === 'ring') {
      g.lineWidth = 7; g.beginPath(); g.arc(cx, cy, 12, 0, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2); g.fill();
    } else if (kind === 'orbit') {
      g.beginPath(); g.arc(cx, cy, 8, 0, Math.PI * 2); g.fill();
      g.lineWidth = 3.5; g.beginPath(); g.ellipse(cx, cy, 17, 6.5, -0.5, 0, Math.PI * 2); g.stroke();
    } else if (kind === 'arc') {
      g.lineWidth = 6; g.beginPath(); g.arc(cx, cy + 8, 16, Math.PI * 1.15, Math.PI * 1.95); g.stroke();
      g.beginPath(); g.moveTo(cx + 13, cy - 6); g.lineTo(cx + 19, cy - 12); g.lineTo(cx + 20, cy - 3); g.closePath(); g.fill();
    } else if (kind === 'cup') {
      g.beginPath();
      g.moveTo(cx - 13, cy - 4); g.lineTo(cx + 13, cy - 4); g.lineTo(cx + 9, cy + 12); g.lineTo(cx - 9, cy + 12);
      g.closePath(); g.fill();
      g.lineWidth = 3; g.beginPath(); g.arc(cx, cy - 10, 4.5, Math.PI, Math.PI * 2); g.stroke();
      g.beginPath(); g.arc(cx + 6, cy - 10, 4.5, Math.PI, Math.PI * 2); g.stroke();
    } else if (kind === 'chip') {
      g.lineWidth = 4; g.strokeRect(cx - 10, cy - 10, 20, 20);
      g.beginPath(); g.arc(cx, cy, 3.5, 0, Math.PI * 2); g.fill();
      g.lineWidth = 3;
      [-7, 0, 7].forEach(function (o) {
        g.beginPath(); g.moveTo(cx + o, cy - 10); g.lineTo(cx + o, cy - 16); g.stroke();
        g.beginPath(); g.moveTo(cx + o, cy + 10); g.lineTo(cx + o, cy + 16); g.stroke();
      });
    } else if (kind === 'leaf') {
      g.save(); g.translate(cx, cy); g.rotate(-0.6);
      g.beginPath(); g.ellipse(0, 0, 8, 15, 0, 0, Math.PI * 2); g.fill();
      g.restore();
      g.lineWidth = 3; g.beginPath(); g.moveTo(cx - 6, cy + 14); g.quadraticCurveTo(cx, cy, cx + 7, cy - 13); g.stroke();
    } else if (kind === 'sun') {
      g.beginPath(); g.arc(cx, cy + 6, 11, Math.PI, Math.PI * 2); g.fill();
      g.lineWidth = 3.5;
      for (i = 0; i < 5; i++) {
        a = Math.PI + i * (Math.PI / 4);
        g.beginPath();
        g.moveTo(cx + Math.cos(a) * 15, cy + 6 + Math.sin(a) * 15);
        g.lineTo(cx + Math.cos(a) * 20, cy + 6 + Math.sin(a) * 20);
        g.stroke();
      }
    } else if (kind === 'pulse') {
      g.lineWidth = 4.5; g.beginPath();
      g.moveTo(cx - 18, cy); g.lineTo(cx - 7, cy); g.lineTo(cx - 3, cy - 12);
      g.lineTo(cx + 3, cy + 12); g.lineTo(cx + 7, cy); g.lineTo(cx + 18, cy);
      g.stroke();
    } else if (kind === 'star') {
      g.beginPath();
      for (i = 0; i < 10; i++) {
        a = -Math.PI / 2 + i * (Math.PI / 5);
        var rr = i % 2 ? 7 : 16;
        var sx = cx + Math.cos(a) * rr, sy = cy + Math.sin(a) * rr;
        if (i === 0) g.moveTo(sx, sy); else g.lineTo(sx, sy);
      }
      g.closePath(); g.fill();
    } else { // wave
      g.lineWidth = 4;
      for (i = 0; i < 3; i++) {
        g.beginPath();
        for (var x = -18; x <= 18; x += 3) {
          var y = cy - 9 + i * 9 + Math.sin((x + 18) / 36 * Math.PI * 2) * 3.5;
          if (x === -18) g.moveTo(cx + x, y); else g.lineTo(cx + x, y);
        }
        g.stroke();
      }
    }
  }

  function sponsorTexture(def, flip) {
    var c = document.createElement('canvas'); c.width = 512; c.height = 64;
    var g = c.getContext('2d');
    var grad = g.createLinearGradient(0, 0, 0, 64);
    grad.addColorStop(0, flip ? def.bg[1] : def.bg[0]);
    grad.addColorStop(1, flip ? def.bg[0] : def.bg[1]);
    g.fillStyle = grad; g.fillRect(0, 0, 512, 64);
    // LED sheen across the top of the panel
    var sheen = g.createLinearGradient(0, 0, 0, 20);
    sheen.addColorStop(0, 'rgba(255,255,255,0.22)'); sheen.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = sheen; g.fillRect(0, 0, 512, 20);
    drawMark(g, def.mark, 46, 32, def.accent);
    g.fillStyle = def.fg; g.textBaseline = 'middle';
    g.font = 'italic 900 33px Arial, Helvetica, sans-serif';
    g.fillText(def.name, 84, 25);
    g.globalAlpha = 0.85;
    g.font = '700 12.5px Arial, Helvetica, sans-serif';
    g.fillText(def.tag, 86, 47);
    g.globalAlpha = 1;
    var t = new THREE.CanvasTexture(c);
    t.anisotropy = 4;
    return t;
  }

  function buildBoards(scene) {
    var slots = 11;
    var setA = [], setB = [];
    for (var i = 0; i < slots; i++) {
      setA.push(sponsorTexture(SPONSORS[i % SPONSORS.length], false));
      setB.push(sponsorTexture(SPONSORS[(i + 4) % SPONSORS.length], true));
    }
    boardTexSets = [setA, setB];
    for (var m = 0; m < slots; m++) {
      boardMats.push(new THREE.MeshLambertMaterial({
        map: setA[m], emissive: 0x777777, emissiveMap: setA[m]
      }));
    }
    var geo = new THREE.BoxGeometry(9, 1, 0.2);
    for (var b = 0; b < 8; b++) {
      var bd = new THREE.Mesh(geo, boardMats[b]);
      bd.position.set(-31.5 + b * 9, 0.5, -24.6); scene.add(bd);
      var bd2 = new THREE.Mesh(geo, boardMats[b]);
      bd2.position.set(-31.5 + b * 9, 0.5, 24.6); bd2.rotation.y = Math.PI; scene.add(bd2);
    }
    // boards behind both goals too, like a real stadium bowl
    [-1, 1].forEach(function (s) {
      for (var e = 0; e < 3; e++) {
        var eb = new THREE.Mesh(geo, boardMats[8 + e]);
        eb.position.set(s * 37.8, 0.5, -9 + e * 9);
        eb.rotation.y = s > 0 ? -Math.PI / 2 : Math.PI / 2;
        scene.add(eb);
      }
    });
  }

  // ---------- build ----------
  function build(scene) {
    var apron = new THREE.Mesh(
      new THREE.PlaneGeometry(130, 100),
      new THREE.MeshLambertMaterial({ map: apronTexture() })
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

    // stands: tiered boxes with baked vertical-gradient textures, each tier
    // a step darker — the structure reads shaded, never flat.
    var tierMats = [
      new THREE.MeshLambertMaterial({ map: standTexture('#3a4c78', '#232f4f') }),
      new THREE.MeshLambertMaterial({ map: standTexture('#2f3f66', '#1b2742') }),
      new THREE.MeshLambertMaterial({ map: standTexture('#263354', '#141f36') })
    ];
    var roofMat = new THREE.MeshLambertMaterial({ map: standTexture('#46598a', '#232f4f') });
    var fasciaMat = new THREE.MeshLambertMaterial({ color: 0xffb400 });
    function standBox(w, h, d, x, y, z, m) {
      var b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
      b.position.set(x, y, z); scene.add(b);
    }
    for (var t = 0; t < 3; t++) {
      standBox(88, 1.9, 2.2, 0, 0.95 + t * 1.9, -(27.5 + t * 2.4), tierMats[t]);
      standBox(88, 1.9, 2.2, 0, 0.95 + t * 1.9, (27.5 + t * 2.4), tierMats[t]);
      standBox(2.2, 1.9, 58, -(39.5 + t * 2.4), 0.95 + t * 1.9, 0, tierMats[t]);
      standBox(2.2, 1.9, 58, (39.5 + t * 2.4), 0.95 + t * 1.9, 0, tierMats[t]);
    }
    // amber fascia strips along the top of the long stands + roofs
    standBox(88, 0.28, 0.3, 0, 5.85, -26.6, fasciaMat);
    standBox(88, 0.28, 0.3, 0, 5.85, 26.6, fasciaMat);
    standBox(90, 0.4, 10, 0, 8.6, -31, roofMat);
    standBox(90, 0.4, 10, 0, 8.6, 31, roofMat);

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

    buildBoards(scene);

    buildCrowd(scene);
    buildConfetti(scene);
  }

  // ---------- per-frame ----------
  function update(dt, t) {
    // LED sponsor boards cycle to the alternate set every ~14 s
    if (boardTexSets) {
      boardTimer += dt;
      if (boardTimer > 14) {
        boardTimer = 0; boardSet = 1 - boardSet;
        for (var bi = 0; bi < boardMats.length; bi++) {
          boardMats[bi].map = boardTexSets[boardSet][bi];
          boardMats[bi].emissiveMap = boardTexSets[boardSet][bi];
          boardMats[bi].needsUpdate = true;
        }
      }
    }
    // crowd bounce; amplitude and tempo grow with excitement
    excitement = Math.max(0, excitement - dt * 0.25);
    var amp = 0.07 + excitement * 0.5;
    var sp = 3 + excitement * 5;
    for (var i = 0; i < fans.length; i++) {
      var f = fans[i];
      var bounce = Math.abs(Math.sin(t * sp + f.phase)) * amp * (f.cheer ? 1.3 : 1);
      var sway = Math.sin(t * 1.7 + f.phase) * 0.05;
      fanDummy.position.set(f.x, f.feet + bounce + 0.31 * f.scale, f.z);
      fanDummy.rotation.set(0, f.rot + sway, 0);
      fanDummy.scale.setScalar(f.scale);
      fanDummy.updateMatrix();
      (f.cheer ? cheerMesh : torsoMesh).setMatrixAt(f.ti, fanDummy.matrix);
      fanDummy.position.y = f.feet + bounce + 0.79 * f.scale;
      fanDummy.updateMatrix();
      headMesh.setMatrixAt(i, fanDummy.matrix);
    }
    headMesh.instanceMatrix.needsUpdate = true;
    torsoMesh.instanceMatrix.needsUpdate = true;
    cheerMesh.instanceMatrix.needsUpdate = true;

    if (confettiLife > 0) {
      confettiLife -= dt;
      for (var j = 0; j < confettiData.length; j++) {
        var p = confettiData[j];
        p.y += p.vy * dt; p.x += p.vx * dt + Math.sin(t * 3 + j) * dt * 0.7; p.z += p.vz * dt;
        if (p.y < 0.1) p.y = 0.1;
        confettiDummy.position.set(p.x, p.y, p.z);
        confettiDummy.rotation.set(p.rx + t * 2, 0, p.rz + t * 1.6);
        confettiDummy.scale.setScalar(p.s);
        confettiDummy.updateMatrix();
        confetti.setMatrixAt(j, confettiDummy.matrix);
      }
      confetti.instanceMatrix.needsUpdate = true;
    }
  }

  function erupt() { excitement = 1; }

  return {
    build: build, update: update, erupt: erupt, confettiBurst: confettiBurst,
    FIELD_L: FIELD_L, FIELD_W: FIELD_W
  };
})();
