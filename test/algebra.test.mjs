import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const A = require('../src/algebra.js');
const D = require('../src/drills.js');
const eq = (a, b) => A.equal(A.parse(a), A.parse(b));

test('順序や書き方がちがっても、同じ式は等しい', () => {
  assert.ok(eq('3x+2', '2+3x'));
  assert.ok(eq('−5x', '-5x'));
  assert.ok(eq('3x+2', '3x+2'));
  assert.ok(eq('(x+2)(x-3)', 'x^2-x-6'));
  assert.ok(eq('2/3x', '4x/6'));
  assert.ok(eq('3x-3x', '0'));
  assert.ok(!eq('3x+2', '3x-2'));
  assert.ok(!eq('xy', 'x+y'));
});

test('読めない式は例外になる', () => {
  for (const s of ['', '3x+', '+', '3x+-2', '(x+1', 'x)', 'x^', '3/0', 'x^99', '3$']) assert.throws(() => A.parse(s), undefined, s);
});

test('答えの形の検査', () => {
  for (const s of ['5x', '-x', '3x+2', '2+3x', '-2x-4y', '0', '2/3x', 'x^2-1', '7', '11x', '1/2']) assert.equal(A.expandedIssue(s), null, s);
  const bad = { '2x+3x': 'like', '1x': 'one', '-1x+2': 'one', '5x+0': 'zero', '2/4x': 'fraction', '+5x': 'form', '(5x)': 'form', 'xx': 'form', '5*x': 'form', '05x': 'form' };
  for (const [s, k] of Object.entries(bad)) assert.equal(A.expandedIssue(s), k, s);
});

