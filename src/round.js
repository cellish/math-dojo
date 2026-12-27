/* A set of problems answered by picking one of four: marks, score, pause, and the explanation after a mistake. What
 * moves on the stage is the business of a field: fall.js (the problems fall) or shoot.js (the answers fly). */
window.Round = (function () {
  'use strict';
  const { el, math, problem, answerText, work, note, button } = window.Dom;
  const $ = (id) => document.getElementById(id);

  // sec: the time to answer, for a step of weight 1. Time, not pixels, so every screen height is equally hard.
  const SPEEDS = {
    wait: { sec: 9, bpm: 120, wait: true },
    slow: { sec: 14, bpm: 120 },
    normal: { sec: 9, bpm: 132 },
    fast: { sec: 4.5, bpm: 152 },
  };
  const LOCK_MS = 250;   // a double tap must not answer the next problem too

  /* start(o, makeField) → {stop, field}. o: {list, speed, weightOf, onProgress, onSlip, onMark, onEnd}; weightOf(problem):
   * how much time it needs. makeField(g) → {
   *   late: what to say when the time is over,
   *   next(p): show the next problem and its answers (g.options),
   *   move(dt) → true when the time is over,   early() → 0–1, how much time is left,
   *   fire(i, ok) → seconds until the answer counts (optional), with fly(t) called in between,
   *   right(i, combo), wrong(i): show it,   leave(): take the missed problem away,   clear(): remove everything } */
  function start(o, makeField) {
    const stage = $('stage'), panel = $('panel'), box = $('choices'), pauseBtn = $('pause');
    const speed = SPEEDS[o.speed];
    const marks = [], missed = [];
    let score = 0, combo = 0, maxCombo = 0, index = 0;
    let state = 'play';   // 'play' | 'shot' (on its way) | 'pause' | 'review' (stopped, showing why it was wrong) | 'over'
    let before = 'play', shot = null, last = 0, raf = 0, lockUntil = 0, onNext = null, endTimer = 0;
    const g = { stage, box, speed, list: o.list, options: [], answer, secOf: (p) => speed.sec * o.weightOf(p), combo: () => combo };
    const field = makeField(g);

    function ask() {
      const p = o.list[index];
      g.options = Drills.choices(p, Math.random);
      field.next(p);
      o.onProgress(marks, marks.length, o.list.length);
    }
    function drums() { Beat.tempo(speed.bpm, combo); Beat.start(Effects.audio(), Effects.output()); }
    function showScore() { $('score').replaceChildren(el('b', '', `${score}点`), ...(combo > 1 ? [el('span', '', `${combo} コンボ`)] : [])); }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (state === 'shot') {
        shot.t += dt;
        if (shot.t < shot.sec) field.fly(shot.t); else { state = 'play'; shot.done(); }
      } else if (state === 'play' && field.move(dt)) miss(null);
    }

    function answer(i) {
      if (state !== 'play' || performance.now() < lockUntil || !g.options[i]) return;
      const r = Drills.check(o.list[index], g.options[i]), ok = r.status === 'correct';
      const done = () => (ok ? hit(i) : miss(i, r)), sec = field.fire ? field.fire(i, ok) : 0;
      if (sec) { state = 'shot'; shot = { t: 0, sec, done }; } else done();
    }
    function hit(i) {
      combo++; maxCombo = Math.max(maxCombo, combo); Beat.tempo(speed.bpm, combo);
      score += 100 + (speed.wait ? 0 : Math.round(field.early() * 5) * 10);   // up to +50 for a quick answer
      marks.push(true); o.onMark(o.list[index], true);
      field.right(i, combo);
      Beat.follow(Effects.audio(), Effects.output());
      advance();
    }

    // Wrong or too late: everything stops until the person has read why. Going on while reading would teach nothing.
    function miss(i, r) {
      const p = o.list[index], got = i === null ? null : g.options[i];
      state = 'review'; combo = 0; showScore(); Beat.stop();   // quiet, for reading
      const tease = Dom.tease(Effects.wrong(i === null));
      marks.push(false); missed.push({ p, got }); o.onMark(p, false);
      if (r) o.onSlip(r.kind);
      const shown = field.wrong(i);
      const head = el('p', 'panel-problem');
      const again = problem(p);
      head.append(again);
      const go = button('次へ', () => onNext(), 'btn main');
      onNext = () => {
        onNext = null; closePanel(); field.leave(); state = 'play';
        advance();
        if (state === 'play') drums();
      };
      panel.replaceChildren(tease, head, ...(shown ? [shown] : []), note(r || { message: field.late }), work(p), go);
      panel.hidden = false;
      Dom.fit([[again, panel]]);
      o.onProgress(marks, marks.length - 1, o.list.length);   // still on this problem while its answer is shown
      go.focus({ preventScroll: true });
    }

    function advance() {
      index++;
      lockUntil = performance.now() + LOCK_MS;
      showScore();
      if (index < o.list.length) return ask();
      state = 'over'; Beat.stop(); box.replaceChildren(); pauseBtn.disabled = true;
      o.onProgress(marks, marks.length, o.list.length);
      endTimer = setTimeout(() => { stop(); o.onEnd({ marks, missed, score, maxCombo }); }, 700);
    }

    // A hidden button keeps the focus until the next repaint and would swallow the next key
    function closePanel() { if (panel.contains(document.activeElement)) document.activeElement.blur(); panel.hidden = true; }

    function pause() {
      if (state !== 'play' && state !== 'shot') return;
      before = state; state = 'pause'; Beat.stop();
      stage.classList.add('paused'); box.classList.add('paused');   // hidden, so pausing gives no extra time to think
      const go = button('再開', resume, 'btn main');
      panel.replaceChildren(el('p', 'panel-problem', '一時停止中'), go);
      panel.hidden = false; pauseBtn.textContent = '再開';
      go.focus({ preventScroll: true });
    }
    function resume() {
      if (state !== 'pause') return;
      state = before; drums(); closePanel(); pauseBtn.textContent = '一時停止';
      stage.classList.remove('paused'); box.classList.remove('paused');
    }

    function onKey(e) {
      if (e.metaKey || e.ctrlKey || e.altKey || e.repeat || (e.target.closest && e.target.closest('.dojo-pop'))) return;
      const k = e.key.normalize('NFKC'), onButton = e.target.tagName === 'BUTTON';
      if (/^[1-4]$/.test(k)) answer(Number(k) - 1);
      else if ((k === 'Enter' || k === ' ') && onButton) return;   // the button acts by itself
      else if (k === 'Enter' && onNext) onNext();
      else if (k === ' ') { if (state === 'pause') resume(); else pause(); }
      else return;
      e.preventDefault();
    }
    const onPause = () => { if (state === 'pause') resume(); else pause(); };
    const gear = document.querySelector('#gearMenu > button');

    function stop() {
      state = 'over'; Beat.stop();
      cancelAnimationFrame(raf); clearTimeout(endTimer);
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('visibilitychange', pause);
      window.removeEventListener('blur', pause);
      pauseBtn.removeEventListener('click', onPause);
      gear.removeEventListener('click', pause);
      field.clear();
    }

    stage.classList.remove('paused'); box.classList.remove('paused');
    panel.hidden = true; pauseBtn.disabled = false; pauseBtn.textContent = '一時停止';
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('blur', pause);
    pauseBtn.addEventListener('click', onPause);
    gear.addEventListener('click', pause);
    showScore();
    ask();
    drums();
    last = performance.now();
    raf = requestAnimationFrame(frame);
    return { stop, field };
  }

  const picked = (p, t) => { const line = el('p', 'picked', '撃った答え'); line.append(math(answerText(p, t))); return line; };
  return { SPEEDS, start, picked };
})();
