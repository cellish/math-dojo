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
  // A round firework in one or two colours, high up on the page
  function firework() {
    if (calm.matches) return;
    prepare();
    const x = innerWidth * (0.12 + Math.random() * 0.76), y = innerHeight * (0.12 + Math.random() * 0.3), k = Math.floor(Math.random() * COLORS.length), size = Math.min(innerWidth, 900) * 0.75;
    for (let i = 0; i < 64; i++) {
      const a = i * Math.PI / 32, v = size * (i % 2 ? 1 : 0.6) * (0.92 + Math.random() * 0.16);
      bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, w: 6, h: 6, turn: a, spin: 5, age: 0, life: 1.1 + Math.random() * 0.5, color: COLORS[(k + i % 2) % COLORS.length] });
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
  // A shot: a tone that falls (or, for the laser, two that rub against each other)
  function shot(laser) {
    if (!audio()) return;
    for (const [from, to, vol] of laser ? [[2600, 500, 0.05], [2630, 520, 0.05]] : [[1500, 260, 0.08]]) {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime;
      o.type = laser ? 'sawtooth' : 'square'; o.frequency.setValueAtTime(from, t); o.frequency.exponentialRampToValueAtTime(to, t + 0.13);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.15);
      o.connect(g).connect(bus); o.start(t); o.stop(t + 0.17);
    }
  }
  // Something big goes up
  function blast(node) {
    const r = node.getBoundingClientRect();
    for (const k of [0.15, 0.5, 0.85]) burst(r.left + r.width * k, r.top + r.height / 2, 60, 900);
    play([[-29, 0, .5, .3, 'sine'], [-34, .06, .7, .3, 'sine'], [-22, 0, .2, .12, 'triangle']]);
  }
  /* late: no answer in time. Returns the line it says, {text, level: 1–4, kind}, for the page to show. */
  function wrong(late = false) {
    const level = Math.min(TEASES.length, 1 + Math.floor(mistakes++ / PER_LEVEL)), c = draw((kind ? late ? COMFORTS_LATE : COMFORTS : late ? LATE : TEASES)[level - 1]);
    damp();
    bits.length = 0;   // no paper left falling over the explanation (the next frame wipes the canvas)
    setTimeout(() => kind ? say(c.text, 1.35, 1) : say(c.text, 1.5 + level * 0.1, 1 + level * 0.06), 300);   // after the low notes
    play([[-14, 0, .22, .1, 'sine'], [-17, .12, .3, .1, 'sine']]);
    return { text: c.text, level, kind };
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
    { text: 'さいこうー!', from: '' },
    { text: 'かんぺきー!', from: '' },
    { text: 'うれしすぎるー!', from: '' },
    { text: 'すんげー うれしいべー!', from: '福島' },
    { text: 'なっから うれしいー!', from: '群馬' },
    { text: 'ばか うれしいてー!', from: '新潟' },
    { text: 'ごっつい うれしいちゃー!', from: '富山' },
    { text: 'がんこ うれしいわいねー!', from: '石川' },
    { text: 'ひっで うれしいざー!', from: '福井' },
    { text: 'がんこ うれしいだよー!', from: '静岡・遠州' },
    { text: 'どえらい うれしいわー!', from: '岐阜' },
    { text: 'むっちゃ うれしいやんー!', from: '三重' },
    { text: 'えらい うれしおすー!', from: '京都' },
    { text: 'ごっつ うれしいわー!', from: '兵庫' },
    { text: 'やにこう うれしいわー!', from: '和歌山' },
    { text: 'まげに うれしいわー!', from: '島根・出雲' },
    { text: 'ごっつい うれしいじょー!', from: '徳島' },
    { text: 'がいに うれしいわー!', from: '香川' },
    { text: 'いじで うれしかー!', from: '長崎・佐世保' },
    { text: 'しんけん うれしいっちゃー!', from: '大分' },
    { text: 'てげ うれしいっちゃー!', from: '宮崎' },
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
    { text: 'ファイトー!', from: '' },
    { text: 'いってみよー!', from: '' },
    { text: 'よーい、スタート!', from: '' },
    { text: 'いざ、しょうぶー!', from: '' },
    { text: 'じゅんびは いいかー?', from: '' },
    { text: 'けっぱれじゃー!', from: '青森・津軽' },
    { text: 'がんばれのー!', from: '山形・庄内' },
    { text: 'がんばっぺよー!', from: '茨城' },
    { text: 'がんばるべえー!', from: '群馬' },
    { text: 'がんばりゃーよ!', from: '岐阜' },
    { text: 'がんばってなー!', from: '三重' },
    { text: 'きばりやー!', from: '滋賀' },
    { text: 'がんばりよしー!', from: '和歌山' },
    { text: 'がんばんなれー!', from: '鳥取' },
    { text: 'がんばられー!', from: '岡山' },
    { text: 'がんばりまいよー!', from: '香川' },
    { text: 'がんばんなはいやー!', from: '愛媛' },
    { text: 'がんばっちょくれー!', from: '大分' },
    { text: 'きばんないよー!', from: '宮崎' },
  ];
  /* Teasing after a mistake, in four levels: it grows with the mistakes in the set. What grows is how cocky the problems
   * get; at no level is the player called stupid. Short enough for one line. */
  const lines = (levels) => levels.map((l) => l.map((text) => ({ text, from: '' })));
  const TEASES = lines([
    ['あれれー?', 'おやおやー?', 'ざんねーん!', 'もしかして、手が すべった?', 'えっ、それで いいのー?', 'おしい、かもねー?', 'ありゃりゃー?', 'どんまーい、かもー?', 'いま、よそみ してた?', 'ほほーう、そうきたかー!', 'おっとっとー?', 'いまのは 練習 だよねー?', 'あわてない、あわてなーい!'],
    ['ひっかかったー!', 'ワナに かかったねー!', 'くやしい? くやしいよねー?', 'いまの、サービス問題 だったのになー!', 'その答え、まってましたー!', 'まだまだ だねー!', 'はい、いただきましたー!', 'そっちじゃ ないんだよなー!', 'へっへーん、こっちだよー!', 'ちょっと 油断 したでしょー?', 'その顔が みたかったー!', 'つぎも だまされて くれる?', 'きょうも いい ひっかかりっぷり!'],
    ['また ひっかかったー! やったー!', 'ふふーん、問題チームの かちー!', 'そろそろ 本気 だしていいよー?', 'こっちは まだ 半分の力 だよー?', 'ねえねえ、いま どんな きもちー?', 'わらいが とまりませーん!', 'おかわり、いただきましたー!', 'こっちの 作戦どおりー!', '片手だけで じゅうぶーん!', 'ばんざーい、また かったー!', 'おーい、本気は まだー?', 'はなうた うたっちゃおー!', 'うれしくて スキップしちゃうー!'],
    ['問題チーム、祝勝会 はじめまーす!', 'もう 目を つぶってても かてるー!', 'まけかたを わすれちゃったー!', 'トロフィー、もらって いいですかー?', 'わーっはっはっは! むてきー!', 'とめられるものなら とめてみてー!', '優勝パレード しゅっぱーつ!', '銅像、たてちゃおうかなー!', 'サインなら あとに してねー!', 'きょうは ごちそう だー!', '映画に なっちゃうかもー!', 'ラスボス 登場ー! がおー!', '号外! 問題チーム、また 勝利!'],
  ]);
  const LATE = lines([
    ['おそーい!', 'もしもーし?', 'じかんぎれー!', 'タイムアップー!', 'はい、そこまでー!', 'あと ちょっと だったー?'],
    ['まちくたびれたー!', 'おちゃ のんでた?', 'もしもーし、おきてるー?', 'こっちは もう ついちゃったよー!', 'のんびりさん、みーつけた!', 'かんがえごと してたー?'],
    ['おひるね しちゃったよー!', 'カタツムリに ぬかれたよー!', 'ゆっくり おちたのになー?', 'おべんとう 食べおわったよー!', '線の うえで おどっちゃうよー!', 'カップめん、のびちゃったー!'],
    ['まってる あいだに 年を こしたよー!', '線に ついて、おふろも はいったよー!', 'あくびが とまりませーん!', 'まちすぎて ひげが はえたー!', '答えは 郵便で おくってねー!', '化石に なっちゃう ところー!'],
  ]);
  /* The other choice in ⚙: encouragement, in the same four levels. What grows is the warmth. No line claims that the answer
   * was close or that the problem is easy: neither is known here, and both hurt when they are not true. */
  const COMFORTS = lines([
    ['どんまい!', 'だいじょうぶ、だいじょうぶ!', 'つぎ、いってみよう!', 'まちがえても へいきだよ!', 'ここで 気づけて よかった!', 'ひとつ おぼえられるね!', 'あわてなくて いいよ!', 'ゆっくり 見なおそう!', 'いい チャレンジ だったよ!', 'きりかえて いこう!', 'つぎは きっと できる!', 'よし、たしかめてみよう!'],
    ['まちがえた ぶんだけ つよくなる!', 'その ちょうしで つづけよう!', '考えたことが 力に なるよ!', 'だれでも 通る 道だよ!', 'ひと呼吸 おいて いこう!', 'ここが のびる ところ!', 'わかれば こっちの もの!', 'いっしょに 見てみよう!', 'あせらず、一歩ずつ!', 'まだまだ これから!', 'つづけているのが えらい!', 'まちがいは 宝もの だよ!'],
    ['むずかしい ところに いどんでるね!', 'あきらめないのが かっこいい!', 'ここまで よく がんばってる!', 'にがてが 見つかったら チャンス!', '深呼吸して、もう一問!', 'ちゃんと 前に すすんでるよ!', 'ねばりづよさ、すごい!', 'なんど まちがえても いいんだよ!', 'おうえん してるよー!', 'きょうの がんばりは 消えないよ!', 'じっくり いこう、だいじょうぶ!', 'いまの なやみが 力に なる!'],
    ['さいごまで いっしょに いこう!', 'つづける きみは もう すごい!', 'ここまで きたのが りっぱ!', 'きみの ペースで いいんだよ!', 'つかれたら ひとやすみ しよう!', 'たくさん いどんだ しょうこ だよ!', 'あしたの きみは もっと つよい!', 'ずっと みかた だからね!', 'その がんばり、ちゃんと 見てるよ!', 'にげないのが いちばん えらい!', 'できるまで なんどでも いこう!', 'きょう ならったことは のこるよ!'],
  ]);
  const COMFORTS_LATE = lines([
    ['じかんぎれ、だいじょうぶ!', 'よく 考えていたね!', 'つぎは 間に合うよ!', 'あわてなくて いいよ!', 'じっくり 考えるのも 大事!', 'どんまい、つぎ いこう!'],
    ['考えた 時間は むだじゃないよ!', 'はやさは あとから ついてくる!', 'まずは やり方を 見てみよう!', 'なれたら はやく なるよ!', 'あせらず いこう!', 'ていねいに 考えてるね!'],
    ['ゆっくりでも すすんでるよ!', 'くりかえせば はやく なる!', 'ひと呼吸 おいて、つぎ いこう!', 'さいごまで 考えたのが えらい!', 'じっくり タイプも かっこいい!', 'おうえん してるよー!'],
    ['きみの ペースで いいんだよ!', 'はやさより わかることが 大事!', 'ここまで つづけて えらい!', 'つかれたら ひとやすみ しよう!', '「じっくり」で やるのも いいよ!', 'さいごまで いっしょに いこう!'],
  ]);
  const PER_LEVEL = 2;   // this many mistakes, then the next level
  let mistakes = 0, kind = false;   // kind: encourage instead of teasing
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
    clearTimeout(shout); show.forEach(clearTimeout); show = []; damp();
    audio();   // before the voice: speech that starts first can keep the page's own sound from starting on an iPhone
    say(c.text);
    return c;
  }
  // ---- the end of a set ----
  // Noise made once: a cymbal, and applause (hundreds of single claps that thin out)
  let noises = null;
  function makeNoises() {
    const rate = ctx.sampleRate, make = (sec, fill) => { const b = ctx.createBuffer(1, Math.ceil(sec * rate), rate); fill(b.getChannelData(0)); return b; };
    noises = { of: ctx,
      crash: make(2.2, (d) => { let was = 0; for (let i = 0; i < d.length; i++) { const n = Math.random() * 2 - 1, t = i / rate; d[i] = (n - was * 0.8) * 0.5 * (Math.exp(-t * 2.4) * 0.7 + Math.exp(-t * 14) * 0.3) * Math.min(1, (2.2 - t) * 5); was = n; } }),
      claps: make(3.6, (d) => {
        for (let k = 0; k < 900; k++) {
          const t = Math.random() ** 1.5 * 3.4, from = Math.floor(t * rate), vol = (0.1 + Math.random() * 0.22) * Math.min(1, t * 5 + 0.2) * (1 - t / 3.5), len = Math.floor(rate * 0.03), decay = rate * (0.003 + Math.random() * 0.004);
          let low = 0;
          for (let i = 0; i < len && from + i < d.length; i++) { low += ((Math.random() * 2 - 1) - low) * 0.45; d[from + i] += low * vol * Math.exp(-i / decay) * 1.6; }
        }
      }),
      // a firework: a deep thump, then crackling
      boom: make(1.6, (d) => {
        let low = 0;
        for (let i = 0; i < d.length; i++) { const t = i / rate; low += ((Math.random() * 2 - 1) - low) * 0.09; d[i] = low * 2.6 * Math.exp(-t * 7); }
        for (let k = 0; k < 90; k++) { const from = Math.floor((0.25 + Math.random() * 1.2) * rate), vol = 0.05 + Math.random() * 0.16; for (let i = 0; i < 200 && from + i < d.length; i++) d[from + i] += (Math.random() * 2 - 1) * vol * Math.exp(-i / 40); }
      }),
      air: make(2, (d) => { for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }) };
  }
  // F, G and C, wide and in the same key as the chords before them
  const F = [-19, -7, -3, 0, 5], G = [-17, -5, -1, 2, 7], C = [-24, -12, -5, 0, 4, 7, 12];
  const FINALE = 5.75, BOOMS = [0, 0.4, 0.8, 1.65, 2.1, 2.55, 3.1];   // seconds: the last chord of the big one, and the fireworks from there on
  /* The fanfare with applause, only for a set without a miss: any other set ends in silence. grand (rank S): after the
   * opening, the whole progression of the set once more for the full band under the voice, then a finale with fireworks. */
  function fanfare(grand) {
    if (!audio()) return;
    if (!noises || noises.of !== ctx) makeNoises();
    damp();
    const out = ringing = ctx.createGain(), t0 = ctx.currentTime + 0.03; out.connect(bus);
    const noise = (name, at, vol) => { const s = ctx.createBufferSource(), g = ctx.createGain(); s.buffer = noises[name]; g.gain.value = vol; s.connect(g).connect(out); s.start(t0 + at); };
    const soft = ctx.createBiquadFilter(); soft.type = 'lowpass'; soft.frequency.value = 2600; soft.connect(out);
    const voice = (n, at, dur, vol, type, to) => {
      const o = ctx.createOscillator(), g = ctx.createGain(), t = t0 + at;
      o.type = type; o.frequency.value = 523.25 * 2 ** (n / 12);
      g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + 0.015); g.gain.setValueAtTime(vol, t + dur * 0.45); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g).connect(to); o.start(t); o.stop(t + dur + 0.02);
    };
    const brass = (notes, at, dur, vol = 0.075) => notes.forEach((n) => { voice(n, at, dur, vol, 'sawtooth', soft); voice(n + 0.06, at, dur, vol * 0.6, 'sawtooth', soft); });   // two, a little apart: a section, not one player
    const bells = (notes, at, gap, vol) => notes.forEach((n, i) => { voice(n, at + i * gap, 1.6, vol, 'sine', out); voice(n + 12, at + i * gap, 0.7, vol * 0.4, 'sine', out); });
    const drum = (at, vol) => { voice(-29, at, 0.45, vol, 'sine', out); voice(-22, at, 0.2, vol * 0.5, 'triangle', out); };
    for (let i = 0; i < 8; i++) drum(i * 0.055, 0.06 + i * 0.03);                        // a roll that grows
    for (const at of [0, 0.15, 0.3]) brass([-5, -1, 2], at, 0.15);                       // ta-ta-ta
    brass(C.slice(1, 6), 0.45, 0.42); drum(0.45, 0.4); noise('crash', 0.45, 0.3);         // taa
    brass(F, 0.85, 0.24); brass(G, 1.07, 0.26); drum(0.85, 0.25); drum(1.07, 0.3); drum(1.2, 0.3);
    if (!grand) {
      brass(C, 1.35, 2.6, 0.085); drum(1.35, 0.5); noise('crash', 1.35, 0.55); noise('claps', 1.4, 0.8);
      bells([0, 4, 7, 12, 16, 19, 24], 1.4, 0.08, 0.1);
      return;
    }
    // Noise through a moving filter: the crowd, and the rush up to the finale
    const air = (at, dur, from, to, q) => {
      const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = t0 + at;
      s.buffer = noises.air; s.loop = true; f.type = 'bandpass'; f.Q.value = q;
      f.frequency.setValueAtTime(from, t); f.frequency.exponentialRampToValueAtTime(to, t + dur);
      s.connect(f).connect(g).connect(out); s.start(t); s.stop(t + dur);
      return g.gain;   // for the caller to shape
    };
    // The progression, softer than the rest because the voice speaks here: a chord every half second, the last one held back
    CANON.forEach((notes, i) => {
      const at = 1.35 + i * 0.5, last = i === CANON.length - 1, top = notes[3];
      brass(notes.slice(1), at, last ? 0.9 : 0.52, 0.036);
      voice(notes[0], at, 0.6, 0.12, 'triangle', out);
      bells([top + 12], at, 0, 0.075);
      bells([notes[1] + 12, notes[2] + 12, top + 12], at + 0.125, 0.125, 0.035);   // running notes between
      drum(at, 0.2); if (!last) noise('crash', at + 0.25, 0.05);
    });
    noise('crash', 1.35, 0.35);
    for (let i = 0; i < 14; i++) drum(4.87 + i * 0.062, 0.05 + i * 0.022);
    const rush = air(4.85, 0.92, 350, 5000, 1.2); rush.setValueAtTime(0.0001, t0 + 4.85); rush.exponentialRampToValueAtTime(0.16, t0 + FINALE);
    // The finale: a wide chord, ta-ta-ta, and the last one with everything
    const T = FINALE, HIGH = [...C, 16];
    brass(HIGH, T, 1.3, 0.075); drum(T, 0.5); noise('crash', T, 0.6);
    bells([0, 4, 7, 12, 16, 19, 24, 28], T + 0.05, 0.07, 0.09);
    for (const at of [1.2, 1.35, 1.5]) { brass(HIGH.slice(2), T + at, 0.14, 0.06); drum(T + at, 0.3); }
    brass(HIGH, T + 1.65, 3, 0.085); drum(T + 1.65, 0.55); noise('crash', T + 1.65, 0.65);
    bells([12, 16, 19, 24, 19, 24, 28, 31], T + 1.75, 0.09, 0.08);
    for (const at of BOOMS) noise('boom', T + at, 0.6);
    noise('claps', T + 0.1, 0.7); noise('claps', T + 1.7, 0.8);
    for (const [from, to, vol] of [[700, 950, 0.16], [1500, 2000, 0.09]]) {   // "waah": two bands, as in an open vowel
      const g = air(T, 4.6, from, to, 3); g.setValueAtTime(0.0001, t0 + T); g.linearRampToValueAtTime(vol, t0 + T + 0.5); g.setValueAtTime(vol, t0 + T + 2.4); g.exponentialRampToValueAtTime(0.0001, t0 + T + 4.6);
    }
  }
  let show = [];   // the timers of the fireworks
  let shout = 0;   // the timer of the voice, so that it does not come in after the next set has begun
  /* rankS: shout about the rank first. The letter is spelled out in kana, or some voices read it in English.
   * Returns the cheer it says after that, {text, from}, for the page to show (also when the sound is off). */
  function perfect(rankS = false) {
    const cheer = draw(CHEERS);
    petals(110);
    clearTimeout(shout);
    shout = setTimeout(() => say((rankS ? 'やったー! エスだ! エス、エス、エスー! ' : '') + cheer.text), 1650);   // over the softer middle of the fanfare; style.css (.sss) follows it
    for (const k of [0.2, 0.5, 0.8]) burst(innerWidth * k, innerHeight * 0.45, 70, 950);
    fanfare(rankS);
    show.forEach(clearTimeout);
    show = rankS ? BOOMS.map((at) => setTimeout(firework, (FINALE + at) * 1000)) : [];
    if (rankS) show.push(setTimeout(() => petals(70), (FINALE + 1.65) * 1000));
    return cheer;
  }
  return { CHEERS, STARTS, TEASES, LATE, COMFORTS, COMFORTS_LATE, correct, shot, blast, wrong, perfect, begin, audio, output: () => bus, setSound(on) { soundOn = on; }, setKind(on) { kind = on; }, count: () => bits.length };
})();
