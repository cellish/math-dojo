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

// Both sides of an equation (or the two products of a proportion) agree for the given numbers
function holds(text, at) {
  const r = /^(.*):(.*)=(.*):(.*)$/.exec(text), [l, m] = r ? [`(${r[1]})×(${r[4]})`, `(${r[2]})×(${r[3]})`] : text.split('=');
  return Math.abs(value(l, at) - value(m, at)) < 1e-9;
}

const LETTERS = { x: 1.37, y: -2.11, a: 0.83, b: 2.9, c: -1.7 };
/* The numbers for which everything said about p must be true, if t is its answer; null when t is wrong. Only from the words
 * and the text of the problem, never from the app's own marking. */
function numbers(p, t) {
  if (p.judge === 'solve') { const at = { x: value(t, {}) }; return holds(p.text, at) ? at : null; }
  if (p.judge === 'roots') {   // each one solves the equation, and there are as many as its discriminant says
    const xs = [...new Set(t.split(',').flatMap((r) => (r.includes('±') ? [r.replace('±', '+'), r.replace('±', '-')] : [r])).map((r) => value(r, {})))];
    const [l, m] = p.text.split('='), f = (x) => value(l, { x }) - value(m, { x }), c = f(0), a = (f(1) + f(-1)) / 2 - c, b = (f(1) - f(-1)) / 2, D = b * b - 4 * a * c;
    return D > -1e-9 && xs.length === (D > 1e-9 ? 2 : 1) && xs.every((x) => holds(p.text, { x })) ? { x: xs[0] } : null;
  }
  if (p.judge === 'pair') { const [x, y] = t.split(',').map((n) => value(n, {})); return p.text.split(';').every((e) => holds(e, { x, y })) ? { x, y } : null; }
  const points = [...(p.note || '').matchAll(/\((-?\d+),(-?\d+)\)/g)].map((m) => [Number(m[1]), Number(m[2])]);
  if (points.length) {   // the line through them
    const f = (x) => value(t, { x }), slope = /傾きが \{(.+?)\}/.exec(p.note), a = f(1) - f(0);
    return points.every(([x, y]) => Math.abs(f(x) - y) < 1e-9) && (points.length === 2 || Math.abs(a - value(slope[1], {})) < 1e-9) ? { a, b: f(0) } : null;
  }
  const at = { ...LETTERS, [p.unknown]: value(t, LETTERS) };
  return holds(p.text, at) ? at : null;
}
const byNumbers = (p) => ['solve', 'pair', 'line', 'roots'].includes(p.judge);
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
        const p = D.makeProblem(step, rng), at = { ...LETTERS };
        const grows = /\{(-?\d+)\} から \{(-?\d+)\} まで増える/.exec(p.note || '');
        for (const m of (p.given || '').matchAll(/([a-z])=(-?\d+)/g)) at[m[1]] = Number(m[2]);
        if (byNumbers(p)) assert.ok(numbers(p, p.answer), `${p.note} ${p.text} → ${p.answer}`);
        else if (grows) assert.equal(value(p.text.slice(2), { x: Number(grows[2]) }) - value(p.text.slice(2), { x: Number(grows[1]) }), Number(p.answer));
        else assert.ok(Math.abs(value(p.text, at) - value(p.answer, at)) < 1e-9, `${p.given} ${p.text} → ${p.answer}`);
        assert.equal(D.check(p, p.answer).status, 'correct', `${p.text} → ${p.answer}`);
        // (x÷5 typed as it is reads as x/5, which is the answer)
        if (!p.given && !p.unknown && !p.note && step.id !== 'write-div') assert.equal(D.check(p, p.text).status, 'unfinished', p.text);
        // every line of the worked answer is true as well
        for (const w of p.work) if (w.from && w.from.includes('=')) assert.ok([w.from.replace('±', '+'), w.from.replace('±', '-')].some((t) => holds(t, numbers(p, p.answer))), `${p.text}: ${w.from}`);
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
        for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) assert.ok(!A.equal(D.read(p, list[a]), D.read(p, list[b])) || (p.judge && [list[a], list[b]].some((s) => D.issueOf(p, s))), `${p.text}: ${list}`);
        if (!p.judge || byNumbers(p)) assert.deepEqual(list.map((s) => D.issueOf(p, s)), [null, null, null, null]);
        if (byNumbers(p)) assert.equal(list.filter((s) => numbers(p, s)).length, 1, `${p.text}: ${list}`);
        const st = list.map((s) => D.check(p, s));
        assert.equal(st.filter((r) => r.status === 'correct').length, 1, `${p.text}: ${list}`);
        assert.ok(st.every((r) => r.status === 'correct' || r.message));
        at[list.indexOf(p.answer)]++;
      }
      assert.ok(at.every((n) => n > 400 && n < 600), String(at));
    });
  }
}
