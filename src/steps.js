/* The first-year steps other than like terms (those are in drills.js). Each make(rng) returns
 *   {text, given?, answer, slips: [{t, kind, m}], grid?, work}
 * slips are wrong answers with the reason for each: they are both the wrong choices and the diagnosis. grid (two lists
 * of wrong coefficients) is for answers with two terms; drills.js crosses them. make() may return an unusable
 * problem (a zero, two slips alike): drills.js checks and asks again. No DOM here. */
(function (root, factory) {
  const ns = factory(typeof module === 'object' && module.exports ? require('./algebra.js') : root.Algebra);
  if (typeof module === 'object' && module.exports) module.exports = ns;
  else root.Steps = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A) {
  'use strict';
  const { rat } = A;
  const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, list) => list[int(rng, 0, list.length - 1)];
  const some = (rng, lo, hi, minus = 0.5) => int(rng, lo, hi) * (rng() < minus ? -1 : 1);
  const R = (x) => (typeof x === 'number' ? rat(x) : x);
  const par = (n) => (n < 0 ? `(${n})` : String(n));
  const plus = (n) => (n < 0 ? String(n) : `+${n}`);
  // Σ coefficient × letters, in the order given; zero terms are left out
  const write = (...pairs) => pairs.map(([c, v]) => [R(c), v]).filter(([c]) => c.n)
    .map(([c, v], i) => { const s = A.format(new Map([[v, c]])); return (i && s[0] !== '-' ? '+' : '') + s; }).join('') || '0';
  const lin = (a, b, v) => write([a, v], [b, '']);
  // One fraction with the letters on top, as textbooks write x÷5
  const over = (n, v, d) => (n < 0 ? '-' : '') + (Math.abs(n) === 1 ? '' : Math.abs(n)) + v + (d === 1 ? '' : '/' + d);

  const CALC = { kind: 'calc', m: '計算を見直しましょう。' };
  const near = (n) => [1, -1, 2, -2].map((d) => ({ c: n + d, ...CALC }));
  const nearText = (n) => [n + 1, n - 1, n + 2, n - 2].map((c) => ({ t: String(c), ...CALC }));
  const sign = (m) => ({ kind: 'sign', m }), partial = (m) => ({ kind: 'partial', m });

  /* An answer with two numbers to get right, by default ax+b. as, bs: wrong values with reasons (the likely slips; near
   * misses are added). keys: the terms a and b belong to; text(a, b): the answer written out.
   * alts: answers of a wrong shape, {f(a, b), vary, kind, m}; vary names the number ('a' or 'b') that f still shows. */
  function pair(v, a, b, as, bs, { keys = [v, ''], text = (p, q) => lin(p, q, v), alts = [] } = {}) {
    const slips = [];
    for (const x of as.concat(near(a))) slips.push({ t: text(x.c, b), kind: x.kind, m: x.m });
    for (const y of bs.concat(near(b))) slips.push({ t: text(a, y.c), kind: y.kind, m: y.m });
    for (const x of as) for (const y of bs) slips.push({ t: text(x.c, y.c), kind: y.kind, m: y.m });
    for (const w of alts) slips.push({ t: w.f(a, b), kind: w.kind, m: w.m });
    return { answer: text(a, b), slips, grid: { keys, text, alts, a, b, as, bs, near: [near(a), near(b)] } };
  }
  const work = (name, from, to) => ({ name, from, to });
  const rule = (say) => ({ name: '決まり', say });

  const BOTH = 'かっこの中の、どちらの項にもかけます。', MINUS = '負の数をかけると、かっこの中のどの項も符号が変わります。';
  function distribute(rng, n, v) {
    const a = some(rng, 1, 9, 0.3), b = some(rng, 1, 9), inner = lin(a, b, v);
    const head = n === -1 ? '-' : String(n);
    const text = n !== -1 && rng() < 0.25 ? `(${inner})×${par(n)}` : `${head}(${inner})`;
    const as = n < 0 ? [{ c: -n * a, ...sign(MINUS) }] : [{ c: a, ...partial(BOTH) }];
    const bs = n < 0 ? [{ c: -n * b, ...sign(MINUS) }] : [];
    if (Math.abs(n) > 1) bs.push({ c: b, ...partial(BOTH) });
    return { text, ...pair(v, n * a, n * b, as, bs),
      work: [work(`${v} の項`, `${par(n)}×${a < 0 ? `(${write([a, v])})` : write([a, v])}`, write([n * a, v])), work('数の項', `${par(n)}×${par(b)}`, String(n * b))] };
  }

  const PHASES = [
    { id: 'write', title: '文字を使った式', steps: [
      { id: 'write-mul', title: 'かけ算の記号をはぶく', example: 'x×(-3)×y', letters: ['x', 'y'], weight: 1,
        make(rng) {
          const [v, w] = rng() < 0.5 ? ['x', 'y'] : ['y', 'x'], xy = 'xy', n = some(rng, 2, 9, 0.4), form = int(rng, 0, 3);
          const S = (t, m) => ({ t, kind: 'notation', m }), minus = (c, k) => ({ t: write([-c, k]), ...sign('符号を見直しましょう。') });
          const TIMES = 'かけ算の記号をはぶくだけです。たし算にはなりません。', POWER = '文字の右上の数は、同じ文字をかけた回数です。';
          const say = rule('× をはぶき、数は文字の前に書きます。同じ文字の積は累乗にします。');
          if (form === 0) return { text: `${v}×${par(n)}`, answer: write([n, v]), work: [say],
            slips: [S(`${v}^${Math.abs(n)}`, POWER), S(write([1, v], [n, '']), TIMES), minus(n, v), S(write([n, v + '^2']), POWER)] };
          if (form === 1) return { text: `${v}×${par(n)}×${w}`, answer: write([n, xy]), work: [say],
            slips: [S(write([n, v], [1, w]), TIMES), S(write([n, v], [n, w]), TIMES), minus(n, xy), S(write([1, v], [n, w]), TIMES)] };
          if (form === 2) return { text: `${v}×${v}×${par(n)}`, answer: write([n, v + '^2']), work: [say],
            slips: [S(write([2 * n, v]), `${v}×${v} は ${v} の2乗です。2倍ではありません。`), S(write([n, v]), POWER), minus(n, v + '^2'), S(write([1, v + '^2'], [n, '']), TIMES)] };
          const m = int(rng, 2, 9), n2 = Math.abs(n), KEEP = '+ と − の記号は、はぶけません。', op = rng() < 0.5 ? 1 : -1;
          return { text: `${v}×${n2}${op > 0 ? '+' : '-'}${w}×${m}`, answer: write([n2, v], [op * m, w]), work: [rule('はぶけるのは × だけです。+ と − は残します。')],
            slips: [S(write([op * n2 * m, xy]), KEEP), S(write([n2 + op * m, xy]), KEEP), { t: write([n2, v], [-op * m, w]), ...sign('符号を見直しましょう。') }, S(write([m, v], [op * n2, w]), 'どの文字にどの数がかかっているか、見直しましょう。')] };
        } },
      { id: 'write-div', title: 'わり算を分数で書く', example: '3×x÷5', letters: ['x', 'y'], weight: 1.1,
        make(rng) {
          const v = pick(rng, ['x', 'y']), w = v === 'x' ? 'y' : 'x', d = some(rng, 2, 9, 0.35), s = Math.sign(d), D = Math.abs(d), form = int(rng, 0, 2);
          const S = (t, m) => ({ t, kind: 'notation', m }), UNDER = 'わる数は分母に書きます。', minus = (t) => ({ t, ...sign('符号を見直しましょう。') });
          const say = rule('÷ は使わず、わる数を分母にした分数で書きます。');
          if (form === 0) return { text: `${v}÷${par(d)}`, answer: over(s, v, D), work: [say],
            slips: [S(over(d, v, 1), UNDER), minus(over(-s, v, D)), S(write([1, v], [-d, '']), 'わり算は、ひき算にはなりません。'), minus(over(-d, v, 1))] };
          if (form === 1) {
            const n = int(rng, 2, 9);
            return { text: rng() < 0.5 ? `${n}×${v}÷${par(d)}` : `${v}÷${par(d)}×${n}`, answer: over(s * n, v, D), work: [say], coprime: [n, D],
              slips: [S(over(s * D, v, n), UNDER), S(over(s, v, D * n), 'かける数は分子に書きます。'), S(over(s * n * D, v, 1), UNDER), minus(over(-s * n, v, D))] };
          }
          return { text: `${v}÷${par(d)}×${w}`, answer: over(s, 'xy', D), work: [say],
            slips: [S(over(d, 'xy', 1), UNDER), minus(over(-s, 'xy', D)), S(`${over(s, v, D)}+${w}`, '× をはぶいても、たし算にはなりません。'), S(`${over(s, v, D)}+${w}/${D}`, '× をはぶいても、たし算にはなりません。')] };
        } },
    ] },
    { id: 'sub', title: '式の値', steps: [
      { id: 'sub-linear', title: '数を代入する', given: 'x=-3', example: '2x+5', letters: ['x', 'a'], weight: 1.3,
        make(rng) {
          const v = pick(rng, this.letters), x = some(rng, 2, 9, 0.7), a = some(rng, 2, 6, 0.4), b = some(rng, 1, 9), val = a * x + b;
          const swap = rng() < 0.3;
          return { given: `${v}=${x}`, text: swap ? write([b, ''], [a, v]) : lin(a, b, v), answer: String(val),
            slips: [{ t: String(-a * x + b), ...sign('かけ算の符号を見直しましょう。負の数は、かっこをつけて代入します。') },
              { t: String(a + x + b), kind: 'subst', m: `${write([a, v])} は ${a}×${v} のことです。たし算ではありません。` },
              { t: String(a * x - b), ...sign('数の項の符号を見直しましょう。') }, ...nearText(val)],
            work: [work('代入する', swap ? `${b}${a < 0 ? '-' : '+'}${Math.abs(a)}×${par(x)}` : `${a}×${par(x)}${plus(b)}`), work('計算する', swap ? `${b}${plus(a * x)}` : `${a * x}${plus(b)}`)] };
        } },
      { id: 'sub-square', title: '2乗のある式', given: 'x=-3', example: '2x^2-5', letters: ['x', 'a'], weight: 1.4,
        make(rng) {
          const v = pick(rng, this.letters), x = some(rng, 2, 6, 0.75), c = pick(rng, [1, 1, -1, -1, 2, 3, -2]), b = rng() < 0.4 ? 0 : some(rng, 1, 9), val = c * x * x + b;
          const tail = b ? plus(b) : '';
          return { given: `${v}=${x}`, text: write([c, v + '^2'], [b, '']), answer: String(val),
            slips: [{ t: String(-c * x * x + b), ...sign(c < 0 ? '先に2乗してから、前の − をつけます。' : '負の数の2乗は、正の数になります。') },
              { t: String(c * 2 * x + b), kind: 'square', m: '2乗は、同じ数を2回かけることです。2倍ではありません。' },
              ...(Math.abs(c) > 1 ? [{ t: String(c * c * x * x + b), kind: 'square', m: `2乗するのは ${v} だけです。前の数は2乗しません。` }] : []), ...nearText(val)],
            work: [work('代入する', `${c === 1 ? '' : c === -1 ? '-' : c + '×'}${par(x)}^2${tail}`), work('計算する', `${c === 1 ? '' : c === -1 ? '-' : c + '×'}${x * x}${tail}`)] };
        } },
      { id: 'sub-two', title: '2つの文字に代入する', given: 'x=2,y=-3', example: '3x-2y', letters: ['x', 'y'], weight: 1.7,
        make(rng) {
          const x = some(rng, 2, 6, 0.4), y = some(rng, 2, 6, 0.6), a = some(rng, 2, 5, 0.3), b = some(rng, 2, 5), val = a * x + b * y;
          const S = sign('符号を見直しましょう。負の数は、かっこをつけて代入します。');
          return { given: `x=${x},y=${y}`, text: write([a, 'x'], [b, 'y']), answer: String(val),
            slips: [{ t: String(a * x - b * y), ...S }, { t: String(-a * x + b * y), ...S },
              { t: String(a * y + b * x), kind: 'subst', m: 'x と y に入れる数が、逆になっています。' }, ...nearText(val)],
            work: [work('代入する', `${a}×${par(x)}${b < 0 ? '-' : '+'}${Math.abs(b)}×${par(y)}`), work('計算する', `${a * x}${plus(b * y)}`)] };
        } },
    ] },
    { id: 'like', title: '同類項', steps: [] },   // filled by drills.js
    { id: 'paren', title: 'かっこのある式', steps: [
      { id: 'paren-times', title: '正の数をかける', example: '3(2x-5)', letters: ['x', 'a'], weight: 1.2,
        make(rng) { return distribute(rng, int(rng, 2, 9), pick(rng, this.letters)); } },
      { id: 'paren-minus', title: '負の数をかける', example: '-2(3x-4)', letters: ['x', 'a'], weight: 1.3,
        make(rng) { return distribute(rng, rng() < 0.3 ? -1 : -int(rng, 2, 9), pick(rng, this.letters)); } },
      { id: 'paren-add', title: 'かっこの式の加法・減法', example: '(3x+2)-(5x-4)', letters: ['x', 'a'], weight: 1.8,
        make(rng) {
          const v = pick(rng, this.letters), s = rng() < 0.7 ? -1 : 1, [a1, a2] = [some(rng, 1, 9, 0.3), some(rng, 1, 9, 0.3)], [b1, b2] = [some(rng, 1, 9), some(rng, 1, 9)];
          const S = sign(s < 0 ? 'ひき算では、後ろのかっこの中の符号がすべて変わります。' : 'たし算では、かっこの中の符号は変わりません。');
          return { text: `(${lin(a1, b1, v)})${s < 0 ? '-' : '+'}(${lin(a2, b2, v)})`,
            ...pair(v, a1 + s * a2, b1 + s * b2, [{ c: a1 - s * a2, ...S }], [{ c: b1 - s * b2, ...S }]),
            work: [work('かっこを外す', write([a1, v], [b1, ''], [s * a2, v], [s * b2, '']))] };
        } },
      { id: 'paren-mix', title: '数をかけてからまとめる', example: '2(x+3)-3(2x-1)', letters: ['x', 'a'], weight: 2.2,
        make(rng) {
          const v = pick(rng, this.letters), m = int(rng, 2, 5), n = some(rng, 2, 5, 0.65), [a1, a2] = [some(rng, 1, 5, 0.25), some(rng, 1, 5, 0.25)], [b1, b2] = [some(rng, 1, 6), some(rng, 1, 6)];
          const S = sign(n < 0 ? '後ろのかっこには、負の数をかけます。どの項も符号が変わります。' : '後ろのかっこの符号を見直しましょう。');
          return { text: `${m}(${lin(a1, b1, v)})${n < 0 ? '-' : '+'}${Math.abs(n)}(${lin(a2, b2, v)})`,
            ...pair(v, m * a1 + n * a2, m * b1 + n * b2, [{ c: m * a1 - n * a2, ...S }],
              [{ c: m * b1 - n * b2, ...S }, { c: m * b1 + Math.sign(n) * b2, ...partial(BOTH) }, { c: b1 + n * b2, ...partial(BOTH) }]),
            work: [work('かっこを外す', write([m * a1, v], [m * b1, ''], [n * a2, v], [n * b2, '']))] };
        } },
    ] },
    { id: 'frac', title: 'わり算と分数', steps: [
      { id: 'frac-div', title: '式を数でわる', example: '(6x-9)÷3', letters: ['x', 'a'], weight: 1.3,
        make(rng) {
          const v = pick(rng, this.letters), n = some(rng, 2, 9, 0.4), a = some(rng, 1, 9, 0.3), b = some(rng, 1, 9);
          const ALL = 'かっこの中の、どちらの項もわります。', S = sign('負の数でわると、どの項も符号が変わります。');
          return { text: `(${lin(a * n, b * n, v)})÷${par(n)}`,
            ...pair(v, a, b, [n < 0 ? { c: -a, ...S } : { c: a * n, ...partial(ALL) }], [{ c: b * n, ...partial(ALL) }, ...(n < 0 ? [{ c: -b, ...S }] : [])]),
            work: [work(`${v} の項`, `${a * n < 0 ? `(${write([a * n, v])})` : write([a * n, v])}÷${par(n)}`, write([a, v])), work('数の項', `${par(b * n)}÷${par(n)}`, String(b))] };
        } },
      { id: 'frac-like', title: '分数の係数をまとめる', example: '2/3x-1/2x', letters: ['x', 'a'], weight: 2,
        make(rng) {
          const v = pick(rng, this.letters), [d1, d2] = pick(rng, [[2, 3], [3, 2], [2, 4], [4, 2], [3, 6], [6, 3], [2, 6], [6, 2], [3, 4], [4, 3], [2, 5], [5, 2], [4, 6], [6, 4]]);
          const p1 = int(rng, 1, d1), p2 = some(rng, 1, d2), L = [d1, 2 * d1, 3 * d1, 4 * d1, 5 * d1].find((k) => k % d2 === 0), n1 = p1 * L / d1, n2 = p2 * L / d2, t = (n, d) => write([rat(n, d), v]);
          return { text: write([rat(p1, d1), v], [rat(p2, d2), v]), answer: t(n1 + n2, L), coprime: [p1, d1], coprime2: [p2, d2],
            slips: [{ t: t(p1 + p2, d1 + d2), kind: 'fraction', m: '分母どうしは、たしません。通分してから分子だけを計算します。' },
              { t: t(p1 + p2, L), kind: 'fraction', m: '通分するときは、分子にも同じ数をかけます。' },
              { t: t(n1 - n2, L), ...sign('符号を見直しましょう。') }, { t: t(n1 + n2 + 1, L), ...CALC }, { t: t(n1 + n2 - 1, L), ...CALC }],
            work: [work('通分する', `${n1}/${L}${v}${n2 < 0 ? '-' : '+'}${Math.abs(n2)}/${L}${v}`)] };
        } },
      { id: 'frac-times', title: '分数のある式に数をかける', example: '6(2/3x-1/2)', letters: ['x', 'a'], weight: 1.8,
        make(rng) {
          const v = pick(rng, this.letters), [d1, d2, L] = pick(rng, [[2, 3, 6], [3, 2, 6], [2, 4, 4], [4, 2, 4], [3, 4, 12], [4, 3, 12], [2, 5, 10], [5, 2, 10], [6, 4, 12], [3, 6, 6], [2, 8, 8]]);
          const n = rng() < 0.3 ? -L : L, p1 = int(rng, 1, d1), p2 = some(rng, 1, d2), a = n * p1 / d1, b = n * p2 / d2;
          const DEN = { kind: 'fraction', m: '分子にかけたあと、分母でわります。' }, S = sign(MINUS);
          return { text: `${n}(${lin(rat(p1, d1), rat(p2, d2), v)})`, coprime: [p1, d1], coprime2: [p2, d2],
            ...pair(v, a, b, [{ c: n * p1, ...DEN }, ...(n < 0 ? [{ c: -a, ...S }] : [])], [{ c: n * p2, ...DEN }, { c: rat(p2, d2), ...partial(BOTH) }, ...(n < 0 ? [{ c: -b, ...S }] : [])]),
            work: [work(`${v} の項`, `${par(n)}×${write([rat(p1, d1), v])}`, write([a, v])), work('数の項', `${par(n)}×${p2 < 0 ? `(${write([rat(p2, d2), ''])})` : write([rat(p2, d2), ''])}`, String(b))] };
        } },
    ] },
  ];
  return { PHASES, int, pick, some, par, plus, write, over, pair, work, rule, sign, partial, CALC };
});
