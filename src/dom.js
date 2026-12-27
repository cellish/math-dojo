/* Small DOM helpers shared by the two ways of answering (app.js: writing, round.js: one of four). */
window.Dom = (function () {
  'use strict';
  // ---- math as DOM (no innerHTML: the answer is what the person typed) ----
  const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; };
  // Things only shown by position (an exponent, a fraction) keep a hidden sign, so a screen reader and a copy still get it.
  const sign = (t) => el('span', 'vh', t);
  /* renderMath(box, text, caretAt): text as in algebra.js, plus × ÷ and =. caretAt: the caret's place, an index into text.
   * Fractions are stacked (written on one line, 2/3x could be read as 2/(3x)); brackets around a whole numerator or
   * denominator are only needed on one line, so they become hidden signs. */
  function renderMath(box, text, caretAt = -1) {
    box.replaceChildren();
    let drawn = false;   // the innermost place draws the caret first: after an exponent, typing goes on in the exponent
    const caret = (to, i) => { if (i === caretAt && !drawn) { drawn = true; to.append(el('span', 'caret')); } };
    const digits = (to, i, end) => { while (i < end && /\d/.test(text[i])) { caret(to, i); to.append(text[i++]); } caret(to, i); return i; };
    const FRAC = /^(\([^()]*\)|\d*√\d+|\d+[a-z]*|[a-z]+)\/(\([^()]*\)|√\d*|\d*)/;
    function part(to, i, end) {   // one side of a fraction
      if (text[i] !== '(') return run(to, i, end);
      caret(to, i); to.append(sign('(')); run(to, i + 1, end - 1); to.append(sign(')')); caret(to, end);
    }
    function run(to, i, end) {
      const start = i;
      while (i < end) {
        // ÷(3x): written without brackets by hand, though ÷3x could be read as (÷3)×x
        if (caretAt < 0 && text[i - 1] === '÷' && /^\(\d*[a-z][a-z\d^]*\)/.test(text.slice(i, end))) {
          const stop = text.indexOf(')', i);
          to.append(sign('(')); run(to, i + 1, stop); to.append(sign(')')); i = stop + 1;
          continue;
        }
        // ÷(1/4): the brackets keep the text unambiguous; a stacked fraction does not need them
        if (caretAt < 0 && /^\(\d+\/\d+\)/.test(text.slice(i, end))) {
          const stop = text.indexOf(')', i);
          to.append(sign('(')); run(to, i + 1, stop); to.append(sign(')')); i = stop + 1;
          continue;
        }
        const fr = FRAC.exec(text.slice(i, end));
        if (fr) {
          const f = el('span', 'frac'), top = el('span', 'num'), low = el('span', 'den'), slash = i + fr[1].length;
          part(top, i, slash); i += fr[0].length; part(low, slash + 1, i);
          f.append(top, sign('/'), low); to.append(f);
          continue;
        }
        caret(to, i);
        const ch = text[i];
        if (ch === '^') { const sup = el('sup'); to.append(sign('^'), sup); i = digits(sup, i + 1, end); continue; }
        if (ch === '√') { const r = el('span', 'root'), under = el('span', 'under'); r.append('√', under); to.append(r); i = digits(under, i + 1, end); continue; }
        if ('+-±×÷=:'.includes(ch)) to.append(el('span', i > start && !'(=,×÷:'.includes(text[i - 1]) ? 'op' : '', ch === '-' ? '−' : ch));
        else if (ch === ',') to.append('、');
        else to.append(/[a-z]/.test(ch) ? el('i', '', ch) : ch);
        i++;
      }
      caret(to, end);
    }
    run(box, 0, text.length);
  }
  const math = (text, tag = 'span') => { const e = el(tag, 'math'); renderMath(e, text); return e; };

  // Draw the red circle around `content`, inside `box` (the positioned parent of the svg). In pixels rather than a
  // stretched viewBox, which would distort the pen width (a non-scaling stroke breaks the pathLength of the animation).
  function drawMaru(svg, box, content) {
    const row = box.getBoundingClientRect(), r = document.createRange();
    r.selectNodeContents(content);
    const t = r.getBoundingClientRect(), w = Math.max(t.width + 56, 120), h = row.height * 1.12;
    const x0 = t.left - row.left + t.width / 2 - w / 2, y0 = (row.height - h) / 2;
    const at = (x, y) => `${(x0 + x * w).toFixed(1)} ${(y0 + y * h).toFixed(1)}`;
    svg.firstElementChild.setAttribute('d',
      `M${at(.59, .05)}C${at(.28, 0)} ${at(.02, .2)} ${at(.02, .52)}C${at(.02, .83)} ${at(.25, .97)} ${at(.52, .96)}C${at(.8, .95)} ${at(.99, .78)} ${at(.98, .47)}C${at(.97, .18)} ${at(.72, .02)} ${at(.45, .08)}`);
  }


  // The answer to an equation is shown as x=3, though only 3 is chosen or typed
  const answerText = (p, t) => { const v = p.unknown ? p.unknown.split(',') : []; return v.length === 2 ? t.split(',').map((n, i) => `${v[i]}=${n}`).join(',') : (v.length ? v[0] + '=' : '') + t; };

  // Words with maths in braces: '点 {(3,-1)} を通る'
  function words(text) {
    const line = el('span', 'given');
    text.split(/[{}]/).forEach((s, i) => line.append(i % 2 ? math(s) : s));
    return line;
  }

  // A whole question: "x = −3 のとき" above the expression when values are given
  function problem(p) {
    const box = el('span', 'question');
    if (p.label) box.append(el('span', 'label', p.label));   // in a set of mixed steps
    if (p.given) { const g = el('span', 'given'); g.append(math(p.given), ' のとき'); box.append(g); }
    if (p.note) box.append(words(p.note));
    const lines = p.text.split(';');
    if (lines.length === 1) box.append(math(p.text));
    else {   // two equations, held together by a brace
      const sys = el('span', 'system'), both = el('span', 'both');
      const brace = el('span', 'brace', '{'); brace.setAttribute('aria-hidden', 'true');
      both.append(math(lines[0]), sign(';'), math(lines[1]));
      sys.append(brace, both); box.append(sys);
    }
    return box;
  }

  // The worked answer, then the answer.
  function work(p) {
    const dl = el('dl', 'work');
    const row = (name, text, cls) => { const dd = el('dd', cls || ''); dd.append(math(text)); dl.append(el('dt', '', name), dd); return dd; };
    for (const e of Drills.explain(p)) {
      if (e.say) dl.append(el('dt', '', e.name), el('dd', 'say', e.say));
      else { const dd = row(e.name, e.from); if (e.to && e.to !== e.from) dd.append(el('span', 'math eq', '='), math(e.to)); }
    }
    row('答え', answerText(p, p.answer), 'final');
    return dl;
  }
  function note(r) {
    const n = el('div', 'note', r.message);
    if (r.term) n.append(math(r.term));
    return n;
  }
  function button(label, act, cls = 'btn') {
    const b = el('button', cls, label);
    b.type = 'button';
    b.addEventListener('click', act);
    return b;
  }
  /* Shrink formulas that are wider than their boxes (long ones on a phone). pairs: [[text, box], …]; all of them get the
   * scale of the widest, so that the size of a choice tells nothing. Done again when the screen is turned. */
  const fitted = new Set();
  function fit(pairs) {
    for (const p of fitted) if (!p[0][0].isConnected) fitted.delete(p);
    fitted.add(pairs); refit(pairs);
  }
  function refit(pairs) {
    for (const [t] of pairs) t.style.fontSize = '';
    const room = (b) => { const c = getComputedStyle(b); return b.clientWidth - parseFloat(c.paddingLeft) - parseFloat(c.paddingRight); };
    const scale = Math.min(...pairs.map(([t, b, less = 0]) => (room(b) - less) / t.getBoundingClientRect().width));
    if (scale > 0 && scale < 1) for (const [t] of pairs) t.style.fontSize = (scale * 0.985).toFixed(3) + 'em';
  }
  window.addEventListener('resize', () => { for (const p of fitted) if (p[0][0].isConnected) refit(p); else fitted.delete(p); });
  const tease = (t) => el('p', t.kind ? 'tease kind' : 'tease level' + t.level, t.text);
  return { el, fit, refit, tease, renderMath, math, problem, answerText, drawMaru, work, note, button };
})();
