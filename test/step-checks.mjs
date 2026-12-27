// The checks every step must pass, 2000 random problems each. One test file per unit calls this, so node runs the units in parallel.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../src/algebra.js');
const D = require('../src/drills.js');
const eq = (a, b) => A.equal(A.parse(a), A.parse(b));

// Evaluate as plain JavaScript numbers, without the app's own parser
function value(text, at) {
  const nums = { ...at }, caps = [];
  // Each root becomes a capital letter standing for its value
  const t = text.replace(/√(\d+)/g, (_, n) => { const L = String.fromCharCode(65 + caps.length); caps.push(L); nums[L] = Math.sqrt(Number(n)); return L; });
  const js = t.replace(/×/g, '*').replace(/÷/g, '/').replace(/(\([^()]*\)|[A-Za-z]|\d+)\^(\d)/g, (_, b, e) => '(' + Array(Number(e)).fill(b).join('*') + ')')
    .replace(/([\dA-Za-z)])(?=[A-Za-z(])/g, '$1*').replace(/[A-Za-z]/g, (v) => `(${nums[v]})`);
  return Function(`return (${js})`)();
}

// Both sides of an equation (or the two products of a proportion) agree when x is the given number
function holds(text, x) {
  const at = { x };
  const r = /^(.*):(.*)=(.*):(.*)$/.exec(text), [l, m] = r ? [`(${r[1]})×(${r[4]})`, `(${r[2]})×(${r[3]})`] : text.split('=');
  return Math.abs(value(l, at) - value(m, at)) < 1e-9;
}

const isLike = (s) => s.id.startsWith('like-');
/* phases: the ids of the units (Drills.PHASES) to check */
export function checkSteps(phases) {
  const steps = D.PHASES.filter((ph) => phases.includes(ph.id)).flatMap((ph) => ph.steps);
  assert.ok(steps.length);
  for (const step of steps.filter(isLike)) {
    test(`出題(${step.id}): 2000問の答えが独立な計算と合い、正解と判定される`, () => {
      const rng = D.seeded(1);
      for (let i = 0; i < 2000; i++) {
        const p = D.makeProblem(step, rng);
        // Independent of the polynomial code: substitute numbers and compare
        const at = (terms) => terms.reduce((s, t) => s + t.c * (t.v === '' ? 1 : t.v === 'y' ? 1009 : 101), 0);
        const js = p.answer.replace(/(\d)([a-z])/g, '$1*$2').replace(/y/g, '1009').replace(/[xa]/g, '101');
        assert.equal(Function(`return (${js})`)(), at(p.terms), p.text);
        assert.equal(D.check(p, p.answer).status, 'correct', p.text);
        assert.equal(D.check(p, p.text).status, 'unfinished', p.text);
        assert.equal(D.explain(p).map((e) => (e.to[0] === '-' ? '' : '+') + e.to).join('').replace(/^\+/, ''), p.answer);
      }
    });
  }
  for (const step of steps.filter((s) => !isLike(s))) {
    test(`出題(${step.id}): 2000問の答えが独立な計算と合い、正解と判定される`, () => {
      const rng = D.seeded(1);
      for (let i = 0; i < 2000; i++) {
        const p = D.makeProblem(step, rng), at = { x: 1.37, y: -2.11, a: 0.83 };
        for (const m of (p.given || '').matchAll(/([a-z])=(-?\d+)/g)) at[m[1]] = Number(m[2]);
        if (p.judge === 'solve') assert.ok(holds(p.text, value(p.answer, {})), `${p.text} → ${p.answer}`);
        else assert.ok(Math.abs(value(p.text, at) - value(p.answer, at)) < 1e-9, `${p.given} ${p.text} → ${p.answer}`);
        assert.equal(D.check(p, p.answer).status, 'correct', `${p.text} → ${p.answer}`);
        // (x÷5 typed as it is reads as x/5, which is the answer)
        if (!p.given && !p.unknown && step.id !== 'write-div') assert.equal(D.check(p, p.text).status, 'unfinished', p.text);
        // every line of the worked answer is true as well
        for (const w of p.work) if (w.from && w.from.includes('=')) assert.ok(holds(w.from, value(p.answer, {})), `${p.text}: ${w.from}`);
          else if (w.from) assert.ok(Math.abs(value(w.from, at) - (w.to ? value(w.to, at) : value(p.answer, at))) < 1e-9, `${p.text}: ${w.from} = ${w.to || p.answer}`);
      }
    });
  }
  for (const step of steps) {
    test(`選択肢(${step.id}): 4つとも別の式で、正解は1つ。位置は偏らない`, () => {
      const rng = D.seeded(3), at = [0, 0, 0, 0];
      for (let i = 0; i < 2000; i++) {
        const p = D.makeProblem(step, rng), list = D.choices(p, rng);
        assert.equal(list.length, 4);
        for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) assert.ok(!eq(list[a], list[b]) || (p.judge && [list[a], list[b]].some((s) => D.issueOf(p, s))), `${p.text}: ${list}`);
        if (!p.judge || p.judge === 'solve') assert.deepEqual(list.map((s) => A.expandedIssue(s)), [null, null, null, null]);
        if (p.judge === 'solve') assert.equal(list.filter((s) => holds(p.text, value(s, {}))).length, 1, `${p.text}: ${list}`);
        const st = list.map((s) => D.check(p, s));
        assert.equal(st.filter((r) => r.status === 'correct').length, 1, `${p.text}: ${list}`);
        assert.ok(st.every((r) => r.status === 'correct' || r.message));
        at[list.indexOf(p.answer)]++;
      }
      assert.ok(at.every((n) => n > 400 && n < 600), String(at));
    });
  }
}
