import test from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url), W = require('../src/weak.js'), D = require('../src/drills.js');

test('苦手の度合い: 間違いで2増え、苦手の組の正解で1減る', () => {
  const none = Object.freeze({}), one = Object.freeze(W.after(none, 'eq-frac', false, false));
  assert.deepEqual(one, { 'eq-frac': 2 });
  assert.deepEqual(W.after(one, 'eq-frac', true, false), one, 'ふつうの組の正解では減らない');
  assert.deepEqual(W.after(W.after(one, 'eq-frac', true, true), 'eq-frac', true, true), {});
  assert.deepEqual(W.after(none, 'eq-frac', true, true), {});
  assert.deepEqual(W.cleared(one, 'eq-frac'), {});
  let w = none; for (let i = 0; i < 20; i++) w = W.after(w, 'eq-frac', false, true);
  assert.deepEqual(w, { 'eq-frac': 10 });
});

test('今までの記録から苦手を決める: いちばん良い記録の間違いの数', () => {
  assert.deepEqual(W.fromRecords({ a: { right: 9 }, b: { right: 10 }, c: { right: 2 } }, { 'a/slow': { right: 15 }, 'b/fast': { right: 12 }, 'd/slow': { right: 17 } }), { a: 2, c: 10, d: 6 });
  assert.deepEqual(W.normalize({ a: 3, b: 0, c: -1, d: 'x', e: 99, f: 1.5 }), { a: 3, e: 10 });
  assert.deepEqual(W.steps({ 'eq-frac': 2, 'like-plus': 4, gone: 9 }).map((s) => s.id), ['like-plus', 'eq-frac']);
});

test('苦手の組: 数・割合・並び・重なり', () => {
  const ids = D.STEPS.map((s) => s.id), of = (list) => list.reduce((m, p) => ({ ...m, [p.step]: (m[p.step] || 0) + 1 }), {});
  for (let seed = 0; seed < 200; seed++) for (const count of [10, 20]) {
    const rng = D.seeded(seed), n = 1 + seed % 30, weights = Object.fromEntries(Array.from({ length: n }, (_, i) => [ids[(seed * 7 + i * 2) % ids.length], 1 + Math.floor(rng() * 10)]));
    const list = D.makeMixed(weights, count, rng), got = of(list), kinds = Object.keys(weights).length;
    assert.equal(list.length, count);
    assert.equal(new Set(list.map((p) => [p.step, p.given, p.note, p.text].join())).size, count);
    assert.equal(Object.keys(got).length, Math.min(kinds, count));
    assert.ok(list.every((p) => weights[p.step] && p.label.includes(D.STEPS.find((s) => s.id === p.step).title)));
    if (Math.max(...Object.values(got)) <= count / 2) assert.ok(list.every((p, i) => !i || p.step !== list[i - 1].step), JSON.stringify([seed, got, list.map((p) => p.step)]));
  }
  assert.deepEqual(of(D.makeMixed({ 'eq-frac': 9, 'like-plus': 1 }, 20, D.seeded(1))), { 'eq-frac': 18, 'like-plus': 2 });
  assert.deepEqual(D.makeMixed({ gone: 3 }, 20, D.seeded(1)), []);
});
