/* Expansion and square roots (third year of junior high to first year of high school).
 * Same contract as steps.js. Roots are kept as √n in a term's letters part ("√3"), which algebra.js understands. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./algebra.js') : root.Algebra, node ? require('./steps.js') : root.Steps);
  if (node) module.exports = ns;
  else root.StepsH1 = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S) {
  'use strict';
  const { rat, gcd } = A;
  const { int, pick, some, par, write, over, pair, work, rule, sign, partial, CALC } = S;
  const because = (kind, m) => ({ kind, m });
  const sq = (v) => v + '^2';
  const MISSING = 'かけ合わせていない項があります。外側どうし、内側どうしの積も忘れずに。';

  // Lead term + a·x + b, with the lead fixed: the answer shape of most expansions
  const quad = (lead, v) => (a, b) => write([lead, sq(v)], [a, v], [b, '']);
  const noMiddle = (lead, v, m = MISSING) => ({ vary: 'b', f: (a, b) => write([lead, sq(v)], [b, '']), ...because('missing', m) });

  // ---- roots ----
  // c√n as a [coefficient, letters] pair with the largest square taken out
  const rt = (c, n) => { const r = A.root(n); return [c * r.out, r.in > 1 ? '√' + r.in : '']; };
  const FREE = [2, 3, 5, 6, 7, 10];   // square-free
  const surd = (c, m) => write([c, '√' + m]);

  const EXPAND = [
    { id: 'expand-mono', title: '単項式をかける', example: '3x(2x-5)', letters: ['x', 'a'], weight: 1.2,
      make(rng) {
        const v = pick(rng, this.letters), k = some(rng, 2, 6, 0.35), a = some(rng, 1, 6, 0.2), b = some(rng, 1, 9);
        const text = `${write([k, v])}(${write([a, v], [b, ''])})`, [A1, B1] = [k * a, k * b];
        return { text, ...pair(v, A1, B1, [{ c: k + a, ...because('calc', '係数どうしは、たすのではなくかけます。') }, ...(k < 0 ? [{ c: -A1, ...sign('負の数をかけると、どの項も符号が変わります。') }] : [])],
          [{ c: b, ...partial('かっこの中の、どちらの項にもかけます。') }, ...(k < 0 ? [{ c: -B1, ...sign('負の数をかけると、どの項も符号が変わります。') }] : [])],
          { keys: [sq(v), v], text: (p, q) => write([p, sq(v)], [q, v]), alts: [{ vary: 'a', f: (p, q) => write([p, sq(v)], [q, '']), ...because('power', `後ろの項にも ${v} をかけます。`) }] }),
          work: [work('前の項', `${k < 0 ? `(${write([k, v])})` : write([k, v])}×${a < 0 ? `(${write([a, v])})` : write([a, v])}`, write([A1, sq(v)])), work('後ろの項', `${k < 0 ? `(${write([k, v])})` : write([k, v])}×${par(b)}`, write([B1, v]))] };
      } },
    { id: 'expand-two', title: '(x+a)(x+b) の形', example: '(x+3)(x-5)', letters: ['x', 'a'], weight: 1.3,
      make(rng) {
        const v = pick(rng, this.letters), p = some(rng, 1, 9), q = some(rng, 1, 9), f = (n) => `(${write([1, v], [n, ''])})`;
        if (Math.abs(p) === Math.abs(q)) return null;
        return { text: f(p) + f(q), ...pair(v, p + q, p * q, [{ c: p - q, ...sign('2つの数を、符号をつけたままたします。') }, { c: -p - q, ...sign('2つの数の和の符号を見直しましょう。') }],
          [{ c: -p * q, ...sign('2つの数の積の符号を見直しましょう。') }, { c: p + q, ...because('mixed', '数の項は、2つの数の積です。') }], { text: quad(1, v), alts: [noMiddle(1, v)] }),
          work: [work(`${v} の係数`, `${par(p)}+${par(q)}`, String(p + q)), work('数の項', `${par(p)}×${par(q)}`, String(p * q))] };
      } },
    { id: 'expand-square', title: '2乗の公式', example: '(2x-3)^2', letters: ['x', 'a'], weight: 1.3,
      make(rng) {
        const v = pick(rng, this.letters), m = rng() < 0.5 ? 1 : int(rng, 2, 5), n = some(rng, 1, 9), a = 2 * m * n, b = n * n;
        if (gcd(m, n) > 1) return null;
        const alts = [noMiddle(m * m, v, `真ん中の項 2×${write([m, v])}×${par(n)} を忘れています。`)];
        if (m > 1) alts.push({ vary: 'b', f: (p, q) => quad(m, v)(p, q), ...because('square', `${v} の係数も2乗します。`) });
        return { text: `(${write([m, v], [n, ''])})^2`, ...pair(v, a, b, [{ c: m * n, ...because('double', '真ん中の項は、2つの項の積の2倍です。') }, ...(n < 0 ? [{ c: -a, ...sign('真ん中の項の符号を見直しましょう。') }] : [])],
          [{ c: 2 * n, ...because('square', '最後の項は2乗です。2倍ではありません。') }, ...(n < 0 ? [{ c: -b, ...sign('負の数の2乗は、正の数になります。') }] : [])], { text: quad(m * m, v), alts }),
          work: [work('公式に入れる', `${m > 1 ? `(${write([m, v])})^2` : sq(v)}+2×${write([m, v])}×${par(n)}+${par(n)}^2`)] };
      } },
    { id: 'expand-diff', title: '和と差の積', example: '(3x+2)(3x-2)', letters: ['x', 'a'], weight: 1.1,
      make(rng) {
        const v = pick(rng, this.letters), m = rng() < 0.4 ? 1 : int(rng, 2, 6), n = int(rng, 1, 9), s = rng() < 0.5 ? 1 : -1, f = (k) => `(${write([m, v], [k, ''])})`;
        if (gcd(m, n) > 1) return null;
        return { text: f(s * n) + f(-s * n), ...pair(v, m * m, -n * n, m > 1 ? [{ c: m, ...because('square', `${v} の係数も2乗します。`) }, { c: 2 * m, ...because('square', '2乗と2倍はちがいます。') }] : [],
          [{ c: n * n, ...sign('和と差の積は、2乗の差になります。') }, { c: -2 * n, ...because('square', '最後の項は2乗です。2倍ではありません。') }],
          { keys: [sq(v), ''], text: (p, q) => write([p, sq(v)], [q, '']), alts: [{ vary: 'b', f: (p, q) => write([p, sq(v)], [-s * 2 * m * n, v], [q, '']), ...because('middle', '外側どうしと内側どうしの積は、打ち消し合って 0 になります。') }] }),
          work: [work('公式に入れる', `${m > 1 ? `(${write([m, v])})^2` : sq(v)}-${n}^2`)] };
      } },
    { id: 'expand-cross', title: 'x に係数がある積', example: '(2x+1)(3x-4)', letters: ['x', 'a'], weight: 1.9,
      make(rng) {
        const v = pick(rng, this.letters), a = int(rng, 1, 4), c = int(rng, 2, 5), b = some(rng, 1, 7), d = some(rng, 1, 7), f = (m, n) => `(${write([m, v], [n, ''])})`;
        if (gcd(a, b) > 1 || gcd(c, d) > 1 || (a === c && Math.abs(b) === Math.abs(d))) return null;
        const mid = a * d + b * c;
        return { text: f(a, b) + f(c, d), ...pair(v, mid, b * d, [{ c: a * d - b * c, ...sign('外側の積と内側の積の、符号を見直しましょう。') }, { c: b + d, ...because('partial', `${v} の係数も、いっしょにかけます。`) }, { c: a * d, ...partial('内側どうしの積も加えます。') }],
          [{ c: -b * d, ...sign('数の項の符号を見直しましょう。') }, { c: b + d, ...because('mixed', '数の項は、2つの数の積です。') }], { text: quad(a * c, v), alts: [noMiddle(a * c, v)] }),
          work: [work('外側+内側', `${write([a * d, v], [b * c, v])}`, write([mid, v])), work('数の項', `${par(b)}×${par(d)}`, String(b * d))] };
      } },
    { id: 'expand-mix', title: '展開してからまとめる', example: '(x+3)^2-(x+1)(x-5)', letters: ['x', 'a'], weight: 2.6,
      make(rng) {
        const v = pick(rng, this.letters), s = rng() < 0.65 ? -1 : 1, p = some(rng, 1, 6), q = some(rng, 1, 6), r = some(rng, 1, 6), f = (n) => `(${write([1, v], [n, ''])})`;
        if (Math.abs(q) === Math.abs(r)) return null;
        const S1 = sign(s < 0 ? 'ひき算では、後ろの展開をかっこに入れて、どの項の符号も変えます。' : '後ろの展開の符号を見直しましょう。');
        return { text: `${f(p)}^2${s < 0 ? '-' : '+'}${f(q)}${f(r)}`,
          ...pair(v, 2 * p + s * (q + r), p * p + s * q * r, [{ c: 2 * p - s * (q + r), ...S1 }, { c: p + s * (q + r), ...because('double', '2乗の真ん中の項は、積の2倍です。') }], [{ c: p * p - s * q * r, ...S1 }], { text: quad(1 + s, v) }),
          work: [work('展開する', `${write([1, sq(v)], [2 * p, v], [p * p, ''])}${s < 0 ? '-' : '+'}(${write([1, sq(v)], [q + r, v], [q * r, ''])})`)] };
      } },
    { id: 'expand-three', title: '置きかえて展開する', example: '(x+y+1)(x+y-2)', letters: ['x', 'y'], weight: 2.4,
      make(rng) {
        const e = rng() < 0.65 ? 1 : -1, p = some(rng, 1, 6), q = some(rng, 1, 6), f = (n) => `(${write([1, 'x'], [e, 'y'], [n, ''])})`, u = write([1, 'x'], [e, 'y']);
        if (Math.abs(p) === Math.abs(q)) return null;
        const text = (cross) => (a, b) => write([1, 'x^2'], [cross, 'xy'], [1, 'y^2'], [a, 'x'], [e * a, 'y'], [b, '']);
        return { text: f(p) + f(q), ...pair('x', p + q, p * q, [{ c: p - q, ...sign('2つの数を、符号をつけたままたします。') }, { c: -p - q, ...sign('2つの数の和の符号を見直しましょう。') }], [{ c: -p * q, ...sign('2つの数の積の符号を見直しましょう。') }, { c: p + q, ...because('mixed', '数の項は、2つの数の積です。') }],
          { text: text(2 * e), alts: [{ vary: 'b', f: text(0), ...because('missing', `(${u.replace('-', '−')})² の、真ん中の項を忘れています。`) }] }),
          work: [{ name: '置きかえる', say: `${u.replace('-', '−')} を1つの文字とみて展開し、もとにもどします。` }, work('もどす', `(${u})^2${p + q < 0 ? '-' : '+'}${Math.abs(p + q) === 1 ? '' : Math.abs(p + q)}(${u})${p * q < 0 ? '' : '+'}${p * q}`)] };
      } },
  ];

  const OUT = because('root', '√ の外に出すのは、2乗する前の数です。');
  const ROOTS = [
    { id: 'root-simplify', title: '√ の中を小さくする', example: '√72', letters: ['√'], weight: 1.1,
      make(rng) {
        const k = int(rng, 2, 7), m = pick(rng, FREE), c = rng() < 0.3 ? int(rng, 2, 4) : 1;
        if (k * k * m > 200) return null;
        const free = A.root(k).in === k;
        return { text: `${c > 1 ? c : ''}√${k * k * m}`, answer: surd(c * k, m),
          slips: [{ t: surd(c * k * k, m), ...OUT }, ...(free ? [{ t: surd(c * m, k), ...because('root', '√ の外に出る数と、中に残る数が逆です。') }] : []),
            ...(c > 1 ? [{ t: surd(c + k, m), ...because('root', '√ の外に出した数は、前の数にかけます。') }, { t: surd(k, m), ...because('root', '√ の前にあった数も、かけます。') }] : []),
            ...[1, -1, 2].map((d) => ({ t: surd(c * k + d, m), ...CALC }))],
          work: [work('2乗をさがす', `${c > 1 ? c + '×' : ''}√${k * k}×√${m}`)] };
      } },
    { id: 'root-mul', title: 'かけ算・わり算', example: '√6×√10', letters: ['√'], weight: 1.4,
      make(rng) {
        const ADD = because('root', '√ の中どうしは、たし算ではなくかけ算をします。');
        if (rng() < 0.35) {
          const b = pick(rng, [2, 3, 5, 6, 7]), k = int(rng, 2, 5), m = pick(rng, [2, 3, 5, 6, 7]), n = k * k * m * b;
          if (n > 300) return null;
          return { text: `√${n}÷√${b}`, answer: surd(k, m),
            slips: [{ t: surd(k * k, m), ...OUT }, { t: write(rt(1, n * b)), ...because('root', 'かけ算ではなく、わり算です。') }, { t: write(rt(1, n - b)), ...because('root', '√ の中どうしは、ひき算ではなくわり算をします。') }, { t: surd(k + 1, m), ...CALC }, { t: surd(k - 1, m), ...CALC }],
            work: [work('1つの√にする', `√${k * k * m}`)] };
        }
        const g = pick(rng, [2, 3, 5]), p = pick(rng, [1, 2, 3, 5, 7]), q = pick(rng, [1, 2, 3, 5, 7]), c = rng() < 0.35 ? int(rng, 2, 4) : 1, d = c > 1 && rng() < 0.5 ? int(rng, 2, 3) : 1;
        const [a, b] = [g * p, g * q];
        if (p === q || A.root(a).out > 1 || A.root(b).out > 1 || A.root(p * q).out > 1) return null;
        const r = (n, x) => `${n > 1 ? n : ''}√${x}`, k = c * d * g, m = p * q;
        return { text: `${r(c, a)}×${r(d, b)}`, answer: surd(k, m),
          slips: [{ t: write(rt(c * d, a + b)), ...ADD }, { t: surd(k * g, m), ...OUT }, { t: surd(c * d, m), ...because('root', `√${g}×√${g} は ${g} です。√ の外に出します。`) }, { t: surd(k + 1, m), ...CALC }, { t: surd(k - 1 || k + 2, m), ...CALC }],
          work: [work('1つの√にする', `${r(c * d, a * b)}`)] };
      } },
    { id: 'root-add', title: 'たし算・ひき算', example: '√12+√27', letters: ['√'], weight: 1.6,
      make(rng) {
        const m = pick(rng, FREE), n = rng() < 0.3 ? 3 : 2, terms = Array.from({ length: n }, () => ({ k: int(rng, 1, 5), c: rng() < 0.3 ? int(rng, 2, 4) : 1, s: rng() < 0.45 ? -1 : 1 }));
        terms[0].s = 1;
        if (terms.some((t) => t.k * t.k * m > 200) || terms.every((t) => t.k === terms[0].k)) return null;
        const val = (list) => list.reduce((x, t) => x + t.s * t.c * t.k, 0), k = val(terms), inside = terms.reduce((x, t) => x + t.s * t.c * t.c * t.k * t.k * m, 0);
        const text = terms.map((t, i) => (t.s < 0 ? '-' : i ? '+' : '') + (t.c > 1 ? t.c : '') + '√' + t.k * t.k * m).join('');
        if (!k) return null;
        return { text, answer: surd(k, m),
          slips: [...(inside > 0 ? [{ t: write(rt(1, inside)), ...because('root', '√ の中どうしは、たしたりひいたりできません。') }] : []),
            ...terms.slice(1).map((t, i) => ({ t: write([val(terms.map((u, j) => (j === i + 1 ? { ...u, s: -u.s } : u))), '√' + m]), ...sign('たし算とひき算の符号を見直しましょう。') })),
            { t: surd(terms.reduce((x, t) => x + t.s * t.c * t.k * t.k, 0), m), ...OUT }, ...[1, -1, 2, -2].map((d) => ({ t: surd(k + d, m), ...CALC }))],
          work: [work('√ の中をそろえる', write(...terms.map((t) => [t.s * t.c * t.k, '√' + m])))] };
      } },
    { id: 'root-rational', title: '分母を有理化する', example: '6/√3', letters: ['√'], weight: 1.4,
      make(rng) {
        const m = pick(rng, FREE), c = int(rng, 1, 15), g = gcd(c, m), v = '√' + m;
        const BOTH = because('root', `分母と分子の両方に √${m} をかけます。`);
        return { text: `${c}/${v}`, answer: over(c / g, v, m / g),
          slips: [{ t: over(c, v, 1), ...because('root', `分母の √${m}×√${m} は ${m} です。分母に残ります。`) }, { t: write([rat(c, m), '']), ...BOTH }, { t: over(1, v, m), ...because('root', '分子にあった数も、かけます。') },
            { t: over(c / g, v, m / g + 1), ...CALC }, { t: over(c / g + 1, v, m / g), ...CALC }, { t: over(c / g + m / g, v, m / g), ...CALC }].filter((s) => A.expandedIssue(s.t) === null),
          work: [work(`√${m} をかける`, `(${c}×${v})/(${v}×${v})`)] };
      } },
    { id: 'root-expand', title: '√ のある式の展開', example: '(√3+2)(√3-5)', letters: ['√'], weight: 2.1,
      make(rng) {
        const m = pick(rng, [2, 3, 5, 6, 7]), v = '√' + m, form = int(rng, 0, 2), f = (n) => `(${v}${n < 0 ? '' : '+'}${n})`;
        const SQ = (n) => because('root', `(√${n})² は ${n} です。`);
        const ab = (key) => ({ keys: ['', key], text: (a, b) => write([a, ''], [b, key]) });
        const noRoot = { vary: 'a', f: (a) => String(a), ...because('missing', '真ん中の項を忘れています。') };
        if (form === 0) {
          const p = some(rng, 1, 6), q = some(rng, 1, 6);
          if (Math.abs(p) === Math.abs(q)) return null;
          return { text: f(p) + f(q), ...pair('', m + p * q, p + q, [{ c: m - p * q, ...sign('数どうしの積の符号を見直しましょう。') }, { c: p * q, ...SQ(m) }, { c: m * m + p * q, ...SQ(m) }],
            [{ c: p - q, ...sign('2つの数を、符号をつけたままたします。') }, { c: -p - q, ...sign('√ の項の符号を見直しましょう。') }], ab(v)),
            work: [work('展開する', `${v}^2${p + q < 0 ? '-' : '+'}${Math.abs(p + q) === 1 ? '' : Math.abs(p + q)}${v}${p * q < 0 ? '' : '+'}${p * q}`)] };
        }
        if (form === 1) {
          const p = some(rng, 1, 6);
          return { text: `${f(p)}^2`, ...pair('', m + p * p, 2 * p, [{ c: m * m + p * p, ...SQ(m) }, { c: m + 2 * p, ...because('square', '数の項は2乗です。2倍ではありません。') }], [{ c: p, ...because('double', '真ん中の項は、2つの項の積の2倍です。') }, { c: -2 * p, ...sign('真ん中の項の符号を見直しましょう。') }], { ...ab(v), alts: [noRoot] }),
            work: [work('公式に入れる', `${v}^2+2×${v}×${par(p)}+${par(p)}^2`)] };
        }
        const n = pick(rng, [2, 3, 5, 6, 7, 10]), s = rng() < 0.5 ? -1 : 1;
        if (n >= m) return null;
        const [c, key] = rt(2 * s, m * n);
        return { text: `(${v}${s < 0 ? '-' : '+'}√${n})^2`, ...pair('', m + n, c, [{ c: m - n, ...sign('後ろの項も2乗すると、正の数になります。') }, { c: m * m + n * n, ...SQ(m) }], [{ c: c / 2, ...because('double', '真ん中の項は、2つの項の積の2倍です。') }, { c: -c, ...sign('真ん中の項の符号を見直しましょう。') }], { ...ab(key), alts: [noRoot] }),
          work: [work('公式に入れる', `${v}^2${s < 0 ? '-' : '+'}2×${v}×√${n}+√${n}^2`)] };
      } },
    { id: 'root-conj', title: '分母が2項の有理化', example: '2/(√5-√3)', letters: ['√'], weight: 2.2,
      make(rng) {
        const m = pick(rng, [2, 3, 5, 6, 7, 10]), plain = rng() < 0.5, n = plain ? int(rng, 1, 3) ** 2 : pick(rng, [2, 3, 5, 6, 7]), s = rng() < 0.5 ? -1 : 1, D = m - n, c = rng() < 0.4 ? int(rng, 1, 3) : D * int(rng, 1, 2);
        if (D <= 0 || c > 12) return null;
        const v = '√' + m, tail = plain ? '' : '√' + n, t = plain ? Math.sqrt(n) : 1;
        const T = (sg, d) => { const g = gcd(c, d), k = c / g, top = write([k, v], [sg * k * t, tail]); return d === g ? top : `(${top})/${d / g}`; };
        const bottom = write([1, v], [s * t, tail]), other = write([1, v], [-s * t, tail]);
        const FLIP = sign('分母と符号を変えた式を、分母と分子にかけます。'), SUM = because('root', '分母は (a+b)(a−b)=a²−b² で、2乗の差になります。');
        return { text: `${c}/(${bottom})`, answer: T(-s, D), slips: [{ t: T(s, D), ...FLIP }, { t: T(-s, m + n), ...SUM }, { t: T(s, m + n), ...SUM }],
          work: [work('分母', `(${bottom})(${other})`, String(D)), work('分子', `${c === 1 ? '' : c}(${other})`.replace(/^\((.*)\)$/, '$1'), write([c, v], [-s * c * t, tail]))] };
      } },
  ];

  return { PHASES: [
    { id: 'expand', course: 'h1', title: '展開', steps: EXPAND },
    { id: 'root', course: 'h1', title: '平方根', steps: ROOTS },
  ] };
});
