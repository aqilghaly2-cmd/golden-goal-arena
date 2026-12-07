// controls.js — keyboard + mouse: WASD/arrows to run, Shift to sprint, Z to pass,
// X (hold) to charge a shot, C to shoulder-press, mouse to aim, click to pass,
// M to mute, Enter to kick off, P to pause. No input is read before the first gesture,
// which is also when the synth audio context is allowed to start.

export class Controls {
  constructor(canvas) {
    this.keys = new Set();
    this.mouse = { x: 0, y: 0, down: false };
    this.pressed = new Set(); // edge-triggered keys, consumed once per frame
    this.shotCharge = 0;      // 0..1 while the shot key is held
    this.shotCharging = false;
    this.shotReleased = false; // set on the frame the shot key is let go
    this.canvas = canvas;
    this.attach(canvas);
  }

  attach(canvas) {
    window.addEventListener('keydown', (e) => {
      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
      if (!e.repeat) this.pressed.add(e.key.toLowerCase());
      this.keys.add(e.key.toLowerCase());
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => { this.keys.clear(); this.shotCharge = 0; this.shotCharging = false; });
    canvas.addEventListener('mousemove', (e) => {
      const r = canvas.getBoundingClientRect();
      this.mouse.x = ((e.clientX - r.left) / r.width) * canvas.width;
      this.mouse.y = ((e.clientY - r.top) / r.height) * canvas.height;
    });
    canvas.addEventListener('mousedown', (e) => {
      this.mouse.down = true;
      if (e.button === 0) this.pressed.add('mouseclick');
    });
    window.addEventListener('mouseup', () => { this.mouse.down = false; });
    canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  }

  moveVector() {
    let x = 0, y = 0;
    if (this.keys.has('a') || this.keys.has('arrowleft')) x -= 1;
    if (this.keys.has('d') || this.keys.has('arrowright')) x += 1;
    if (this.keys.has('w') || this.keys.has('arrowup')) y -= 1;
    if (this.keys.has('s') || this.keys.has('arrowdown')) y += 1;
    if (x === 0 && y === 0) return null;
    const d = Math.hypot(x, y);
    return { x: x / d, y: y / d };
  }

  get sprint() { return this.keys.has('shift'); }

  wasPressed(key) { return this.pressed.has(key.toLowerCase()); }

  // Aim: the mouse position when it has moved over the canvas, else the player's
  // facing direction. Returns a point in pitch space to aim passes/shots at.
  aimPoint(from) {
    if (this.mouse.x !== 0 || this.mouse.y !== 0) return { x: this.mouse.x, y: this.mouse.y };
    return { x: from.x + Math.cos(from.face) * 120, y: from.y + Math.sin(from.face) * 120 };
  }

  // Call once per frame: advances the shot charge while X is held; on release the
  // charge is kept for one frame so the game can fire the shot, then cleared.
  updateShotCharge(dt) {
    if (this.keys.has('x')) {
      this.shotCharging = true;
      this.shotReleased = false;
      this.shotCharge = Math.min(1, this.shotCharge + dt * 1.15);
    } else if (this.shotCharging) {
      this.shotCharging = false;
      this.shotReleased = true; // charge value survives until the game consumes it
    } else {
      this.shotCharge = 0;
      this.shotReleased = false;
    }
  }

  endFrame() { this.pressed.clear(); this.shotReleased = false; }
}
