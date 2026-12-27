/* Factoring. Same contract as steps.js, but a problem has `judge: 'factor'` (the answer must be a finished product) and
 * `sets` in place of slips: each set is the three wrong choices shown together, made as 2×2 crossings where possible.
 * A wrong choice may have the right value and be unfinished, as 2(x^2-4): algebra.js factoredIssue() tells it apart. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./algebra.js') : root.Algebra, node ? require('./steps.js') : root.Steps);
  if (node) module.exports = ns;
  else root.StepsFactor = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S) {
  'use strict';
  const { gcd } = A;
  const { int, pick, some, par, write, work, sign } = S;
  const sq = (v) => v + '^2';
  const br = (m, v, n, w = '') => `(${write([m, v], [n, w])})`;
  const minus = (n) => String(n).replace('-', '−');
  const slip = (t, kind, m) => ({ t, kind, m });
  const say = (name, text) => ({ name, say: text });
  const BACK = '展開して、もとの式にもどるか確かめましょう。';

  // Pairs with the same product as a×b: the usual wrong turn when looking for two numbers
  function rivals(a, b) {
    const q = a * b, out = [];
    for (let c = 1; c * c <= Math.abs(q); c++) {
      if (q % c) continue;
      for (const [x, y] of [[c, q / c], [-c, -q / c]]) if (x + y !== a + b && x + y !== -a - b && x !== y) out.push([x, y]);
    }
    return out;
  }
  // The choices for (u+a)(u+b); P writes a product from its two numbers
  function twoNumbers(rng, a, b, P) {
    const p = a + b, q = a * b;
    const W = (c, d) => slip(P(c, d), c * d === q ? 'sum' : 'sign', c * d === q ? `2つの数は、かけると ${minus(q)} ですが、たすと ${minus(c + d)} です。` : c + d === p ? `2つの数は、たすと ${minus(p)} ですが、かけると ${minus(c * d)} です。` : `かけて ${minus(q)}、たして ${minus(p)} になる2つの数をさがします。`);
    const other = rivals(a, b), sets = [[W(-a, -b), W(a, -b), W(-a, b)]];
    if (other.length) { const [c, d] = pick(rng, other); sets.push([W(-a, -b), W(c, d), W(-c, -d)], [W(-a, -b), W(c, d), W(-c, -d)]); }
    return sets;
  }
  const find = (a, b) => `かけて ${minus(a * b)}、たして ${minus(a + b)} になる2つの数は、${minus(a)} と ${minus(b)} です。`;

  const STEPS = [
    { id: 'factor-common', title: '共通因数でくくる', example: '6x^2-9x', letters: ['x', 'y'], weight: 1.3,
      make(rng) {
        const w = rng() < 0.4 ? 'y' : '', k = int(rng, 2, 7), a = int(rng, 1, 6), b = some(rng, 1, 9), xw = 'x' + w;
        if (gcd(a, b) > 1) return null;
        const F = (n, m, c) => `${n}x${br(m, 'x', c, w)}`;
        const LEFT = 'まだくくれます。係数の最大公約数と、共通の文字の両方をくくり出します。', BOTH = 'くくった数で、どちらの項もわります。';
        const S1 = slip(F(k, a, -b), 'sign', 'かっこの中の符号を見直しましょう。'), letter = (c) => `${k}(${write([a, 'x^2'], [c, xw])})`;
        return { judge: 'factor', text: write([k * a, 'x^2'], [k * b, xw]), answer: F(k, a, b),
          sets: [[slip(F('', k * a, k * b), 'common', LEFT), S1, slip(F('', k * a, -k * b), 'sign', BACK)], [slip(letter(b), 'common', LEFT), S1, slip(letter(-b), 'sign', BACK)],
            [S1, slip(F(k, a, k * b), 'partial', BOTH), slip(F(k, a, -k * b), 'partial', BOTH)]],
          work: [say('共通因数', `どちらの項も ${k}x でわれるので、${k}x でくくります。`)] };
      } },
    { id: 'factor-two', title: 'x²+px+q の形', example: 'x^2-2x-15', letters: ['x', 'a'], weight: 1.6,
      make(rng) {
        const v = pick(rng, this.letters), a = some(rng, 1, 9), b = some(rng, 1, 9), P = (c, d) => br(1, v, c) + br(1, v, d);
        if (Math.abs(a) === Math.abs(b)) return null;
        return { judge: 'factor', text: write([1, sq(v)], [a + b, v], [a * b, '']), answer: P(a, b), sets: twoNumbers(rng, a, b, P), work: [say('2つの数', find(a, b))] };
      } },
    { id: 'factor-square', title: '2乗の形', example: 'x^2-10x+25', letters: ['x', 'a'], weight: 1.4,
      make(rng) {
        const v = pick(rng, this.letters), m = rng() < 0.55 ? 1 : int(rng, 2, 5), n = some(rng, 2, 9), P = (c, d) => `${br(c, v, d)}^2`;
        if (gcd(m, n) > 1) return null;
        const SG = slip(P(m, -n), 'sign', '真ん中の項の符号と合わせます。'), HALF = '数の項は、何の2乗になるかを考えます。', LEAD = `${v}² の係数は、何の2乗になるかを考えます。`, N = Math.sign(n) * n * n;
        const sets = [[SG, slip(P(m, 2 * n), 'double', '真ん中の項は、2つの項の積の2倍です。半分にして考えます。'), slip(P(m, -2 * n), 'double', '真ん中の項は、2つの項の積の2倍です。半分にして考えます。')],
          [SG, slip(P(m, N), 'square', HALF), slip(P(m, -N), 'square', HALF)]];
        if (m > 1) sets.push([SG, slip(P(m * m, n), 'square', LEAD), slip(P(m * m, -n), 'square', LEAD)]);
        return { judge: 'factor', text: write([m * m, sq(v)], [2 * m * n, v], [n * n, '']), answer: P(m, n), sets,
          work: [work('公式の形にする', `${m > 1 ? `(${write([m, v])})^2` : sq(v)}+2×${write([m, v])}×${par(n)}+${par(n)}^2`)] };
      } },
    { id: 'factor-diff', title: '2乗の差', example: '9x^2-4', letters: ['x', 'y'], weight: 1.2,
      make(rng) {
        const w = rng() < 0.35 ? 'y' : '', m = rng() < 0.35 ? 1 : int(rng, 2, 7), n = int(rng, 2, 9), P = (c, d) => br(c, 'x', d, w) + br(c, 'x', -d, w);
        if (gcd(m, n) > 1) return null;
        const M = m * m, N = n * n, ROOT = '係数も数も、何の2乗になるかを考えます。', SQ = slip(`${br(m, 'x', -n, w)}^2`, 'middle', '2乗の差は、和と差の積になります。差の2乗ではありません。');
        const bad = [slip(P(m, N), 'square', ROOT), slip(`${br(m, 'x', -N, w)}^2`, 'square', ROOT)];
        const sets = [[SQ, ...bad], [SQ, slip(`${br(m, 'x', n, w)}^2`, 'middle', '2乗の差は、和と差の積になります。'), slip(P(m, N), 'square', ROOT)]];
        if (m > 1) sets.push([slip(P(M, n), 'square', ROOT), slip(P(m, N), 'square', ROOT), slip(P(M, N), 'square', ROOT)]);
        return { judge: 'factor', text: write([M, 'x^2'], [-N, w && sq(w)]), answer: P(m, n), sets,
          work: [work('2乗の差にする', `${m > 1 ? `(${m}x)^2` : 'x^2'}-${w ? `(${n}y)^2` : `${n}^2`}`)] };
      } },
    { id: 'factor-both', title: 'くくってから公式', example: '2x^2-4x-30', letters: ['x', 'a'], weight: 2,
      make(rng) {
        const v = pick(rng, this.letters), k = int(rng, 2, 5), form = int(rng, 0, 3), a = some(rng, 1, 7), b = form === 0 ? -a : form === 1 ? a : some(rng, 1, 7);
        if (form > 1 && Math.abs(a) === Math.abs(b)) return null;
        const P = (c, d) => (c === d ? `${br(1, v, c)}^2` : br(1, v, c) + br(1, v, d)), Q = (p, q) => `(${write([1, sq(v)], [p, v], [q, ''])})`;
        const LOST = 'くくり出した数も、答えに残します。', MORE = 'かっこの中を、さらに因数分解できます。', p = a + b, q = a * b;
        // For a difference of squares, flipping both signs changes nothing: the square is the likely slip there
        const [c, d] = form === 0 ? [-Math.abs(a), -Math.abs(a)] : [-a, -b], SG = slip(k + P(c, d), 'sign', BACK);
        return { judge: 'factor', text: write([k, sq(v)], [k * p, v], [k * q, '']), answer: k + P(a, b),
          sets: [[slip(k + Q(p, q), 'more', MORE), SG, slip(k + Q(c + d, c * d), 'sign', BACK)], [slip(P(a, b), 'lost', LOST), SG, slip(P(c, d), 'lost', LOST)]],
          work: [work(`${k} でくくる`, k + Q(p, q)), form === 0 ? say('公式', '2乗の差なので、和と差の積にします。') : form === 1 ? say('公式', '2乗の形になります。') : say('2つの数', find(a, b))] };
      } },
    { id: 'factor-cross', title: 'たすきがけ', example: '6x^2+x-2', letters: ['x', 'a'], weight: 2.8,
      make(rng) {
        const v = pick(rng, this.letters), a = int(rng, 1, 3), c = int(rng, 2, 5), b = some(rng, 1, 7), d = some(rng, 1, 7), mid = a * d + b * c, P = (m, n) => br(a, v, m) + br(c, v, n);
        if (gcd(a, b) > 1 || gcd(c, d) > 1 || !mid || (a === c && b === d)) return null;
        const W = (m, n) => slip(P(m, n), 'cross', m * n === b * d ? `展開すると、${v} の項が ${minus(write([a * n + m * c, v]))} になります。` : `展開すると、数の項が ${minus(m * n)} になります。`);
        const swap = [W(-b, -d), W(d, b), W(-d, -b)];
        return { judge: 'factor', text: write([a * c, sq(v)], [mid, v], [b * d, '']), answer: P(b, d), sets: [swap, swap, [W(-b, -d), W(b, -d), W(-b, d)]],
          work: [work('外側+内側', write([a * d, v], [b * c, v]), write([mid, v])), work('数の項', `${par(b)}×${par(d)}`, String(b * d))] };
      } },
    { id: 'factor-sub', title: '置きかえて因数分解する', example: '(x+y)^2-2(x+y)-15', letters: ['x', 'y'], weight: 2.2,
      make(rng) {
        const e = rng() < 0.6 ? 1 : -1, u = write([1, 'x'], [e, 'y']), a = some(rng, 1, 7), b = rng() < 0.25 ? -a : some(rng, 1, 7), P = (c, d) => [c, d].map((n) => `(${u}${n < 0 ? '' : '+'}${n})`).join('');
        if (a === b) return null;
        const p = a + b, q = a * b, one = `${minus(u)} を1つの文字とみます。`;
        const SQ = (n) => slip(`(${u}${n < 0 ? '' : '+'}${n})^2`, 'middle', '2乗の差は、和と差の積になります。'), n = Math.abs(a);
        return { judge: 'factor', text: `(${u})^2${p ? (p < 0 ? '-' : '+') + (Math.abs(p) === 1 ? '' : Math.abs(p)) + `(${u})` : ''}${q < 0 ? '' : '+'}${q}`, answer: P(a, b),
          sets: p ? twoNumbers(rng, a, b, P) : [[SQ(-n), SQ(n), slip(P(n * n, -n * n), 'square', '数の項は、何の2乗になるかを考えます。')]],
          work: [say('置きかえる', one + (p ? find(a, b) : '2乗の差なので、和と差の積にします。'))] };
      } },
  ];
  return { PHASE: { id: 'factor', course: 'h1', title: '因数分解', steps: STEPS } };
});
