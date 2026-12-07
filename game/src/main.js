// main.js — renderer/scene bootstrap, PES broadcast camera, main loop,
// FPS + error reporting hooks used by the headless verification runs.
(function () {
  var params = new URLSearchParams(window.location.search);
  var demo = params.get('demo');

  var renderer, scene, camera, clock;

  function init() {
    renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    document.getElementById('game').appendChild(renderer.domElement);

    scene = new THREE.Scene();
    scene.background = new THREE.Color(0x87b5e0);
    scene.fog = new THREE.Fog(0x87b5e0, 95, 175);

    camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 400);
    camera.position.set(0, 26, 38);

    var hemi = new THREE.HemisphereLight(0xd6ecff, 0x2c7a33, 0.8);
    scene.add(hemi);
    var sun = new THREE.DirectionalLight(0xfff2d8, 0.95);
    sun.position.set(28, 42, 18);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.left = -52; sun.shadow.camera.right = 52;
    sun.shadow.camera.top = 42; sun.shadow.camera.bottom = -42;
    sun.shadow.camera.near = 5; sun.shadow.camera.far = 130;
    scene.add(sun);

    SG.Pitch.build(scene);
    SG.HUD.init();
    SG.Match.init(scene);

    document.getElementById('btn-start').addEventListener('click', function () {
      SG.Audio.init(); SG.Audio.uiClick(); SG.Match.startMatch();
    });
    document.getElementById('btn-again').addEventListener('click', function () {
      SG.HUD.hideOverlay('fulltime'); SG.Match.startMatch();
    });
    document.getElementById('btn-subs-open').addEventListener('click', function () {
      SG.Match.openSubs();
    });
    window.addEventListener('resize', function () {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });

    if (demo) SG.Match.demo(demo);

    clock = new THREE.Clock();
    animate();
  }

  var frames = 0, ftime = 0;
  function animate() {
    requestAnimationFrame(animate);
    var dt = Math.min(clock.getDelta(), 0.05);
    var t = clock.elapsedTime;

    SG.Match.update(dt);
    SG.Pitch.update(dt, t);

    // PES broadcast camera: side-on, elevated, tracks the ball with a lag
    var bx = SG.Match.ball ? SG.Match.ball.pos.x : 0;
    var tx = Math.max(-17, Math.min(17, bx * 0.62));
    camera.position.x += (tx - camera.position.x) * Math.min(1, dt * 2.2);
    camera.position.y = 26;
    camera.position.z = 38;
    camera.lookAt(camera.position.x * 1.1, 0, -2);

    renderer.render(scene, camera);

    frames++; ftime += dt;
    if (ftime >= 2) {
      var fps = Math.round(frames / ftime);
      window.__fps = fps;
      var fe = document.getElementById('fps');
      if (fe) fe.textContent = 'FPS:' + fps;
      var ee = document.getElementById('errlog');
      if (ee) ee.textContent = 'ERRORS:' + JSON.stringify(window.__errors);
      frames = 0; ftime = 0;
    }
  }

  try {
    init();
  } catch (err) {
    window.__errors.push('init: ' + (err && err.message));
    var ee = document.getElementById('errlog');
    if (ee) ee.textContent = 'ERRORS:' + JSON.stringify(window.__errors);
    throw err;
  }
})();
