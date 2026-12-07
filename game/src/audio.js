// audio.js — every sound is synthesised live with WebAudio: no audio files, no
// network. Kick thump, tackle thud, referee whistle, UI clicks and a crowd that
// swells into a cheer when the ball crosses the line.

export class SoundBank {
  constructor() {
    this.ctx = null;
    this.muted = false;
    this.crowdGain = null;
    this.crowdSrc = null;
  }

  // Must be called from a user gesture at least once; browsers block audio before it.
  unlock() {
    if (this.ctx) {
      if (this.ctx.state === 'suspended') void this.ctx.resume();
      return;
    }
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      this.ctx = new AC();
      this.startCrowdBed();
    } catch {
      this.ctx = null;
    }
  }

  toggleMute() {
    this.muted = !this.muted;
    if (this.crowdGain) this.crowdGain.gain.value = this.muted ? 0 : 0.05;
    return this.muted;
  }

  // A looped, filtered noise bed: the murmur of the crowd, always under the game.
  startCrowdBed() {
    const ctx = this.ctx;
    const len = ctx.sampleRate * 2;
    const buf = ctx.createBuffer(1, len, ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) data[i] = Math.random() * 2 - 1;
    const src = ctx.createBufferSource();
    src.buffer = buf;
    src.loop = true;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 480;
    filter.Q.value = 0.6;
    const gain = ctx.createGain();
    gain.gain.value = this.muted ? 0 : 0.05;
    src.connect(filter).connect(gain).connect(ctx.destination);
    src.start();
    this.crowdSrc = src;
    this.crowdGain = gain;
  }

  // The crowd erupts: the bed swells, then settles back to a murmur.
  goalCheer() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    this.crowdGain.gain.cancelScheduledValues(t);
    this.crowdGain.gain.setValueAtTime(this.crowdGain.gain.value, t);
    this.crowdGain.gain.linearRampToValueAtTime(0.5, t + 0.25);
    this.crowdGain.gain.exponentialRampToValueAtTime(0.06, t + 3.2);
    // A rising whistle of delight: two detuned triangles gliding up.
    for (const [f0, f1] of [[620, 940], [740, 1180]]) {
      const o = this.ctx.createOscillator();
      o.type = 'triangle';
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(f1, t + 0.9);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.12, t + 0.15);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 1.4);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 1.5);
    }
  }

  // Boot on ball: a low sine thump, harder with more power.
  kick(power) {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'sine';
    o.frequency.setValueAtTime(150 + power * 60, t);
    o.frequency.exponentialRampToValueAtTime(48, t + 0.12);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.25 + power * 0.45, t + 0.01);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.16);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.18);
  }

  // Shoulder contact: a short filtered noise thud.
  thud() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const len = Math.floor(this.ctx.sampleRate * 0.09);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const d = buf.getChannelData(0);
    for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const f = this.ctx.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = 320;
    const g = this.ctx.createGain();
    g.gain.value = 0.5;
    src.connect(f).connect(g).connect(this.ctx.destination);
    src.start(t);
  }

  // Referee whistle: `blasts` short peeps (1 = restart, 3 = full-time).
  whistle(blasts) {
    if (!this.ctx || this.muted) return;
    const t0 = this.ctx.currentTime;
    for (let b = 0; b < blasts; b++) {
      const t = t0 + b * 0.32;
      const o = this.ctx.createOscillator();
      o.type = 'square';
      o.frequency.setValueAtTime(2350, t);
      o.frequency.setValueAtTime(2150, t + 0.08);
      o.frequency.setValueAtTime(2350, t + 0.16);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.09, t + 0.02);
      g.gain.setValueAtTime(0.09, t + 0.22);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.28);
      o.connect(g).connect(this.ctx.destination);
      o.start(t);
      o.stop(t + 0.3);
    }
  }

  click() {
    if (!this.ctx || this.muted) return;
    const t = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    o.type = 'triangle';
    o.frequency.value = 880;
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.12, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.07);
    o.connect(g).connect(this.ctx.destination);
    o.start(t);
    o.stop(t + 0.08);
  }
}
