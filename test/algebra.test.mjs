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

test('因数分解が最後までできているか', () => {
  for (const s of ['3x(2x-3)', '(x+3)(x-5)', '(x-5)^2', '2(x+2)(x-2)', '(2x-1)(3x+2)', '(x+y+3)(x+y-5)', '-(x+1)(x+2)', '(x^2+4)(x+1)', 'x(x+1)']) assert.equal(A.factoredIssue(s), null, s);
  const bad = { 'x^2-4': 'sum', 'x(x+2)-3': 'sum', '2(x^2-4)': 'more', '(2x+4)(x+1)': 'common', 'x(6x-9)': 'common', '3(2x^2-3x)': 'common', '(x-5)(x-5)': 'square', '(x+1+2)(x-1)': 'like', '(x+1)(x+2)3': 'form', '(3)(x+1)': 'form', '6x': 'form' };
  for (const [s, k] of Object.entries(bad)) assert.equal(A.factoredIssue(s), k, s);
});

test('小数・累乗の符号・素因数分解', () => {
  assert.ok(eq('0.3x-1.25', '3x/10-5/4'));
  assert.ok(eq('-2^3', '-8') && eq('(-2)^2', '4') && eq('-2^2', '-4') && eq('(-2/3)÷(-4/9)', '3/2'));
  for (const t of ['2^3×3^2×5', '5×2^2', '7']) assert.equal(A.primeIssue(t), null, t);
  for (const [t, k] of Object.entries({ '8×9': 'composite', '2×2×3': 'repeat', '2^3+1': 'form', '1×7': 'form' })) assert.equal(A.primeIssue(t), k, t);
  const p = D.makeProblem(D.STEPS.find((s) => s.id === 'eq-one'), D.seeded(4));
  assert.equal(D.check(p, 'x').status, 'unreadable');
});

test('単項式でわる・2つの数の答え', () => {
  assert.ok(eq('12x^2y÷(-4x)', '-3xy') && eq('6x^2×(-2y)÷(3x)', '-4xy') && eq('(6x^2+9x)÷(3x)', '2x+3'));
  for (const t of ['x÷y', '3÷x', 'x÷(x+1)']) assert.throws(() => A.parse(t), t);
  assert.ok(A.equal(A.parsePair('2,-3'), A.parsePair('(4/2,−3)')) && !A.equal(A.parsePair('2,-3'), A.parsePair('-3,2')));
  const p = D.makeProblem(D.STEPS.find((s) => s.id === 'sys-add'), D.seeded(4));
  for (const t of ['2', '2,', 'x,3', '1,2,3']) assert.equal(D.check(p, t).status, 'unreadable', t);
  assert.equal(D.check(p, `(${p.answer})`).status, 'correct');
});

test('2次方程式の解: 順番は問わず、片方だけや途中の形は正解にしない', () => {
  const same = (a, b) => A.equal(A.parseRoots(a), A.parseRoots(b));
  assert.ok(same('2,-3', '-3、2') && same('2±√3', '2-√3,2+√3') && same('±3', '3,-3') && same('0,4', '4,0') && same('3,3', '3') && !same('2,-3', '-2,3') && !same('2', '2,-3'));
  const p = { judge: 'roots', unknown: 'x', text: 'x^2-4x+1=0', answer: '2±√3', slips: [] }, st = (t, q = p) => D.check(q, t).status;
  assert.equal(st('(4±√12)/2'), 'unfinished'); assert.equal(st('(4±2√3)/2'), 'unfinished'); assert.equal(st('2+√3'), 'wrong'); assert.equal(D.check(p, '2+√3').kind, 'half');
  assert.equal(st('x'), 'unreadable'); assert.equal(st('2±'), 'unreadable'); assert.equal(st('(1±3)/2', { ...p, answer: '2,-1' }), 'unfinished');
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
    const a = D.makeSet(step, 10, D.seeded(7)).map((p) => p.given + p.note + p.text);
    assert.equal(new Set(a).size, 10);
    assert.deepEqual(a, D.makeSet(step, 10, D.seeded(7)).map((p) => p.given + p.note + p.text));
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

test('種類のちがう文字をまとめた答えは unlike と見分ける', () => {
  const p = { terms: [{ c: 5, v: 'x' }, { c: 2, v: 'y' }], text: '5x+2y', answer: '5x+2y' };
  assert.equal(D.check(p, '7xy').kind, 'unlike');
  assert.equal(D.check(p, '7x^2').kind, 'power');
});

test('ランク', () => {
  assert.deepEqual([10, 9, 8, 7, 6, 5].map((n) => D.rank(n, 10)), ['S', 'A', 'A', 'B', 'B', 'C']);
});

test('どの単元も、どれかのテストのファイルで調べている', async () => {
  const { readdirSync, readFileSync } = await import('node:fs');
  const dir = new URL('.', import.meta.url), text = readdirSync(dir).filter((f) => /^steps-.*\.test/.test(f)).map((f) => readFileSync(new URL(f, dir), 'utf8')).join();
  for (const ph of D.PHASES) assert.ok(text.includes(`'${ph.id}'`), ph.id);
});
