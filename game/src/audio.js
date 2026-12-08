// audio.js — WebAudio synthesized SFX + a living crowd. The crowd is three
// layers of filtered noise (low rumble body, mid murmur, high sparkle) with
// slow LFO swells and a random-walk murmur, so it breathes like people
// rather than hissing like static. It rises with attacking play
// (setExcitement), gasps at saves, erupts on goals, groans "oooh" at
// misses, and keeps a soft chant pulse going in quiet phases.
// Everything is generated in code; no audio files, no network.
window.SG = window.SG || {};

SG.Audio = (function () {
  var ctx = null, master = null;
  var crowdLevel = null;  // slow gain: excitement / base loudness
  var crowdEvent = null;  // fast gain: cheer / gasp / groan envelopes
  var whiteBuf = null;
  var excite = 0.2, nextChant = 0, chantTimer = null;

  function makeNoise(seconds, brown) {
    var len = Math.floor(seconds * ctx.sampleRate);
    var buf = ctx.createBuffer(1, len, ctx.sampleRate);
    var d = buf.getChannelData(0);
    var last = 0;
    for (var i = 0; i < len; i++) {
      var w = Math.random() * 2 - 1;
      if (brown) { last = (last + 0.03 * w) / 1.03; d[i] = last * 2.6; }
      else d[i] = w * 0.75;
    }
    return buf;
  }

  function layer(buf, type, freq, q, gainVal, lfoFreq, lfoDepth) {
    var src = ctx.createBufferSource();
    src.buffer = buf; src.loop = true;
    src.playbackRate.value = 0.92 + Math.random() * 0.16;
    var f = ctx.createBiquadFilter();
    f.type = type; f.frequency.value = freq; f.Q.value = q;
    var g = ctx.createGain(); g.gain.value = gainVal;
    if (lfoFreq) {
      var lfo = ctx.createOscillator(); lfo.frequency.value = lfoFreq;
      var lg = ctx.createGain(); lg.gain.value = lfoDepth;
      lfo.connect(lg); lg.connect(g.gain); lfo.start();
    }
    src.connect(f); f.connect(g); g.connect(crowdLevel);
    src.start();
  }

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

    crowdEvent = ctx.createGain(); crowdEvent.gain.value = 1;
    crowdEvent.connect(master);
    crowdLevel = ctx.createGain(); crowdLevel.gain.value = 0.085;
    crowdLevel.connect(crowdEvent);

    var brownBuf = makeNoise(3, true);
    whiteBuf = makeNoise(2, false);
    layer(brownBuf, 'lowpass', 480, 0.4, 0.85, 0.06, 0.18);   // body / rumble
    layer(whiteBuf, 'bandpass', 760, 0.6, 0.5, 0.09, 0.14);   // voice murmur
    layer(whiteBuf, 'bandpass', 1750, 0.8, 0.16, 0.13, 0.05); // high sparkle

    // murmur random walk: the bed swells and settles like a real stand
    setInterval(function () {
      if (!ctx || ctx.state !== 'running' || !crowdLevel) return;
      var base = 0.075 + excite * 0.11;
      var jitter = (Math.random() - 0.5) * 0.03;
      crowdLevel.gain.setTargetAtTime(Math.max(0.04, base + jitter), ctx.currentTime, 1.6);
    }, 1800);

    chantTimer = setInterval(chantTick, 400);
  }

  // soft rhythmic chant pulses during quiet phases ("hey — hey — hey")
  function chantTick() {
    if (!ctx || ctx.state !== 'running' || !whiteBuf) return;
    var now = ctx.currentTime;
    if (now < nextChant) return;
    nextChant = now + 4.5 + Math.random() * 5.5;
    if (excite > 0.55) return; // too much happening — the crowd is busy reacting
    for (var i = 0; i < 3; i++) {
      var t = now + 0.05 + i * 0.42;
      var src = ctx.createBufferSource(); src.buffer = whiteBuf;
      var f = ctx.createBiquadFilter(); f.type = 'bandpass';
      f.frequency.value = 400 + Math.random() * 70; f.Q.value = 2.4;
      var g = ctx.createGain();
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.13, t + 0.05);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.32);
      src.connect(f); f.connect(g); g.connect(crowdEvent);
      src.start(t, Math.random() * 1.2, 0.4); src.stop(t + 0.45);
    }
  }

  function setExcitement(x) {
    excite = Math.max(0, Math.min(1, x));
    if (!ctx || !crowdLevel) return;
    crowdLevel.gain.setTargetAtTime(0.075 + excite * 0.11, ctx.currentTime, 1.1);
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

  // event envelope on the fast crowd gain
  function env(peak, peakT, mid, midT, backT) {
    if (!ctx || !crowdEvent) return;
    var t = ctx.currentTime;
    var g = crowdEvent.gain;
    g.cancelScheduledValues(t);
    g.setValueAtTime(Math.max(0.05, g.value), t);
    g.exponentialRampToValueAtTime(peak, t + peakT);
    if (mid) g.exponentialRampToValueAtTime(mid, t + midT);
    g.exponentialRampToValueAtTime(1, t + backT);
  }

  function cheer() {
    if (!ctx) return;
    env(3.4, 0.14, 1.7, 1.4, 5.2); // eruption -> sustained roar -> settle
    // a few jubilant whistle/cheer partials over the roar
    tone(523, 0, 0.16, 'triangle', 0.1);
    tone(659, 0.13, 0.16, 'triangle', 0.1);
    tone(784, 0.26, 0.34, 'triangle', 0.12);
    tone(392, 0.4, 0.4, 'triangle', 0.07);
  }

  function gasp() {
    if (!ctx) return;
    // sharp collective intake: band-swept noise burst + a fast crowd swell-dip
    var t = ctx.currentTime;
    var src = ctx.createBufferSource(); src.buffer = whiteBuf;
    var f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.1;
    f.frequency.setValueAtTime(650, t);
    f.frequency.exponentialRampToValueAtTime(1900, t + 0.16);
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(0.5, t + 0.07);
    g.gain.exponentialRampToValueAtTime(0.0001, t + 0.55);
    src.connect(f); f.connect(g); g.connect(master);
    src.start(t, Math.random(), 0.6); src.stop(t + 0.65);
    env(1.9, 0.09, null, 0, 1.1);
  }

  function groan() {
    if (!ctx) return;
    // disappointed "oooh": two detuned voices gliding down + the bed dips
    tone(308, 0, 1.05, 'triangle', 0.16, 168);
    tone(326, 0.03, 1.0, 'triangle', 0.12, 178);
    env(1.45, 0.1, 0.55, 0.75, 1.7);
  }

  function uiClick() { tone(880, 0, 0.06, 'triangle', 0.1); }

  return {
    init: init, whistle: whistle, kick: kick, bounce: bounce,
    cheer: cheer, groan: groan, gasp: gasp, uiClick: uiClick,
    setExcitement: setExcitement
  };
})();
