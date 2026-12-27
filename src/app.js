/* Screens, answer entry and records. The mathematics is in algebra.js and drills.js. */
(function () {
  'use strict';
  const $ = (id) => document.getElementById(id);
  const COUNT = 10, MAX_LEN = 24, NEXT_MS = 850;
  const D = window.Drills, { el, renderMath, math, problem, button: btn } = window.Dom;
  const FALL_COUNT = 20;
  const WEAK = { id: 'weak', title: '苦手な問題' };   // stands in for a step: a set mixed from the steps in store.data.weak
  const GAMES = { fall: Fall, shoot: Shoot };
  const recordKey = (step, mode, speed) => `${step.id}/${mode === 'shoot' ? 'shoot-' : ''}${speed}`;
  const stepOf = (p) => D.STEPS.find((s) => s.id === p.step);

  const isPlain = (o) => !!o && typeof o === 'object' && !Array.isArray(o);
  const store = DojoUI.createStore({
    key: DojoUI.keyName('algebra', 'progress', 1),
    // best: {stepId: {right, sec}} (writing); fall: {'stepId/speed': {right, score}} (and 'stepId/shoot-speed'); slips: {kind: count}; weak: {stepId: points} (weak.js)
    defaults: { best: {}, fall: {}, slips: {}, prefs: { mode: 'fall', speed: 'slow', sound: 'on', drums: 'on', miss: 'tease', course: 'j1' } },
    normalize(d) {
      const best = {}, fall = {}, slips = {}, pf = isPlain(d.prefs) ? d.prefs : {};
      for (const [k, v] of Object.entries(isPlain(d.fall) ? d.fall : {})) {
        if (isPlain(v) && Number.isInteger(v.right) && v.right >= 0 && v.right <= FALL_COUNT && Number.isFinite(v.score)) fall[k] = { right: v.right, score: v.score };
      }
      const prefs = { mode: ['write', 'shoot'].includes(pf.mode) ? pf.mode : 'fall', speed: pf.speed in Round.SPEEDS ? pf.speed : 'slow', sound: pf.sound === 'off' ? 'off' : 'on', drums: pf.drums === 'off' ? 'off' : 'on', miss: pf.miss === 'cheer' ? 'cheer' : 'tease', course: D.COURSES.some((c) => c.id === pf.course) ? pf.course : 'j1' };
      for (const [k, v] of Object.entries(isPlain(d.best) ? d.best : {})) {
        if (isPlain(v) && Number.isInteger(v.right) && v.right >= 0 && v.right <= COUNT && Number.isFinite(v.sec)) best[k] = { right: v.right, sec: v.sec };
      }
      for (const [k, v] of Object.entries(isPlain(d.slips) ? d.slips : {})) if (Number.isInteger(v) && v > 0) slips[k] = v;
      const weak = isPlain(d.weak) ? Weak.normalize(d.weak) : Weak.fromRecords(best, fall);
      return Object.assign({}, d, { best, fall, slips, weak, prefs });
    },
  });

  const clock = (sec) => `${Math.floor(sec / 60)}分${String(Math.round(sec) % 60).padStart(2, '0')}秒`;

  function show(id) {
    document.body.dataset.page = id;   // the bar at the top differs on a phone
    for (const s of ['home', 'drill', 'fall', 'result']) $(s).hidden = s !== id;
    $('quit').hidden = $('progress').hidden = id !== 'drill' && id !== 'fall';
    $('pause').hidden = $('score').hidden = id !== 'fall';
    window.scrollTo(0, 0);
  }

  // ---- home ----
  function home() {
    clearTimeout(run && run.timer); run = null;
    if (game) game.stop();
    document.querySelectorAll('.begin').forEach((n) => n.remove());
    game = null;
    const { mode, speed, course } = store.data.prefs, falling = mode !== 'write';
    press('mode', mode); press('speed', speed); press('course', course);
    $('speed').hidden = !falling;
    $('lead').textContent = falling ? GAMES[mode].about(speed) : '答えを自分で入力します。10問で1組、時間の制限はありません。';
    const weak = Weak.steps(store.data.weak), names = weak.slice(0, 3).map((s) => `「${s.title}」`).join('');
    $('weak').disabled = !weak.length;
    $('weak').replaceChildren(el('b', '', `苦手な問題だけの${falling ? FALL_COUNT : COUNT}問`),
      el('span', '', weak.length ? names + (weak.length > 3 ? `ほか${weak.length - 3}段階` : '') : '間違えた段階が、ここに集まります。'));
    const row = (step) => {
      const li = el('li'), b = el('button'), best = el('span', 'best');
      const total = falling ? FALL_COUNT : COUNT, rec = falling ? store.data.fall[recordKey(step, mode, speed)] : store.data.best[step.id];
      b.type = 'button';
      if (rec) best.append(el('b', '', D.rank(rec.right, total)), falling ? `${rec.score}点` : `${rec.right}/${total} ${clock(rec.sec)}`);
      else if (falling && Round.SPEEDS[speed].wait) best.textContent = '';
      else best.textContent = 'まだ記録なし';
      b.append(el('span', 'name', step.title), problem({ given: step.given, note: step.note, text: step.example }), best);
      b.addEventListener('click', () => play(step));
      b.dataset.step = step.id;
      li.append(b);
      return li;
    };
    $('steps').replaceChildren(...D.PHASES.filter((ph) => ph.course === course).map((ph) => {
      const sec = el('section', 'phase'), ol = el('ol', 'steps');
      ol.append(...ph.steps.map(row));
      sec.append(el('h2', '', ph.title), ol);
      return sec;
    }));
    show('home');
  }

  function press(id, v) { $(id).querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === v))); }
  $('course').append(...D.COURSES.map((c) => { const b = el('button', '', c.title); b.type = 'button'; b.dataset.v = c.id; return b; }));
  for (const id of ['mode', 'speed', 'course']) $(id).addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (b) { store.data.prefs[id] = b.dataset.v; store.save(); home(); }
  });

  $('weak').addEventListener('click', () => play(WEAK));

  function newSet(step, n) {
    const rng = D.seeded(crypto.getRandomValues(new Uint32Array(1))[0]);
    return step === WEAK ? D.makeMixed(store.data.weak, n, rng) : D.makeSet(step, n, rng);
  }
  function mark(step, p, ok) { store.data.weak = Weak.after(store.data.weak, p.step, ok, step === WEAK); store.save(); }
  function countSlip(kind) { store.data.slips[kind] = (store.data.slips[kind] || 0) + 1; store.save(); }

  // `list`: problems to do again (no record is kept, and they wait at the line)
  const cheerNodes = (c) => [c.text, ...(c.from ? [el('small', '', c.from)] : [])];
  function play(step, list) {
    const node = el('p', 'begin');
    node.append(...cheerNodes(Effects.begin()));
    if (store.data.prefs.mode !== 'write') {
      pickOne(step, list);
      $('stage').prepend(node);   // behind the problems, and gone by itself
      setTimeout(() => node.remove(), 2200);
    } else {
      start(step, list);
      $('feedback').replaceChildren(node);   // until the first message takes its place
    }
  }

  // ---- one of four: falling problems, or answers to shoot ----
  let game = null;
  function pickOne(step, list) {
    const { mode } = store.data.prefs, speed = list ? 'wait' : store.data.prefs.speed;
    show('fall');
    game = GAMES[mode].start({
      list: list || newSet(step, FALL_COUNT), speed, weightOf: (p) => stepOf(p).weight,
      onProgress: drawDots,
      onSlip: (kind) => { if (!list) countSlip(kind); },
      onMark: (p, ok) => { if (!list) mark(step, p, ok); },
      onEnd(r) {
        game = null;
        const right = r.marks.filter(Boolean).length, total = r.marks.length;
        let line = `正解 ${right} / ${total}問、${r.score}点、最大 ${r.maxCombo} コンボ`;
        if (!list && step !== WEAK && !Round.SPEEDS[speed].wait) {
          const k = recordKey(step, mode, speed), old = store.data.fall[k];
          if (!old || r.score > old.score) { store.data.fall[k] = { right, score: r.score }; store.saveNow(); if (old) line += '。自己ベストを更新しました'; }
        }
        showResult({ step, right, total, line, missed: r.missed, review: !!list });
      },
    });
  }

  // ---- writing ----
  let run = null;   // {step, list, i, marks, missed, text, caret, phase: 'input' | 'correct' | 'shown', tries, sec, from, timer, review}
  function start(step, list) {
    run = { step, list: list || newSet(step, COUNT), review: !!list, i: 0, marks: [], missed: [], sec: 0 };
    show('drill');
    ask();
    $('answer').focus({ preventScroll: true });
  }
  function ask() {
    const { letters } = stepOf(run.list[run.i]);
    if (letters !== run.letters) { run.letters = letters; buildPad(letters); }
    Object.assign(run, { text: '', caret: 0, phase: 'input', tries: 0, from: performance.now() });
    $('ask').textContent = run.list[run.i].ask ? run.list[run.i].ask : run.list[run.i].judge === 'factor' ? '次の式を因数分解しなさい。' : run.list[run.i].given ? '式の値を求めなさい。' : '次の式を計算しなさい。';
    const text = problem(run.list[run.i]);
    $('problem').replaceChildren(text);
    Dom.fit([[text, $('problem')]]);
    renderMath($('eqsign'), run.list[run.i].judge === 'pair' ? '(x,y)=' : Dom.answerText(run.list[run.i], '') || '=');
    $('drill').className = '';
    $('feedback').replaceChildren();
    draw(); drawProgress();
  }
  function draw() {
    renderMath($('answer'), run.text, run.caret);
    $('enter').textContent = run.phase === 'input' ? '答える' : '次へ';
    const c = $('answer').querySelector('.caret');
    if (c) c.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function drawProgress() {
    drawDots(run.marks, run.i, run.list.length);
  }
  function drawDots(marks, now, total) {
    const dots = Array.from({ length: total }, (_, k) => el('i', k < marks.length ? (marks[k] ? 'good' : 'miss') : k === now ? 'now' : ''));
    $('progress').replaceChildren(...dots, el('span', '', `${Math.min(now + 1, total)} / ${total}`));
  }
  function note(r) { $('feedback').replaceChildren(Dom.note(r)); }
  function stopClock() { run.sec += (performance.now() - run.from) / 1000; }
  function submit() {
    if (run.phase !== 'input') return next();
    if (!run.text) return;
    const p = run.list[run.i], r = D.check(p, run.text);
    if (r.status === 'correct') {
      stopClock();
      run.phase = 'correct';
      run.marks.push(run.tries === 0);
      if (!run.review && run.tries === 0) mark(run.step, p, true);
      const firsts = run.marks.length - 1 - run.marks.lastIndexOf(false);   // right at the first try, in a row
      Effects.correct($('answer'), Math.max(1, firsts));
      $('drill').className = 'done correct';
      Dom.drawMaru($('maru'), $('answer').parentElement, $('answer'));
      $('feedback').replaceChildren(el('div', '', '正解です。'));
      run.timer = setTimeout(next, NEXT_MS);
    } else if (r.status === 'wrong') {
      const tease = Dom.tease(Effects.wrong());
      if (!run.review) countSlip(r.kind);
      if (++run.tries === 1) { if (!run.review) mark(run.step, p, false); run.missed.push({ p, got: run.text }); note(r); $('feedback').prepend(tease); }
      else { stopClock(); run.phase = 'shown'; run.marks.push(false); $('drill').className = 'done'; $('feedback').replaceChildren(tease, Dom.work(p)); }
    } else note(r);
    draw(); drawProgress();
  }
  function next() {
    clearTimeout(run.timer);
    if (++run.i < run.list.length) ask(); else finish();
  }

  // ---- entry: a string and a caret, so the keypad and the keyboard do the same thing and iPad shows no software keyboard ----
  function insert(s) {
    if (run.phase !== 'input' || run.text.length + s.length > MAX_LEN) return;
    run.text = run.text.slice(0, run.caret) + s + run.text.slice(run.caret);
    run.caret += s.length; draw();
  }
  const EDIT = {
    back() { if (run.caret) { run.text = run.text.slice(0, run.caret - 1) + run.text.slice(run.caret); run.caret--; } },
    left() { if (run.caret) run.caret--; },
    right() { if (run.caret < run.text.length) run.caret++; },
    clear() { run.text = ''; run.caret = 0; },
  };
  function edit(name) { if (run.phase === 'input') { EDIT[name](); draw(); } }

  function buildPad(letters) {
    const L = letters.length > 1 ? letters : [letters[0], ''];
    const key = (label, act, cls, aria) => {
      const b = el('button', cls || 'math'); b.type = 'button'; b.append(label);
      if (aria) b.setAttribute('aria-label', aria);
      b.addEventListener('pointerdown', (e) => e.preventDefault());   // keep the focus (and the Enter key) on the answer
      b.addEventListener('click', act);
      return b;
    };
    const put = (s) => key(s === '-' ? '−' : s, () => insert(s), 'math');
    const power = (n) => { const b = el('span'); b.append('□', el('sup', '', n)); return b; };
    const letter = (s) => {
      if (s === '^') return key(power('n'), () => insert('^'), 'math', '累乗');
      const k = key('√×,±'.includes(s) ? s : el('i', '', s), () => insert(s), 'math'); if (!s) k.style.visibility = 'hidden'; return k; };
    const enter = key('答える', submit, 'enter'); enter.id = 'enter';
    $('pad').replaceChildren(
      put('7'), put('8'), put('9'), letter(L[0]), letter(L[1]),
      put('4'), put('5'), put('6'), put('+'), put('-'),
      put('1'), put('2'), put('3'), put('('), put(')'),
      put('0'), L[2] ? letter(L[2]) : key(power('2'), () => insert('^2'), 'math', '2乗'), key('←', () => edit('left'), 'fn sym', 'カーソルを左へ'), key('→', () => edit('right'), 'fn sym', 'カーソルを右へ'), key('⌫', () => edit('back'), 'fn sym', '1文字消す'),
      key('全部消す', () => edit('clear'), 'fn small'), key('/', () => insert('/'), 'math', '分数の線'), enter);
  }

  document.addEventListener('keydown', (e) => {
    if (!run || $('drill').hidden || e.metaKey || e.ctrlKey || e.altKey || e.isComposing) return;
    // Buttons reached with Tab, and the settings menu, keep their own keys.
    if (e.target.closest && e.target.closest('.top') || (e.target.tagName === 'BUTTON' && (e.key === 'Enter' || e.key === ' '))) return;
    let k = e.key.length === 1 ? Algebra.normalize(e.key) : e.key;
    if (k === '*') k = run.letters.includes('×') ? '×' : '';
    if (k === 'p' && run.letters.includes('±')) k = '±';   // p for plus-minus
    if (k === 'r' && run.letters.includes('√')) k = '√';   // no √ on a keyboard; r for root
    if (k === 'Enter') { if (!e.repeat) submit(); }
    else if (k === 'Backspace') edit('back');
    else if (k === 'ArrowLeft') edit('left');
    else if (k === 'ArrowRight') edit('right');
    else if (/^[0-9a-z√×,±+\-()^/]$/.test(k)) insert(k);
    else return;
    e.preventDefault();
  });

  // ---- result ----
  function finish() {
    const { step, marks, review, missed } = run, total = marks.length, right = marks.filter(Boolean).length, sec = Math.round(run.sec);
    let line = `1回で正解 ${right} / ${total}問、${clock(sec)}`;
    if (!review && step !== WEAK) {
      const old = store.data.best[step.id];
      if (!old || right > old.right || (right === old.right && sec < old.sec)) {
        store.data.best[step.id] = { right, sec }; store.saveNow();
        if (old) line += '。自己ベストを更新しました';
      }
    }
    run = null;
    showResult({ step, right, total, line, missed, review });
  }
  function showResult({ step, right, total, line, missed, review }) {
    if (!review && step !== WEAK && right === total) { store.data.weak = Weak.cleared(store.data.weak, step.id); store.save(); }
    const left = Weak.steps(store.data.weak).length;
    if (!review && step === WEAK) line += left ? `。残りの苦手は${left}段階です` : '。苦手な問題が、なくなりました';
    $('resultTitle').textContent = review ? '直しが終わりました' : `${step.title}: ランク ${D.rank(right, total)}`;
    $('resultLine').textContent = line + '。';
    const mine = step === WEAK ? [] : D.PHASES.filter((ph) => ph.course === D.PHASES.find((x) => x.steps.includes(step)).course).flatMap((ph) => ph.steps);
    const following = mine[mine.indexOf(step) + 1];
    const acts = [];
    if (missed.length) acts.push(btn(`間違えた${missed.length}問を直す`, () => play(step, missed.map((m) => m.p)), 'btn main'));
    if (step !== WEAK || left) acts.push(btn('もう一度(新しい問題)', () => play(step), missed.length ? 'btn' : 'btn main'));
    if (following) acts.push(btn(`次の段階「${following.title}」`, () => play(following)));
    acts.push(btn('段階の一覧', home, acts.length ? 'btn' : 'btn main'));
    $('resultActions').replaceChildren(...acts);
    $('missed').replaceChildren();
    if (missed.length) {
      const t = el('table', 'missed'), head = el('tr');
      t.append(el('caption', '', '間違えた問題'));
      for (const h of ['問題', 'あなたの答え', '正しい答え']) { const th = el('th', '', h); th.scope = 'col'; head.append(th); }
      t.append(head);
      for (const m of missed) { const tr = el('tr'), q = el('td'); q.append(problem(m.p)); tr.append(q); for (const s of [m.got, m.p.answer]) tr.append(s === null ? el('td', '', '時間切れ') : math(Dom.answerText(m.p, s), 'td')); t.append(tr); }
      $('missed').append(t);
    }
    show('result');
    $('resultTitle').focus({ preventScroll: true });
    $('cheer').hidden = right !== total;
    if (right === total) {
      const said = el('span', 'cheer-from');
      said.append(...cheerNodes(Effects.perfect(!review)));
      $('cheer').replaceChildren(said);
      if (!review) {   // doing the missed ones again earns no rank
        const s = el('span', 'cheer-s', 'やったー! Sだ! '), sss = el('span', 'sss');
        sss.append(...'SSS'.split('').map((c) => el('b', '', c)), '!');
        s.append(sss); $('cheer').prepend(s);
      }
    }
  }

  // ---- settings ----
  const seg = $('theme');
  const markTheme = () => seg.querySelectorAll('button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.v === DojoUI.theme.get())));
  seg.addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { DojoUI.theme.set(b.dataset.v); markTheme(); } });
  markTheme();
  const setSound = (v) => { press('sound', v); Effects.setSound(v === 'on'); };
  $('sound').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { store.data.prefs.sound = b.dataset.v; store.save(); setSound(b.dataset.v); } });
  setSound(store.data.prefs.sound);
  const setDrums = (v) => { press('drums', v); Beat.setOn(v === 'on'); };
  $('drums').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { store.data.prefs.drums = b.dataset.v; store.save(); setDrums(b.dataset.v); } });
  setDrums(store.data.prefs.drums);
  const setMiss = (v) => { press('miss', v); Effects.setKind(v === 'cheer'); };
  $('miss').addEventListener('click', (e) => { const b = e.target.closest('button'); if (b) { store.data.prefs.miss = b.dataset.v; store.save(); setMiss(b.dataset.v); } });
  setMiss(store.data.prefs.miss);
  DojoUI.menu.init();
  $('quit').addEventListener('click', home);
  home();
})();