const LIKE = D.STEPS.filter((s) => s.id.startsWith('like-'));
for (const step of LIKE) {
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

// Evaluate as plain JavaScript numbers, without the app's own parser
function value(text, at) {
  const nums = { ...at }, caps = [];
  // Each root becomes a capital letter standing for its value
  const t = text.replace(/√(\d+)/g, (_, n) => { const L = String.fromCharCode(65 + caps.length); caps.push(L); nums[L] = Math.sqrt(Number(n)); return L; });
  const js = t.replace(/×/g, '*').replace(/÷/g, '/').replace(/(\([^()]*\)|[A-Za-z]|\d+)\^2/g, '($1*$1)')
    .replace(/([\dA-Za-z)])(?=[A-Za-z(])/g, '$1*').replace(/\(([^()]*)\)\*\(\1\)/g, '(($1)*($1))').replace(/[A-Za-z]/g, (v) => `(${nums[v]})`);
  return Function(`return (${js})`)();
}
for (const step of D.STEPS.filter((s) => !LIKE.includes(s))) {
  test(`出題(${step.id}): 2000問の答えが独立な計算と合い、正解と判定される`, () => {
    const rng = D.seeded(1);
    for (let i = 0; i < 2000; i++) {
      const p = D.makeProblem(step, rng), at = { x: 1.37, y: -2.11, a: 0.83 };
      for (const m of (p.given || '').matchAll(/([a-z])=(-?\d+)/g)) at[m[1]] = Number(m[2]);
      assert.ok(Math.abs(value(p.text, at) - value(p.answer, at)) < 1e-9, `${p.given} ${p.text} → ${p.answer}`);
      assert.equal(D.check(p, p.answer).status, 'correct', `${p.text} → ${p.answer}`);
      // (x÷5 typed as it is reads as x/5, which is the answer)
      if (!p.given && step.id !== 'write-div') assert.equal(D.check(p, p.text).status, 'unfinished', p.text);
      // every line of the worked answer is true as well
      for (const w of p.work) if (w.from) assert.ok(Math.abs(value(w.from, at) - (w.to ? value(w.to, at) : value(p.answer, at))) < 1e-9, `${p.text}: ${w.from} = ${w.to || p.answer}`);
    }
  });
}

test('2つの係数が両方ちがっても、よくあるミスのほうの理由を出す', () => {
  const p = D.makeSet(D.STEPS.find((s) => s.id === 'paren-add'), 1, D.seeded(2))[0], g = p.grid;
  const text = `${g.as[0].c}${g.keys[0]}${g.b + 7 < 0 ? '' : '+'}${g.b + 7}`;
  assert.equal(D.check(p, text).kind, 'sign', `${p.text} ${text}`);
});

test('平方根: 値の比較と、答えの形', () => {
  for (const [a, b] of [['√72', '6√2'], ['√12+√27', '5√3'], ['√6×√10', '2√15'], ['6/√3', '2√3'], ['2/(√3-1)', '√3+1'], ['1/(√5-√2)', '(√5+√2)/3'], ['(√3+√2)^2', '5+2√6'], ['1/(√2+√3+√5)', '√2/4+√3/6-√30/12']]) assert.ok(eq(a, b), `${a} = ${b}`);
  assert.ok(!eq('√2+√3', '√5'));
  for (const s of ['6√2', '√3/3', '5+2√6', '√3+1', '(√5+√2)/3', '-√2']) assert.equal(A.expandedIssue(s), null, s);
  const bad = { '√72': 'root', '√3+√3': 'like', '6√3/3': 'fraction', '(2√5+2√2)/6': 'fraction', '6/√3': 'form', '√2√3': 'form', '1√2': 'one' };
  for (const [s, k] of Object.entries(bad)) assert.equal(A.expandedIssue(s), k, s);
  for (const s of ['√', '√x', '1/(√4-2)', '1/(x+√2)']) assert.throws(() => A.parse(s), undefined, s);
});

test('÷ と分数の書き方', () => {
  assert.ok(eq('x÷(-5)', '-x/5'));
  assert.ok(eq('3×x÷5', '3/5x'));
  for (const s of ['x/5', '3x/5', '-xy/5', '3/5x']) assert.equal(A.expandedIssue(s), null, s);
  for (const s of ['4x/6', '4/6x']) assert.equal(A.expandedIssue(s), 'fraction', s);
  assert.throws(() => A.parse('5/x'));
});

test('1組の問題は重ならず、同じ種なら同じ問題になる', () => {
  for (const step of D.STEPS) {
    const a = D.makeSet(step, 10, D.seeded(7)).map((p) => p.given + p.text);
    assert.equal(new Set(a).size, 10);
    assert.deepEqual(a, D.makeSet(step, 10, D.seeded(7)).map((p) => p.given + p.text));
  }
});

test('誤答の見分け', () => {
  const p = { terms: [{ c: 4, v: 'x' }, { c: -3, v: '' }, { c: -6, v: 'x' }, { c: 8, v: '' }], text: '4x-3-6x+8', answer: '-2x+5' };
  assert.equal(D.check(p, '10x+5').kind, 'sign');
  assert.equal(D.check(p, '10x+5').term, '-6x');
  assert.equal(D.check(p, '3x').kind, 'unlike');
  assert.equal(D.check(p, '-2x^2+5').kind, 'power');
  assert.match(D.check(p, '-2x+6').message, /数の項/);
  assert.equal(D.check(p, '5-2x').status, 'correct');
  assert.equal(D.check(p, '-2x+').status, 'unreadable');
});

for (const step of D.STEPS) {
  test(`選択肢(${step.id}): 4つとも別の式で、正解は1つ。位置は偏らない`, () => {
    const rng = D.seeded(3), at = [0, 0, 0, 0];
    for (let i = 0; i < 2000; i++) {
      const p = D.makeProblem(step, rng), list = D.choices(p, rng);
      assert.equal(list.length, 4);
      for (let a = 0; a < 4; a++) for (let b = 0; b < a; b++) assert.ok(!eq(list[a], list[b]), `${p.text}: ${list}`);
      assert.deepEqual(list.map((s) => A.expandedIssue(s)), [null, null, null, null]);
      const st = list.map((s) => D.check(p, s));
      assert.equal(st.filter((r) => r.status === 'correct').length, 1, `${p.text}: ${list}`);
      assert.ok(st.every((r) => r.status === 'correct' || r.message));
      at[list.indexOf(p.answer)]++;
    }
    assert.ok(at.every((n) => n > 400 && n < 600), String(at));
  });
}

test('種類のちがう文字をまとめた答えは unlike と見分ける', () => {
  const p = { terms: [{ c: 5, v: 'x' }, { c: 2, v: 'y' }], text: '5x+2y', answer: '5x+2y' };
  assert.equal(D.check(p, '7xy').kind, 'unlike');
  assert.equal(D.check(p, '7x^2').kind, 'power');
});

test('ランク', () => {
  assert.deepEqual([10, 9, 8, 7, 6, 5].map((n) => D.rank(n, 10)), ['S', 'A', 'A', 'B', 'B', 'C']);
});
