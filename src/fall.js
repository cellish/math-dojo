/* Falling problems, after Voicing Dojo: answer the lowest one before it reaches the line.
 * The next problem is already visible above, so a quick player can read ahead. The rest of the game is in round.js. */
window.Fall = (function () {
  'use strict';
  const { el, math, problem, answerText, drawMaru, button } = window.Dom;
  const calm = window.matchMedia('(prefers-reduced-motion: reduce)');
  const GAP = 0.6;       // the next problem enters when the one before it has come this far
  const about = (speed) => (Round.SPEEDS[speed].wait ? '問題が線で止まって、答えるまで待ちます。20問で1組、点の記録は残りません。' : '線に着く前に、下の4つから答えを選びます。20問で1組です。');

  // Smaller type for long answers, so that four fit side by side on an iPad
  const sizeOf = (t) => (t.length > 14 ? ' longer' : t.length > 11 ? ' long' : '');

  // Answers too long for two in a row on a phone. One arrangement for the whole set, so the buttons do not jump about.
  const stacks = (p) => answerText(p, p.answer).length > 16;

  function field(g) {
    const { stage, box, speed, list } = g;
    // All move at the pace of the lowest one, so that a quick problem never overtakes a slow one below it
    const fallSec = () => g.secOf(blocks[0].p);
    let blocks = [], born = 0, current = 0;   // blocks[current] is the one to answer: 1 only between an answer and the next problem

    function spawn() {
      const p = list[born++], node = el('div', 'block'), text = problem(p);
      node.dataset.judge = p.judge || '';
      node.append(text);
      stage.append(node);
      Dom.fit([[text, stage, 48]]);   // 48: the padding of the block and a little air
      blocks.push({ p, node, text, at: 0 });
    }
    function place(b) {
      // The block's lower edge meets the line at 1; it starts just above the stage
      const h = b.node.offsetHeight, travel = stage.clientHeight - 28;
      // Down a step on every beat; the time to the line is the same as without it
      const at = Math.min(1, b.at + (calm.matches || b.at >= 1 ? 0 : Beat.lead() / fallSec()));
      b.node.style.transform = `translate(-50%, ${at * travel - h}px)`;
    }
    const clear = () => stage.querySelectorAll('.block').forEach((n) => n.remove());

    clear();
    box.classList.toggle('stack', list.some(stacks));
    return {
      late: '線に着きました。答えはこうなります。',
      next(p) {
        blocks = blocks.slice(current); current = 1;
        if (!blocks.length) spawn();
        blocks[0].node.classList.add('active');
        box.replaceChildren(...g.options.map((t, i) => {
          const c = button('', () => g.answer(i), 'choice' + sizeOf(t));
          c.append(el('kbd', '', String(i + 1)), math(answerText(p, t)));
          return c;
        }));
        Dom.fit([...box.children].map((c) => [c.lastChild, c]));
      },
      move(dt) {
        const held = speed.wait && blocks[0].at >= 1, sec = fallSec();
        if (!held) for (const b of blocks) b.at = Math.min(1, b.at + dt / sec);
        if (born < list.length && blocks[blocks.length - 1].at >= GAP) spawn();
        blocks.forEach(place);
        return blocks[0].at >= 1 && !speed.wait;
      },
      early: () => 1 - blocks[0].at,
      right(i, combo) {
        const b = blocks[0];
        const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), path = document.createElementNS(svg.namespaceURI, 'path');
        svg.setAttribute('class', 'maru'); svg.setAttribute('aria-hidden', 'true'); path.setAttribute('pathLength', '1');
        svg.append(path); b.node.append(svg);
        place(b);
        drawMaru(svg, b.node, b.text);
        b.node.classList.add('hit');
        Effects.correct(b.node, combo);
        setTimeout(() => b.node.remove(), 650);
      },
      wrong(i) {
        [...box.children].forEach((c, k) => {
          c.disabled = true;
          if (g.options[k] === blocks[0].p.answer) c.classList.add('right'); else if (k === i) c.classList.add('wrong');
        });
      },
      leave() { blocks[0].node.remove(); },
      clear,
    };
  }
  return { about, sizeOf, stacks, start: (o) => Round.start(o, field) };
})();
