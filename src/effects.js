/* Rewards for a right answer: confetti (one canvas over the page) and short synthesized sounds (no sound files). */
window.Effects = (function () {
  'use strict';
  const COLORS = ['#dd3b2a', '#f2b632', '#2f9e8a', '#4a7fd6', '#e07fb0'], PETALS = ['#f7b6cb', '#f49ab8', '#fbd0dd'];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = null, bits = [], raf = 0, last = 0, ctx = null, soundOn = true;

  // ---- confetti ----
  function prepare() {
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.className = 'confetti'; canvas.setAttribute('aria-hidden', 'true');
      document.body.append(canvas);
    }
    const ratio = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = innerWidth * ratio; canvas.height = innerHeight * ratio;
    canvas.getContext('2d').scale(ratio, ratio);
    if (!raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  }
  function burst(x, y, n, power) {
    if (calm.matches) return;
    prepare();
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + (Math.random() - 0.5) * Math.PI * 1.3, v = power * (0.35 + Math.random() * 0.65);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, w: 6 + Math.random() * 6, h: 4 + Math.random() * 4,
        turn: Math.random() * 6, spin: (Math.random() - 0.5) * 14, age: 0, life: 0.9 + Math.random() * 0.7, color: COLORS[i % COLORS.length] });
    }
  }
  // Cherry petals drifting down from above the page
  function petals(n) {
    if (calm.matches) return;
    prepare();
    for (let i = 0; i < n; i++) {
      bits.push({ petal: true, x: Math.random() * innerWidth, y: -20 - Math.random() * innerHeight * 0.7, vx: 20 + Math.random() * 40, vy: 130 + Math.random() * 110,
        w: 13 + Math.random() * 9, turn: Math.random() * 6, spin: (Math.random() - 0.5) * 3, age: 0, life: 4.5 + Math.random() * 1.5, color: PETALS[i % PETALS.length] });
    }
  }
  function drawPetal(g, b) {
    const r = b.w / 2;   // a drop with a notch at the wide end
    g.fillStyle = b.color; g.beginPath(); g.moveTo(0, r);
    g.bezierCurveTo(-r * 1.1, r * 0.2, -r * 0.8, -r, -r * 0.2, -r); g.lineTo(0, -r * 0.65); g.lineTo(r * 0.2, -r);
    g.bezierCurveTo(r * 0.8, -r, r * 1.1, r * 0.2, 0, r); g.fill();
  }
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000), g = canvas.getContext('2d'); last = now;
    g.clearRect(0, 0, innerWidth, innerHeight);
    bits = bits.filter((b) => (b.age += dt) < b.life);
    for (const b of bits) {
      if (!b.petal) { b.vx *= 1 - 1.6 * dt; b.vy = b.vy * (1 - 1.6 * dt) + 1100 * dt; }
      b.x += (b.vx + (b.petal ? Math.sin(b.age * 2 + b.w) * 45 : 0)) * dt; b.y += b.vy * dt; b.turn += b.spin * dt;
      g.save();
      g.globalAlpha = Math.min(1, (b.life - b.age) * 3);
      g.translate(b.x, b.y); g.rotate(b.turn); g.scale(1, Math.cos(b.turn * 1.7));   // flutter, as paper does
      if (b.petal) drawPetal(g, b);
      else { g.fillStyle = b.color; g.fillRect(-b.w / 2, -b.h / 2, b.w, b.h); }
      g.restore();
    }
    raf = bits.length ? requestAnimationFrame(frame) : 0;
  }

  // ---- sound ----
  // The context is made at the first answer: browsers only let sound start from a click or a key
  function tone(semitone, at, dur, vol, type = 'triangle') {
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
    o.type = type; o.frequency.value = 523.25 * 2 ** (semitone / 12);
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(ctx.destination); o.start(t); o.stop(t + dur + 0.02);
  }
  function play(notes) {
    if (!soundOn) return;
    try {
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (ctx.state !== 'running') ctx.resume();
      notes.forEach((n) => tone(...n));
    } catch (e) { /* no audio device: the drill goes on silently */ }
  }

  // ---- voice: the browser's own Japanese speech, so there is no recording to license or download ----
  const speech = window.speechSynthesis;
  function say(text, volume = 1) {
    if (!soundOn || !speech || !window.SpeechSynthesisUtterance) return;
    const u = new SpeechSynthesisUtterance(text), voices = speech.getVoices().filter((v) => /^ja/i.test(v.lang));
    u.lang = 'ja-JP'; u.pitch = 1.6; u.rate = 1.1; u.volume = volume;
    // A voice on the device answers at once and works offline
    const voice = voices.find((v) => v.localService) || voices[0];
    if (voice) u.voice = voice;
    speech.cancel(); speech.speak(u);
  }
  // Safari on iPad only lets a page speak later if it has spoken once inside a tap: say nothing, silently, at the start.
  let unlocked = false;
  function unlock() { if (!unlocked && soundOn) { unlocked = true; say(' ', 0); } }

  const SCALE = [0, 2, 4, 7, 9, 12];   // pentatonic: any two notes in a row sound fine
  /* combo: right answers in a row. The chime climbs with it, and every tenth is a bigger moment. */
  function correct(node, combo = 1) {
    const r = node.getBoundingClientRect(), big = combo > 0 && combo % 10 === 0;
    burst(r.left + r.width / 2, Math.max(r.top + r.height / 2, 60), big ? 110 : 34, big ? 900 : 560);
    const base = SCALE[Math.min(combo - 1, 5)];
    play(big ? [[0, 0, .3, .13], [4, .08, .3, .13], [7, .16, .3, .13], [12, .24, .6, .15]] : [[base, 0, .18, .13], [base + 7, .07, .32, .13]]);
  }
  function wrong() {
    bits.length = 0;   // no paper left falling over the explanation (the next frame wipes the canvas)
    play([[-14, 0, .22, .1, 'sine'], [-17, .12, .3, .1, 'sine']]);
  }
  function perfect() {
    petals(110);
    setTimeout(() => say('やったー!'), 450);   // after the fanfare has started, so neither hides the other
    for (const k of [0.2, 0.5, 0.8]) burst(innerWidth * k, innerHeight * 0.45, 70, 950);
    play([[0, 0, .25, .12], [4, .1, .25, .12], [7, .2, .25, .12], [12, .3, .9, .12], [7, .3, .9, .08], [16, .3, .9, .08]]);
  }
  return { correct, wrong, perfect, unlock, setSound(on) { soundOn = on; }, count: () => bits.length };
})();
