// ball.js — low-poly textured ball with roll/spin physics and simple gravity.
window.SG = window.SG || {};

SG.Ball = (function () {
  var R = 0.35;

  function ballTexture() {
    var c = document.createElement('canvas'); c.width = 128; c.height = 64;
    var g = c.getContext('2d');
    g.fillStyle = '#f5f5f2'; g.fillRect(0, 0, 128, 64);
    g.fillStyle = '#16181d';
    var spots = [[16, 16], [48, 40], [80, 12], [112, 38], [32, 56], [96, 58], [64, 26], [8, 44]];
    spots.forEach(function (s) {
      g.beginPath();
      for (var i = 0; i < 5; i++) {
        var a = (i / 5) * Math.PI * 2 - Math.PI / 2;
        var x = s[0] + Math.cos(a) * 7, y = s[1] + Math.sin(a) * 7;
        if (i === 0) g.moveTo(x, y); else g.lineTo(x, y);
      }
      g.closePath(); g.fill();
    });
    return new THREE.CanvasTexture(c);
  }

  function create(scene) {
    var mesh = new THREE.Mesh(
      new THREE.SphereGeometry(R, 10, 8),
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
