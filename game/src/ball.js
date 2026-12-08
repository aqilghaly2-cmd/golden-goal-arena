// ball.js — low-poly textured ball with roll/spin physics and simple gravity.
window.SG = window.SG || {};

SG.Ball = (function () {
  // Real proportion: a football is ~22 cm across against a ~175 cm player,
  // i.e. a diameter of ~1/8 of player height. Our footballers stand ~2.05
  // units tall, so R = 0.13 (diameter 0.26). All match interaction ranges
  // (capture, keeper reach, goal-mouth) are absolute distances and stay valid.
  var R = 0.13;

  function ballTexture() {
    var c = document.createElement('canvas'); c.width = 256; c.height = 128;
    var g = c.getContext('2d');
    // subtle vertical shading on the leather so the ball never reads flat
    var base = g.createLinearGradient(0, 0, 0, 128);
    base.addColorStop(0, '#ffffff'); base.addColorStop(0.55, '#f4f4f0'); base.addColorStop(1, '#d8d8d0');
    g.fillStyle = base; g.fillRect(0, 0, 256, 128);
    // panel seams — drawn stronger so the small ball still reads at distance
    g.strokeStyle = 'rgba(52,56,64,0.55)'; g.lineWidth = 1.6;
    for (var sx = 0; sx <= 256; sx += 32) { g.beginPath(); g.moveTo(sx, 0); g.lineTo(sx, 128); g.stroke(); }
    for (var sy = 0; sy <= 128; sy += 32) { g.beginPath(); g.moveTo(0, sy); g.lineTo(256, sy); g.stroke(); }
    // pentagons with a radial shade (lit centre, near-black rim for contrast)
    var spots = [[24, 28], [88, 76], [152, 22], [216, 70], [56, 112], [120, 44], [184, 108], [248, 20], [8, 84], [152, 84]];
    spots.forEach(function (s) {
      var pg = g.createRadialGradient(s[0] - 2, s[1] - 2, 1, s[0], s[1], 13);
      pg.addColorStop(0, '#2b3038'); pg.addColorStop(1, '#05070a');
      g.fillStyle = pg;
      g.beginPath();
      for (var i = 0; i < 5; i++) {
        var a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        var x = s[0] + Math.cos(a) * 11, y = s[1] + Math.sin(a) * 11;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill();
    });
    var tex = new THREE.CanvasTexture(c);
    tex.anisotropy = 4;
    return tex;
  }

  function create(scene) {
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(R, 18, 12),
      new THREE.MeshLambertMaterial({ map: ballTexture() })
    );
    mesh.castShadow = true;
    mesh.position.set(0, R, 0);
    scene.add(mesh);

    var vel = new THREE.Vector3();
    var axis = new THREE.Vector3();
    var up = new THREE.Vector3(0, 1, 0);

    return {
      mesh: mesh, vel: vel, R: R,
      get pos() { return mesh.position; },
      place: function (x, z, y) {
        mesh.position.set(x, y !== undefined ? y : R, z);
        vel.set(0, 0, 0);
      },
      kick: function (dir, power, loft) {
        vel.copy(dir).setY(0).normalize().multiplyScalar(power);
        vel.y = (loft || 0) * power * 0.32;
        SG.Audio.kick(Math.min(1, power / 26));
      },
      speed2D: function () { return Math.hypot(vel.x, vel.z); },
      update: function (dt) {
        if (vel.lengthSq() < 0.0001 && mesh.position.y <= R + 0.001) return;
        mesh.position.addScaledVector(vel, dt);
        if (mesh.position.y > R + 0.01 || vel.y !== 0) {
          vel.y -= 24 * dt;
          if (mesh.position.y < R) {
            mesh.position.y = R;
            vel.y = Math.abs(vel.y) > 1.6 ? -vel.y * 0.45 : 0;
            if (vel.y !== 0) SG.Audio.bounce();
          }
        } else {
          var f = Math.max(0, 1 - 1.5 * dt);
          vel.x *= f; vel.z *= f;
          if (Math.hypot(vel.x, vel.z) < 0.06) { vel.x = 0; vel.z = 0; }
        }
        var sp = Math.hypot(vel.x, vel.z);
        if (sp > 0.01) {
          axis.set(vel.z, 0, -vel.x).normalize();
          mesh.rotateOnWorldAxis(axis, (sp * dt) / R);
        }
      }
    };
  }

  return { create: create };
})();
