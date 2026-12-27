/* Rewards for a right answer: confetti (one canvas over the page) and short synthesized sounds (no sound files). */
window.Effects = (function () {
  'use strict';
  const COLORS = ['#dd3b2a', '#f2b632', '#2f9e8a', '#4a7fd6', '#e07fb0'], PETALS = ['#f7b6cb', '#f49ab8', '#fbd0dd'];
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  let canvas = null, bits = [], raf = 0, last = 0, ctx = null, bus = null, soundOn = true;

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
    o.connect(g).connect(bus); o.start(t); o.stop(t + dur + 0.02);
  }
  // null when the sound is off or there is no audio device: the drill goes on silently
  let seen = null;   // {at, clock}: the page's time and the audio clock at the last call
  function audio() {
    if (!soundOn) return null;
    try {
      // On an iPhone the output can stop for good (after speech, a call, another app), sometimes while it still says
      // 'running'. A clock that has stood still for a second gives it away; only a new context helps then.
      const now = performance.now();
      if (ctx && seen && now - seen.at > 1000 && ctx.currentTime === seen.clock) { ctx.close().catch(() => {}); ctx = bus = ringing = null; }
      // An iPhone on silent mutes page sounds but not the voice, unless the page says that it plays media
      if (!ctx && navigator.audioSession) navigator.audioSession.type = 'playback';
      ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
      if (!bus) {   // everything goes through one limiter, so the chords can be loud over the drums without clipping
        bus = ctx.createDynamicsCompressor();
        bus.threshold.value = -12; bus.knee.value = 8; bus.ratio.value = 12; bus.attack.value = 0.002; bus.release.value = 0.12;
        const trim = ctx.createGain(); trim.gain.value = 0.8;
        bus.connect(trim).connect(ctx.destination);
      }
      if (ctx.state !== 'running') ctx.resume().catch(() => {});
      if (!seen || now - seen.at > 1000 || ctx.currentTime !== seen.clock) seen = { at: now, clock: ctx.currentTime };
      return ctx;
    } catch (e) { return null; }
  }
  function play(notes) { if (audio()) notes.forEach((n) => tone(...n)); }

  // ---- voice: the browser's own Japanese speech, so there is no recording to license or download ----
  const speech = window.speechSynthesis;
  function say(text, pitch = 1.6, rate = 1.1) {
    if (!soundOn || !speech || !window.SpeechSynthesisUtterance) return;
    const u = new SpeechSynthesisUtterance(text), voices = speech.getVoices().filter((v) => /^ja/i.test(v.lang));
    u.lang = 'ja-JP'; u.pitch = pitch; u.rate = rate;
    // A voice on the device answers at once and works offline
    const voice = voices.find((v) => v.localService) || voices[0];
    if (voice) u.voice = voice;
    speech.cancel(); speech.speak(u);
  }
  /* The progression of Pachelbel's Canon in C, one chord for each right answer: C G Am Em F C F G. Semitones from C5,
   * lowest first; the bass and the top voice (E D C B A G A B) move as they do in the piece. */
  const CANON = [[-12, -5, 0, 4], [-17, -5, -1, 2], [-15, -8, -3, 0], [-20, -8, -5, -1], [-19, -12, -7, -3], [-24, -12, -8, -5], [-19, -12, -7, -3], [-17, -10, -5, -1]];
  let turn = 0, ringing = null;
  // The chord before must not blur into the next one
  function damp() {
    if (!ringing) return;
    const old = ringing; ringing = null;
    old.gain.setTargetAtTime(0, ctx.currentTime, 0.05);
    setTimeout(() => old.disconnect(), 500);
  }
  function chord(notes, sparkle) {
    if (!audio()) return;
    damp();
    const out = ringing = ctx.createGain(); out.connect(bus);
    const bell = (n, at, dur, vol) => {   // overtones: a phone's speaker hardly plays the low notes themselves
      for (const [up, share, len] of [[0, 1, 1], [12, 0.45, 0.6], [19, 0.15, 0.25]]) {
        const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + at;
        o.type = 'sine'; o.frequency.value = 523.25 * 2 ** ((n + up) / 12);
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol * share, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur * len);
        o.connect(g).connect(out); o.start(t); o.stop(t + dur * len + 0.02);
      }
    };
    notes.forEach((n, i) => bell(n, i * 0.028, 1.9, i === 3 ? 0.17 : 0.12));   // strummed, the top voice a little louder
    if (sparkle) notes.slice(1).forEach((n, i) => bell(n + 12, 0.16 + i * 0.09, 1.2, 0.08));
  }
  /* combo: right answers in a row. Every tenth is a bigger moment. */
  function correct(node, combo = 1) {
    const r = node.getBoundingClientRect(), big = combo > 0 && combo % 10 === 0;
    burst(r.left + r.width / 2, Math.max(r.top + r.height / 2, 60), big ? 110 : 34, big ? 900 : 560);
    chord(CANON[turn++ % CANON.length], big);
  }
  /* late: no answer in time. Returns the tease it says, {text, level: 1–4}, for the page to show. */
  function wrong(late = false) {
    const level = Math.min(TEASES.length, 1 + Math.floor(mistakes++ / PER_LEVEL)), c = draw((late ? LATE : TEASES)[level - 1]);
    damp();
    bits.length = 0;   // no paper left falling over the explanation (the next frame wipes the canvas)
    setTimeout(() => say(c.text, 1.5 + level * 0.1, 1 + level * 0.06), 300);   // after the low notes
    play([[-14, 0, .22, .1, 'sine'], [-17, .12, .3, .1, 'sine']]);
    return { text: c.text, level };
  }
  // "I'm so happy!" around Japan. Written in kana, because the voice reads kanji and dialect words unreliably.
  const CHEERS = [
    { text: 'うれしいー!', from: '' },
    { text: 'なまら うれしいー!', from: '北海道' },
    { text: 'たんげ うれしいじゃー!', from: '青森・津軽' },
    { text: 'しったげ うれしいー!', from: '秋田' },
    { text: 'いぎなり うれしいっちゃー!', from: '宮城・仙台' },
    { text: 'でら うれしいがねー!', from: '名古屋' },
    { text: 'めっちゃ うれしいわー!', from: '大阪' },
    { text: 'でーれー うれしいわー!', from: '岡山' },
    { text: 'ぶち うれしいけぇー!', from: '広島' },
    { text: 'ぶち うれしいっちゃー!', from: '山口' },
    { text: 'まっこと うれしいぜよー!', from: '高知' },
    { text: 'ばり うれしかー!', from: '福岡' },
    { text: 'がばい うれしかー!', from: '佐賀' },
    { text: 'たいぎゃ うれしかー!', from: '熊本' },
    { text: 'わっぜ うれしかー!', from: '鹿児島' },
    { text: 'でーじ うれしいさー!', from: '沖縄' },
  ];
  // "Good luck!", said when a set starts
  const STARTS = [
    { text: 'がんばってー!', from: '' },
    { text: 'けっぱれー!', from: '北海道・青森' },
    { text: 'がんばっぺしー!', from: '岩手' },
    { text: 'がんばっぺー!', from: '宮城・福島' },
    { text: 'がんばられー!', from: '富山' },
    { text: 'がんばりまっしー!', from: '石川・金沢' },
    { text: 'がんばりゃあー!', from: '名古屋' },
    { text: 'がんばりん!', from: '愛知・三河' },
    { text: 'おきばりやすー!', from: '京都' },
    { text: 'がんばりやー!', from: '大阪' },
    { text: 'がんばりんさーい!', from: '広島' },
    { text: 'がんばりーねー!', from: '山口' },
    { text: 'がんばりよー!', from: '高知' },
    { text: 'がんばりんしゃーい!', from: '福岡・博多' },
    { text: 'がんばらんばー!', from: '長崎' },
    { text: 'がまだせー!', from: '熊本' },
    { text: 'きばいやんせー!', from: '鹿児島' },
    { text: 'ちばりよー!', from: '沖縄' },
  ];
  /* Teasing after a mistake, in four levels: it grows with the mistakes in the set. What grows is how cocky the problems
   * get; at no level is the player called stupid. Short enough for one line. */
  const lines = (levels) => levels.map((l) => l.map((text) => ({ text, from: '' })));
  const TEASES = lines([
    ['あれれー?', 'おやおやー?', 'ざんねーん!', 'もしかして、手が すべった?', 'えっ、それで いいのー?', 'おしい、かもねー?'],
    ['ひっかかったー!', 'ワナに かかったねー!', 'くやしい? くやしいよねー?', 'いまの、サービス問題 だったのになー!', 'その答え、まってましたー!', 'まだまだ だねー!'],
    ['また ひっかかったー! やったー!', 'ふふーん、問題チームの かちー!', 'そろそろ 本気 だしていいよー?', 'こっちは まだ 半分の力 だよー?', 'ねえねえ、いま どんな きもちー?', 'わらいが とまりませーん!'],
    ['問題チーム、祝勝会 はじめまーす!', 'もう 目を つぶってても かてるー!', 'まけかたを わすれちゃったー!', 'トロフィー、もらって いいですかー?', 'わーっはっはっは! むてきー!', 'とめられるものなら とめてみてー!'],
  ]);
  const LATE = lines([
    ['おそーい!', 'もしもーし?', 'じかんぎれー!'],
    ['まちくたびれたー!', 'おちゃ のんでた?', 'もしもーし、おきてるー?'],
    ['おひるね しちゃったよー!', 'カタツムリに ぬかれたよー!', 'ゆっくり おちたのになー?'],
    ['まってる あいだに 年を こしたよー!', '線に ついて、おふろも はいったよー!', 'あくびが とまりませーん!'],
  ]);
  const PER_LEVEL = 2;   // this many mistakes, then the next level
  let mistakes = 0;
  // Any but the one used last time
  const used = new Map();
  function draw(list) {
    const rest = list.filter((c) => c !== used.get(list)), c = rest[Math.floor(Math.random() * rest.length)];
    used.set(list, c);
    return c;
  }
  /* Call it from the tap that starts a set: Safari on iPad only lets a page speak later (the cheer at the end) if it
   * has spoken once inside a tap. Returns {text, from}, for the page to show. */
  function begin() {
    bits.length = 0;   // the petals of the last set do not fall into the next one
    turn = 0; mistakes = 0;   // every set starts from the first chord and the mildest tease
    const c = draw(STARTS);
    audio();   // before the voice: speech that starts first can keep the page's own sound from starting on an iPhone
    say(c.text);
    return c;
  }
  /* rankS: shout about the rank first. The letter is spelled out in kana, or some voices read it in English.
   * Returns the cheer it says after that, {text, from}, for the page to show (also when the sound is off). */
  function perfect(rankS = false) {
    const cheer = draw(CHEERS);
    damp();
    petals(110);
    setTimeout(() => say((rankS ? 'やったー! エスだ! エス、エス、エスー! ' : '') + cheer.text), 450);   // after the fanfare has started, so neither hides the other
    for (const k of [0.2, 0.5, 0.8]) burst(innerWidth * k, innerHeight * 0.45, 70, 950);
    play([[0, 0, .25, .12], [4, .1, .25, .12], [7, .2, .25, .12], [12, .3, .9, .12], [7, .3, .9, .08], [16, .3, .9, .08]]);
    return cheer;
  }
  return { CHEERS, STARTS, TEASES, LATE, correct, wrong, perfect, begin, audio, output: () => bus, setSound(on) { soundOn = on; }, count: () => bits.length };
})();
