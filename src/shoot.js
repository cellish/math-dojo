/* Shoot the answer: the problem stands on the ground, and four UFOs bring the answers down. A shot never misses its
 * UFO, so only the calculation counts, not the aim. The rest of the game is in round.js. */
window.Shoot = (function () {
  'use strict';
  const { el, math, problem, answerText } = window.Dom;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const FLIGHT = 0.13, BOUNCE = 0.5;   // seconds: to the UFO, and until a shot thrown back has fallen
  const LASER_FROM = 5;                // right answers in a row
  const BOSS_SET = 10;                 // a set this long ends with the boss
  const about = (speed) => (Round.SPEEDS[speed].wait ? '答えを付けた UFO が、撃つまで待ちます。20問で1組、点の記録は残りません。' : 'UFO が地面に着く前に、正しい答えの UFO を撃ちます。20問で1組です。');

  function field(g) {
    const { stage, box, speed, list } = g;
    const long = list.some((p) => answerText(p, p.answer).length > 11);   // one arrangement for the whole set
    const base = el('div', 'base'), gun = el('div', 'gun'), ask = el('div', 'base-ask');
    gun.setAttribute('aria-hidden', 'true'); base.append(gun, ask);
    let ufos = [], boss = null, p = null, at = 0, clock = 0, shot = null, fitted = 0;

    // Everything is measured again in each frame, so turning the screen needs no special case
    function plan() {
      const W = stage.clientWidth, low = stage.clientHeight < 420;
      const cols = W >= 900 || (low && W > 600 && !long) ? 4 : long && W <= 640 ? 1 : 2, rows = 4 / cols;
      const cell = W / cols, w = Math.floor(boss ? Math.min(250, (W - 44) / cols - 10) : Math.min(cols === 4 ? 260 : 300, cell * (cols === 1 ? 0.88 : 0.86)));
      if (w !== fitted) {
        fitted = w;
        for (const u of ufos) u.style.width = w + 'px';
        Dom.refit(ufos.map((u) => [u.lastChild, u]));
      }
      const h = Math.max(...ufos.map((u) => u.offsetHeight)), pitch = h + (low ? 14 : 24);
      const stagger = cols === 4 && !boss ? 26 : 0, top = boss ? (low ? 38 : 58) : low ? 16 : 22, sky = stage.clientHeight - base.offsetHeight;
      const tall = rows * pitch - (pitch - h) + stagger + (boss ? 22 : 0);
      return { W, cols, rows, cell, w, h, pitch, stagger, top, sky, tall, travel: sky - top - tall - 4 };
    }
    function place() {
      const m = plan(), sec = g.secOf(p);
      const down = Math.min(1, at + (calm.matches || at >= 1 ? 0 : Beat.lead() / sec));   // on the beat, as in fall.js
      const enter = calm.matches ? 1 : Math.min(1, clock / 0.35), y0 = m.top + down * m.travel - (1 - enter) ** 2 * (m.top + m.tall + 30);
      const step = boss ? m.w + 10 : m.cell, room = boss ? Math.min(60, (m.W - step * m.cols) / 2 - 17) : (m.cell - m.w) / 2 - 3;
      const sway = (row) => (calm.matches ? 0 : Math.sin(clock * 1.1) * Math.max(0, room) * (row % 2 && !boss ? -1 : 1));
      ufos.forEach((u, i) => {
        const c = i % m.cols, r = Math.floor(i / m.cols);
        u.at = { x: m.W / 2 + (c - (m.cols - 1) / 2) * step + sway(r), y: y0 + r * m.pitch + (c % 2 ? m.stagger : 0) + m.h / 2 };
        u.style.transform = `translate(${u.at.x - m.w / 2}px, ${u.at.y - u.offsetHeight / 2}px)`;
      });
      if (boss) {
        const w = step * m.cols + 14;
        Object.assign(boss.style, { width: w + 'px', height: m.tall + 'px', transform: `translate(${m.W / 2 + sway(0) - w / 2}px, ${y0 - 14}px)` });
      }
    }
    function wipe() { if (shot) shot.node.remove(); shot = null; }
    function vanish(node, cls) { node.classList.add(cls); node.disabled = true; setTimeout(() => node.remove(), 380); }
    function clear() {
      stage.querySelectorAll('.ufo, .boss, .base, .bullet, .laser').forEach((n) => n.remove());
      stage.classList.remove('sky'); box.hidden = false;
    }

    clear();
    stage.classList.add('sky'); box.hidden = true;
    stage.append(base);
    return {
      late: 'UFO が地面に着きました。答えはこうなります。',
      next(problemNow) {
        p = problemNow; at = clock = fitted = 0; wipe();
        const text = problem(p);
        base.dataset.judge = p.judge || '';
        ask.replaceChildren(text);
        Dom.fit([[text, ask]]);
        boss = null;
        if (list.length >= BOSS_SET && p === list[list.length - 1]) {
          boss = el('div', 'boss'); boss.setAttribute('aria-hidden', 'true'); stage.insertBefore(boss, base);
        }
        ufos = g.options.map((t, i) => {
          const u = Dom.button('', () => g.answer(i), 'ufo');
          u.append(el('kbd', '', String(i + 1)), math(answerText(p, t)));
          stage.insertBefore(u, base);
          return u;
        });
        gun.style.rotate = '';
        place();
      },
      move(dt) {
        clock += dt;
        if (!speed.wait || at < 1) at = Math.min(1, at + dt / g.secOf(p));
        place();
        return at >= 1 && !speed.wait;
      },
      early: () => 1 - at,
      fire(i, ok) {
        const from = { x: stage.clientWidth / 2, y: stage.clientHeight - base.offsetHeight - 6 }, to = ufos[i].at;
        const dx = to.x - from.x, dy = to.y - from.y, laser = g.combo() >= LASER_FROM - 1;
        const turn = Math.atan2(dx, -dy);
        gun.style.rotate = turn + 'rad';
        const node = el('div', laser ? 'laser' : 'bullet');
        if (laser) { node.style.height = Math.hypot(dx, dy) + 'px'; node.style.transform = `translate(${from.x}px, ${from.y}px) rotate(${turn}rad) translateY(-100%)`; }
        stage.insertBefore(node, base);
        shot = { node, from, dx, dy, laser, ok, ufo: ufos[i], back: dx < 0 ? 1 : -1 };
        this.fly(0);
        Effects.shot(laser);
        return ok ? FLIGHT : BOUNCE;
      },
      fly(t) {
        const s = shot, k = Math.min(1, t / FLIGHT);
        if (t >= FLIGHT && !s.ok) s.ufo.classList.add('shield');
        if (s.laser) { s.node.style.opacity = t < FLIGHT ? 1 : Math.max(0, 1 - (t - FLIGHT) * 6); return; }
        const after = Math.max(0, t - FLIGHT);   // thrown back: away to the side and down
        s.node.style.transform = `translate(${s.from.x + s.dx * k + s.back * after * 260}px, ${s.from.y + s.dy * k + after * 60 + after * after * 1500}px)`;
      },
      right(i, combo) {
        wipe();
        ufos.forEach((u, k) => vanish(u, k === i ? 'boom' : 'gone'));
        if (boss) { vanish(boss, 'boom'); Effects.blast(boss); }
        Effects.correct(ufos[i], combo);
      },
      wrong(i) { wipe(); return i === null ? null : Round.picked(p, g.options[i]); },
      leave() { for (const n of [...ufos, ...(boss ? [boss] : [])]) n.remove(); },
      clear,
      plan,
    };
  }
  return { about, start: (o) => Round.start(o, field) };
})();
