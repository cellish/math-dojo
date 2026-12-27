/* An eight-beat drum pattern under the falling problems. The drums are computed into buffers: no sound files.
 * Hits are scheduled a little ahead on the audio clock, because timers alone are too uneven to keep a beat. */
window.Beat = (function () {
  'use strict';
  const AHEAD = 0.12, TICK_MS = 25, LEVEL = 0.5;
  const SOUNDS = {
    // High for a kick, with a click: the speakers of a tablet or laptop play next to nothing under 100 Hz
    kick: [0.2, (t, n) => 0.85 * Math.sin(2 * Math.PI * (70 * t + 4 * (1 - Math.exp(-t * 30)))) * Math.exp(-t * 15) + 0.3 * n * Math.exp(-t * 300)],
    snare: [0.18, (t, n) => (0.75 * n + 0.4 * Math.sin(2 * Math.PI * 190 * t)) * Math.exp(-t * 24)],
    hat: [0.05, (t, n, before) => 0.5 * (n - before) * Math.exp(-t * 85)],   // the difference of noise keeps only the top
    open: [0.3, (t, n, before) => 0.5 * (n - before) * Math.exp(-t * 13)],
    tom: [0.22, (t) => Math.sin(2 * Math.PI * (105 * t + 1.6 * (1 - Math.exp(-t * 22)))) * Math.exp(-t * 14)],
  };
  let on = true, ctx = null, buffers = null, out = null, timer = 0;
  let bpm = 120, lively = false, step = 0, nextAt = 0, beats = [];

  function build() {
    buffers = {};
    for (const [name, [sec, f]] of Object.entries(SOUNDS)) {
      const b = ctx.createBuffer(1, Math.ceil(sec * ctx.sampleRate), ctx.sampleRate), d = b.getChannelData(0);
      let before = 0;
      for (let i = 0; i < d.length; i++) {
        const n = Math.random() * 2 - 1;
        d[i] = f(i / ctx.sampleRate, n, before) * Math.min(1, (d.length - i) / 200);   // no click at the cut
        before = n;
      }
      buffers[name] = b;
    }
  }
  function hit(name, at, vol) {
    const s = ctx.createBufferSource(), g = ctx.createGain();
    s.buffer = buffers[name]; g.gain.value = vol;
    s.connect(g).connect(out); s.start(at);
  }
  // One eighth note. Kick on 1 and 3 (and the "and" of 3), snare on 2 and 4, hats throughout; a fill closes every fourth bar.
  function eighth(n, at, len) {
    const i = n % 8, fill = Math.floor(n / 8) % 4 === 3 && i >= 6;
    if (i === 0 || i === 4 || i === 5) hit('kick', at, i === 5 ? 0.6 : 0.9);
    if (i === 2 || i === 6) hit('snare', at, 0.55);
    if (fill) { hit(i === 6 ? 'snare' : 'tom', at + len / 2, 0.45); if (i === 7) hit('tom', at, 0.6); return; }
    if (lively && i === 7) hit('open', at, 0.28); else hit('hat', at, i % 2 ? 0.2 : 0.34);
  }
  function tick() {
    // Safari can stop the output by itself, for example around speech; the clock stands still until it is resumed
    if (ctx.state !== 'running' && ctx.resume) ctx.resume().catch(() => {});
    while (nextAt < ctx.currentTime + AHEAD) {
      const len = 30 / bpm;
      eighth(step, nextAt, len);
      if (step % 2 === 0) beats.push({ at: nextAt, sec: len * 2 });
      step++; nextAt += len;
    }
    while (beats.length > 1 && beats[1].at <= ctx.currentTime) beats.shift();
  }

  /* audio: the page's AudioContext, or null when there is none or the sound is off; to: the node to play into */
  function start(audio, to) {
    stop();
    if (!on || !audio) return;
    if (ctx !== audio) { ctx = audio; build(); }
    out = ctx.createGain(); out.gain.value = LEVEL; out.connect(to || ctx.destination);
    step = 0; beats = []; nextAt = ctx.currentTime + 0.08;
    tick(); timer = setInterval(tick, TICK_MS);
  }
  function stop() {
    if (!timer) return;
    clearInterval(timer); timer = 0; beats = [];
    out.gain.setTargetAtTime(0, ctx.currentTime, 0.015);   // also hides what was scheduled ahead
    const old = out; setTimeout(() => old.disconnect(), 300);
  }
  /* Go on in a new context when the page had to replace a dead one */
  function follow(audio, to) { if (timer && audio && audio !== ctx) start(audio, to); }
  /* The tempo for a run of right answers: a little faster at every fifth, up to the twentieth */
  function tempo(base, combo) { bpm = base + 4 * Math.min(4, Math.floor(combo / 5)); lively = combo >= 5; }
  /* How far something moving at an even pace should be ahead, in seconds, to step on each beat: 0 at every beat, so
   * the average pace stays the same. 0 without a beat. */
  function lead() {
    const b = beats[0];
    if (!timer || !b || ctx.currentTime < b.at) return 0;
    const x = Math.min(1, (ctx.currentTime - b.at) / b.sec), e = 1 - (1 - Math.min(1, x * 2)) ** 3;
    return (e - x) * b.sec;
  }
  return { start, follow, stop, tempo, lead, setOn(v) { on = v; }, bpm: () => (timer ? bpm : 0) };
})();
