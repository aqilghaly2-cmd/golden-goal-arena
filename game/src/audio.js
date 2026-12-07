// audio.js — WebAudio synthesized SFX: whistle, kick, crowd bed, goal cheer.
// Everything is generated in code; no audio files, no network.
window.SG = window.SG || {};

SG.Audio = (function () {
  var ctx = null, master = null, crowdGain = null;

  function init() {
    if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
    try {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return;
      ctx = new AC();
    } catch (e) { return; }
    master = ctx.createGain();
    master.gain.value = 0.5;
    master.connect(ctx.destination);

    // Crowd bed: looped brown-ish noise through a lowpass.
    var len = 2 * ctx.sampleRate;
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      last = (last + 0.03 * w) / 1.03;
      d[i] = last * 3.4;
    }
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    var f = ctx.createBiquadFilter();
    f.type = 'lowpass'; f.frequency.value = 850;
    crowdGain = ctx.createGain();
    crowdGain.gain.value = 0.045;
    src.connect(f); f.connect(crowdGain); crowdGain.connect(master);
    src.start();
  }

  function tone(freq, delay, dur, type, vol, slideTo) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var o = ctx.createOscillator(), g = ctx.createGain();
    o.type = type || 'sine';
    o.frequency.setValueAtTime(freq, t);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(vol || 0.2, t + 0.012);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master);
    o.start(t); o.stop(t + dur + 0.05);
  }

  function noiseBurst(delay, dur, freq, vol) {
    if (!ctx) return;
    var t = ctx.currentTime + (delay || 0);
    var len = Math.max(1, (dur * ctx.sampleRate) | 0);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len);
    var s = ctx.createBufferSource(); s.buffer = buf;
    var f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq || 500;
    var g = ctx.createGain(); g.gain.value = vol || 0.4;
    s.connect(f); f.connect(g); g.connect(master);
    s.start(t);
  }

  function whistle(times) {
    if (!ctx) return;
    for (var i = 0; i < (times || 1); i++) {
      tone(2350, i * 0.28, 0.2, 'square', 0.06);
      tone(2480, i * 0.28, 0.2, 'square', 0.045);
    }
  }

  function kick(power) {
    noiseBurst(0, 0.09, 420, 0.25 + 0.45 * (power || 0.5));
    tone(95, 0, 0.1, 'sine', 0.3, 45);
  }

  function bounce() { noiseBurst(0, 0.05, 300, 0.12); }

  function cheer() {
    if (!ctx || !crowdGain) return;
    var t = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(t);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
    crowdGain.gain.exponentialRampToValueAtTime(0.5, t + 0.15);
    crowdGain.gain.exponentialRampToValueAtTime(0.06, t + 3.4);
    tone(523, 0, 0.16, 'triangle', 0.12);
    tone(659, 0.13, 0.16, 'triangle', 0.12);
    tone(784, 0.26, 0.3, 'triangle', 0.14);
  }

  function groan() {
    if (!ctx || !crowdGain) return;
    var t = ctx.currentTime;
    crowdGain.gain.cancelScheduledValues(t);
    crowdGain.gain.setValueAtTime(crowdGain.gain.value, t);
    crowdGain.gain.exponentialRampToValueAtTime(0.16, t + 0.1);
    crowdGain.gain.exponentialRampToValueAtTime(0.05, t + 1.4);
  }

  function uiClick() { tone(880, 0, 0.06, 'triangle', 0.1); }

  return { init: init, whistle: whistle, kick: kick, bounce: bounce, cheer: cheer, groan: groan, uiClick: uiClick };
})();
