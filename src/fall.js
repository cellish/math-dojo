/* Falling problems, after Voicing Dojo: answer the lowest one before it reaches the line.
 * The next problem is already visible above, so a quick player can read ahead. */
window.Fall = (function () {
  'use strict';
  const { el, math, problem, answerText, drawMaru, work, note, button } = window.Dom;
  const $ = (id) => document.getElementById(id);

  // sec: from the top to the line, for a step of weight 1. Time, not pixels, so every screen height is equally hard.
  const SPEEDS = {
    wait: { sec: 9, bpm: 120, wait: true, about: '問題が線で止まって、答えるまで待ちます。20問で1組、点の記録は残りません。' },
    slow: { sec: 14, bpm: 120, about: '線に着く前に、下の4つから答えを選びます。20問で1組です。' },
    normal: { sec: 9, bpm: 132, about: '線に着く前に、下の4つから答えを選びます。20問で1組です。' },
    fast: { sec: 4.5, bpm: 152, about: '線に着く前に、下の4つから答えを選びます。20問で1組です。' },
  };
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GAP = 0.6;       // the next problem enters when the one before it has come this far
  const LOCK_MS = 250;   // a double tap must not answer the next problem too

  // Smaller type for long answers, so that four fit side by side on an iPad
  const sizeOf = (t) => (t.length > 14 ? ' longer' : t.length > 11 ? ' long' : '');

  // Answers too long for two in a row on a phone. One arrangement for the whole set, so the buttons do not jump about.
  const stacks = (p) => answerText(p, p.answer).length > 16;

  /* start({list, speed, weightOf, onProgress, onSlip, onMark, onEnd}) → {stop}. weightOf(problem): how long it falls */
  function start(o) {
    const stage = $('stage'), panel = $('panel'), box = $('choices'), pauseBtn = $('pause');
    const speed = SPEEDS[o.speed];
    // All move at the pace of the lowest one, so that a quick problem never overtakes a slow one below it
    const fallSec = () => speed.sec * (blocks.length ? o.weightOf(blocks[0].p) : 1);
    const marks = [], missed = [];
    let blocks = [], born = 0, score = 0, combo = 0, maxCombo = 0;
    let state = 'play';   // 'play' | 'pause' | 'review' (stopped, showing why it was wrong) | 'over'
    let last = 0, raf = 0, lockUntil = 0, options = [], onNext = null, endTimer = 0;

    function spawn() {
      const p = o.list[born++], node = el('div', 'block'), text = problem(p);
      node.dataset.judge = p.judge || '';
      node.append(text);
      stage.append(node);
      Dom.fit([[text, stage, 48]]);   // 48: the padding of the block and a little air
      blocks.push({ p, node, text, at: 0 });
      if (blocks.length === 1) activate();
    }
    function activate() {
      const b = blocks[0];
      b.node.classList.add('active');
      options = Drills.choices(b.p, Math.random);
      box.replaceChildren(...options.map((t, i) => {
        const c = button('', () => answer(i), 'choice' + sizeOf(t));
        c.append(el('kbd', '', String(i + 1)), math(answerText(b.p, t)));
        return c;
      }));
      Dom.fit([...box.children].map((c) => [c.lastChild, c]));
      o.onProgress(marks, marks.length, o.list.length);
    }
    function place(b) {
      // The block's lower edge meets the line at 1; it starts just above the stage
      const h = b.node.offsetHeight, travel = stage.clientHeight - 28;
      // Down a step on every beat; the time to the line is the same as without it
      const at = Math.min(1, b.at + (calm.matches || b.at >= 1 ? 0 : Beat.lead() / fallSec()));
      b.node.style.transform = `translate(-50%, ${at * travel - h}px)`;
    }
    function drums() { Beat.tempo(speed.bpm, combo); Beat.start(Effects.audio(), Effects.output()); }
    function showScore() { $('score').replaceChildren(el('b', '', `${score}点`), combo > 1 ? `${combo} コンボ` : ''); }

    function frame(now) {
      raf = requestAnimationFrame(frame);
      const dt = Math.min(0.1, (now - last) / 1000); last = now;
      if (state !== 'play') return;
      const held = speed.wait && blocks.length && blocks[0].at >= 1;
      const sec = fallSec();
      if (!held) for (const b of blocks) b.at = Math.min(1, b.at + dt / sec);
      if (born < o.list.length && (!blocks.length || blocks[blocks.length - 1].at >= GAP)) spawn();
      blocks.forEach(place);
      if (blocks.length && blocks[0].at >= 1 && !speed.wait) miss(null);
    }

    function answer(i) {
      if (state !== 'play' || !blocks.length || performance.now() < lockUntil || !options[i]) return;
      const b = blocks[0], r = Drills.check(b.p, options[i]);
      if (r.status !== 'correct') return miss(i, r);
      combo++; maxCombo = Math.max(maxCombo, combo); Beat.tempo(speed.bpm, combo);
      score += 100 + (speed.wait ? 0 : Math.round((1 - b.at) * 5) * 10);   // up to +50 for answering high up
      marks.push(true); o.onMark(b.p, true);
      const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
      svg.setAttribute('class', 'maru'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('pathLength', '1');
      svg.append(path); b.node.append(svg);
      place(b);
      drawMaru(svg, b.node, b.text);
      b.node.classList.add('hit');
      Effects.correct(b.node, combo);
      Beat.follow(Effects.audio(), Effects.output());
      setTimeout(() => b.node.remove(), 650);
      advance();
    }

    // Wrong or too late: everything stops until the person has read why. Falling again while reading would teach nothing.
    function miss(i, r) {
      const b = blocks[0], got = i === null ? null : options[i];
      state = 'review'; combo = 0; showScore(); Beat.stop();   // quiet, for reading
      const tease = Dom.tease(Effects.wrong(i === null));
      marks.push(false); missed.push({ p: b.p, got }); o.onMark(b.p, false);
      if (r) o.onSlip(r.kind);
      [...box.children].forEach((c, k) => {
        c.disabled = true;
        if (options[k] === b.p.answer) c.classList.add('right'); else if (k === i) c.classList.add('wrong');
      });
      const head = el('p', 'panel-problem');
      const again = problem(b.p);
      head.append(again);
      const go = button('次へ', () => onNext(), 'btn main');
      onNext = () => {
        onNext = null; closePanel(); b.node.remove(); state = 'play';
        advance();
        if (state === 'play') drums();
      };
      panel.replaceChildren(tease, head, note(r || { message: '線に着きました。答えはこうなります。' }), work(b.p), go);
      panel.hidden = false;
      Dom.fit([[again, panel]]);
      o.onProgress(marks, marks.length - 1, o.list.length);   // still on this problem while its answer is shown
      go.focus({ preventScroll: true });
    }

    function advance() {
      blocks.shift();
      lockUntil = performance.now() + LOCK_MS;
      showScore();
      if (blocks.length) activate();
      else if (born < o.list.length) spawn();
      else {
        state = 'over'; Beat.stop(); box.replaceChildren(); pauseBtn.disabled = true;
        o.onProgress(marks, marks.length, o.list.length);
        endTimer = setTimeout(() => { stop(); o.onEnd({ marks, missed, score, maxCombo }); }, 700);
      }
    }

    // A hidden button keeps the focus until the next repaint and would swallow the next key
    function closePanel() { if (panel.contains(document.activeElement)) document.activeElement.blur(); panel.hidden = true; }

    function pause() {
      if (state !== 'play') return;
      state = 'pause'; Beat.stop();
      stage.classList.add('paused'); box.classList.add('paused');   // hidden, so pausing gives no extra time to think
      const go = button('再開', resume, 'btn main');
      panel.replaceChildren(el('p', 'panel-problem', '一時停止中'), go);
      panel.hidden = false; pauseBtn.textContent = '再開';
      go.focus({ preventScroll: true });
    }
    function resume() {
      if (state !== 'pause') return;
      state = 'play'; drums(); closePanel(); pauseBtn.textContent = '一時停止';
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
      stage.querySelectorAll('.block').forEach((n) => n.remove());
    }

    stage.querySelectorAll('.block').forEach((n) => n.remove());
    stage.classList.remove('paused'); box.classList.remove('paused');
    panel.hidden = true; pauseBtn.disabled = false; pauseBtn.textContent = '一時停止';
    document.addEventListener('keydown', onKey);
    document.addEventListener('visibilitychange', pause);
    window.addEventListener('blur', pause);
    pauseBtn.addEventListener('click', onPause);
    gear.addEventListener('click', pause);
    box.classList.toggle('stack', o.list.some(stacks));
    showScore();
    spawn();
    drums();
    last = performance.now();
    raf = requestAnimationFrame(frame);
    return { stop };
  }

  return { SPEEDS, sizeOf, stacks, start };
})();
