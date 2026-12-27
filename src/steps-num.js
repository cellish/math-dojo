/* First year: positive and negative numbers, and linear equations. Same contract as steps.js; the answers are numbers.
 * An equation has judge 'solve' and unknown 'x': its text is an equation, its answer the value of x. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./algebra.js') : root.Algebra, node ? require('./steps.js') : root.Steps);
  if (node) module.exports = ns;
  else root.StepsNum = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S) {
  'use strict';
  const { rat, gcd } = A;
  const { int, pick, some, par, plus, write, over, work, sign, CALC } = S;
  const NONE = [''];   // no letter keys
  const num = (r) => write([r, '']);
  const because = (kind, m) => ({ kind, m });
  const say = (name, text) => ({ name, say: text });
  const shown = (n) => String(n).replace('-', '−');
  const lcm = (a, b) => a * b / gcd(a, b);

  /* slips(answer, list): list of [value, reason]. A wrong value with a fraction would stand out beside a whole answer, so
   * it is dropped then; the opposite sign and near misses fill up. */
  function slips(ans, list) {
    const r = typeof ans === 'number' ? rat(ans) : ans, out = [];
    for (const [v, why] of list) {
      const x = typeof v === 'number' ? rat(Math.round(v * 5040), 5040) : v;
      if (Number.isFinite(x.n) && !(r.d === 1 && x.d > 1) && x.d < 100) out.push({ t: num(x), ...why });
    }
    out.push({ t: num(rat(-r.n, r.d)), ...sign('符号を見直しましょう。') });
    for (const d of [1, -1, 2, -2]) out.push({ t: num(rat(r.n + d, r.d)), ...CALC });
    return out;
  }

  // ---- positive and negative numbers ----
  const COUNT = 'かける・わる数のうち、負の数が偶数個なら +、奇数個なら − になります。';
  const NUM = [
    { id: 'num-add', title: 'たし算・ひき算', example: '-3-(-5)', letters: NONE, weight: 0.8,
      make(rng) {
        const a = some(rng, 1, 15, 0.6), b = some(rng, 1, 15, 0.6), s = rng() < 0.5 ? 1 : -1;
        if (a > 0 && b > 0 && (s > 0 || a > b)) return null;
        const why = b < 0 ? (s < 0 ? '負の数をひくことは、正の数をたすことと同じです。' : '負の数をたすことは、正の数をひくことと同じです。') : '数直線で、どちら向きに進むかを考えましょう。';
        return { text: `${a < 0 && rng() < 0.4 ? `(${a})` : a}${s < 0 ? '-' : '+'}${par(b)}`, answer: String(a + s * b), slips: slips(a + s * b, [[a - s * b, sign(why)], [-(a - s * b), sign(why)]]),
          work: b < 0 ? [work('かっこを外す', `${a}${plus(s * b)}`)] : [say('考え方', `${shown(a)} から、${s > 0 ? '正' : '負'}の向きに ${b} 進みます。`)] };
      } },
    { id: 'num-terms', title: '3つ以上の数の加減', example: '-4-(-7)+2-9', letters: NONE, weight: 1.4,
      make(rng) {
        const ts = Array.from({ length: int(rng, 3, 4) }, (_, i) => ({ v: some(rng, 1, 12, i ? 0.4 : 0.6), s: i && rng() < 0.5 ? -1 : 1 })), sum = (l) => l.reduce((x, t) => x + t.s * t.v, 0), val = sum(ts);
        const plain = ts.map((t) => t.s * t.v), P = plain.filter((n) => n > 0).reduce((x, n) => x + n, 0), N = -plain.filter((n) => n < 0).reduce((x, n) => x + n, 0);
        if (!P || !N || !ts.some((t, i) => i && t.v < 0)) return null;
        return { text: ts.map((t, i) => (i ? (t.s < 0 ? '-' : '+') + par(t.v) : t.v)).join(''), answer: String(val),
          slips: slips(val, ts.slice(1).map((t, i) => [sum(ts.map((u, j) => (j === i + 1 ? { v: u.v, s: -u.s } : u))), sign(t.v < 0 ? `${t.s < 0 ? '−' : '+'}(${shown(t.v)}) は ${t.s * t.v < 0 ? '−' : '+'}${Math.abs(t.v)} になります。` : '符号を見直しましょう。')])),
          work: [work('かっこを外す', plain.map((n, i) => (i ? plus(n) : n)).join('')), work('正と負に分ける', `${P}-${N}`)] };
      } },
    { id: 'num-mul', title: 'かけ算・わり算', example: '(-36)÷(-4)', letters: NONE, weight: 0.9,
      make(rng) {
        const a = some(rng, 2, 9, 0.6), b = some(rng, 2, 9, 0.6), c = some(rng, 2, 5), form = int(rng, 0, 3);
        const [text, val, near] = form === 0 ? [`${par(a)}×${par(b)}`, a * b, a * (b + 1)] : form === 1 ? [`${par(a * b)}÷${par(b)}`, a, a + Math.sign(a)]
          : form === 2 ? [`${par(a)}×${par(b)}×${par(c)}`, a * b * c, a * b * (c + 1)] : [`${par(a * c)}÷${par(c)}×${par(b)}`, a * b, a * (b + 1)];
        const all = form === 0 ? [a, b] : form === 1 ? [a * b, b] : form === 2 ? [a, b, c] : [a * c, c, b], neg = all.filter((n) => n < 0).length;
        if (!neg || Math.abs(val) > 200) return null;
        return { text, answer: String(val), slips: slips(val, [[-val, sign(COUNT)], [near, because('table', '九九を確かめましょう。')], [-near, sign(COUNT)], ...(form === 0 ? [[a + b, because('mixed', 'たし算ではなく、かけ算です。')]] : [])]),
          work: [say('符号', `負の数が ${neg}個なので、答えの符号は ${neg % 2 ? '−' : '+'} です。`)] };
      } },
    { id: 'num-pow', title: '累乗', example: '-2^3', letters: NONE, weight: 1,
      make(rng) {
        const b = int(rng, 2, 9), n = b === 2 ? int(rng, 2, 5) : b < 6 ? int(rng, 2, 3) : 2, p = b ** n, form = int(rng, 0, 2), c = some(rng, 2, 4);
        if (form === 0) {
          const val = (-b) ** n;
          return { text: `(-${b})^${n}`, answer: String(val), slips: slips(val, [[-val, sign(`−${b} を ${n}回かけます。負の数が${n % 2 ? '奇数' : '偶数'}個です。`)], [-b * n, because('double', `${n}乗は、${n}倍ではありません。`)], [b * n, because('double', `${n}乗は、${n}倍ではありません。`)]]),
            work: [work('かけ算にもどす', Array(n).fill(`(-${b})`).join('×'))] };
        }
        if (form === 1) return { text: `-${b}^${n}`, answer: String(-p), slips: slips(-p, [[p, sign(`累乗するのは ${b} だけです。− は最後につけます。`)], [-b * n, because('double', `${n}乗は、${n}倍ではありません。`)], [b * n, because('double', `${n}乗は、${n}倍ではありません。`)]]),
          work: [work('かけ算にもどす', `-(${Array(n).fill(b).join('×')})`)] };
        const v = (-b) ** n, val = c * v;
        if (Math.abs(val) > 200) return null;
        return { text: `${par(c)}×(-${b})^${n}`, answer: String(val), slips: slips(val, [[-val, sign('先に累乗を計算し、そのあと符号を決めます。')], [c * -b * n, because('double', `${n}乗は、${n}倍ではありません。`)], [(c * -b) ** n, because('order', '累乗を先に計算します。')]].filter(([x]) => Math.abs(x) < 1000)),
          work: [work('累乗が先', `${par(c)}×${par(v)}`)] };
      } },
    { id: 'num-mix', title: '四則の混じった計算', example: '7-3×(-4)', letters: NONE, weight: 1.6,
      make(rng) {
        const a = some(rng, 1, 12, 0.4), b = int(rng, 2, 6), c = some(rng, 2, 6, 0.7), s = rng() < 0.6 ? -1 : 1, op = s < 0 ? '-' : '+', form = int(rng, 0, 3), FIRST = because('order', 'かけ算・わり算を、たし算・ひき算より先に計算します。'), S1 = sign('符号を見直しましょう。先に計算した結果に、かっこをつけて考えます。');
        const make = (text, val, list, from) => ({ text, answer: String(val), slips: slips(val, list), work: [work('先に計算する', from)] });
        if (form === 0) return make(`${a}${op}${b}×${par(c)}`, a + s * b * c, [[(a + s * b) * c, FIRST], [a - s * b * c, S1]], `${a}${op}${par(b * c)}`);
        if (form === 1) return make(`${a}${op}${par(b * c)}÷${b}`, a + s * c, [[(a + s * b * c) / b, FIRST], [a - s * c, S1]], `${a}${op}${par(c)}`);
        if (form === 2) {
          const d = int(rng, 1, 9), e = int(rng, 1, 9);
          if (Math.abs(d - e) < 2) return null;
          return make(`${par(c)}×(${d}-${e})`, c * (d - e), [[c * d - e, because('order', 'かっこの中を先に計算します。')], [c * (d + e), S1]], `${par(c)}×${par(d - e)}`);
        }
        const sq = c * c;
        return make(`${a}${op}${b}×${par(c)}^2`, a + s * b * sq, [[a - s * b * sq, S1], [(a + s * b) * sq, FIRST], [a + s * b * 2 * c, because('double', '2乗は、2倍ではありません。')]], `${a}${op}${b}×${sq}`);
      } },
    { id: 'num-frac', title: '分数の計算', example: '-2/3+1/2', letters: NONE, weight: 1.7,
      make(rng) {
        const d1 = int(rng, 2, 9), d2 = int(rng, 2, 9), p1 = some(rng, 1, d1 - 1), p2 = some(rng, 1, d2 - 1), f = (n, d) => (n < 0 ? `(-${-n}/${d})` : `${n}/${d}`);
        if (gcd(p1, d1) > 1 || gcd(p2, d2) > 1 || d1 === d2 || (p1 > 0 && p2 > 0)) return null;
        if (rng() < 0.45) {
          const s = rng() < 0.5 ? -1 : 1, L = lcm(d1, d2), n1 = p1 * L / d1, n2 = s * p2 * L / d2;
          if (L > 24) return null;
          return { text: `${p1}/${d1}${s < 0 ? '-' : '+'}${f(p2, d2)}`, answer: num(rat(n1 + n2, L)),
            slips: slips(rat(n1 + n2, L), [[rat(n1 - n2, L), sign('符号を見直しましょう。')], [rat(p1 + s * p2, d1 + d2), because('fraction', '分母どうしは、たしません。通分します。')], [rat(p1 + s * p2, L), because('fraction', '通分するときは、分子にも同じ数をかけます。')]]),
            work: [work('通分する', `${n1}/${L}${n2 < 0 ? '-' : '+'}${Math.abs(n2)}/${L}`)] };
        }
        const div = rng() < 0.5, v = div ? rat(p1 * d2, d1 * p2) : rat(p1 * p2, d1 * d2), w = div ? rat(p1 * p2, d1 * d2) : rat(p1 * d2, d1 * p2), neg = (r) => rat(-r.n, r.d);
        if (v.d > 30 || Math.abs(v.n) > 30 || (gcd(p1, div ? p2 : d2) === 1 && gcd(d1, div ? d2 : p2) === 1)) return null;
        const FLIP = because('fraction', div ? 'わり算は、わる数の分母と分子を入れかえて、かけ算にします。' : 'かけ算では、分母と分子を入れかえません。');
        return { text: `${f(p1, d1)}${div ? '÷' : '×'}${div && p2 > 0 ? `(${p2}/${d2})` : f(p2, d2)}`, answer: num(v), slips: slips(v, [[neg(v), sign(COUNT)], [w, FLIP], [neg(w), FLIP]]),
          work: div ? [work('かけ算になおす', `${f(p1, d1)}×${Math.abs(p2) === 1 ? par(d2 * p2) : p2 < 0 ? `(-${d2}/${-p2})` : `${d2}/${p2}`}`)] : [say('符号', `負の数が ${[p1, p2].filter((n) => n < 0).length}個です。約分してからかけます。`)] };
      } },
    { id: 'num-prime', title: '素因数分解', example: '360', letters: ['×', '^'], weight: 1.8,
      make(rng) {
        const es = [[2, int(rng, 0, 4)], [3, int(rng, 0, 3)], [5, int(rng, 0, 2)], [7, int(rng, 0, 1)]].filter(([, e]) => e), V = (l) => l.reduce((x, [p, e]) => x * p ** e, 1), n = V(es);
        const T = (l) => l.filter(([, e]) => e).map(([p, e]) => p + (e > 1 ? '^' + e : '')).join('×');
        if (es.length < 2 || n < 12 || n > 500 || es.every(([, e]) => e === 1)) return null;
        const i = es.findIndex(([, e]) => e > 1), j = es.length - 1 === i ? i - 1 : es.length - 1, change = (...ds) => es.map(([p, e], k) => [p, e + (ds.find(([at]) => at === k) || [0, 0])[1]]);
        const W = (l) => ({ t: T(l), kind: 'prime', m: `計算すると ${V(l)} になります。` });
        // The same value with one power left multiplied out: 8×3^2, not finished
        const lump = { t: es.map(([p, e], k) => (k === i ? String(p ** e) : p + (e > 1 ? '^' + e : ''))).join('×'), kind: 'composite', m: 'まだ素数の積になっていません。' };
        const up = rng() < 0.5 ? 1 : -1, dj = es[j][1] > 1 && rng() < 0.5 ? -1 : 1;
        return { judge: 'prime', ask: '次の数を素因数分解しなさい。', text: String(n), answer: T(es),
          sets: [[W(change([i, up])), W(change([j, dj])), W(change([i, up], [j, dj]))], [lump, W(change([i, up])), W(change([j, dj]))]],
          work: [say('わっていく', `${n} を、小さい素数から順にわります。${es.map(([p, e]) => `${p} で ${e}回`).join('、')}。`)] };
      } },
  ];

  // ---- linear equations ----
  const MOVE = sign('移項すると、符号が変わります。'), eq = (q) => ({ judge: 'solve', unknown: 'x', ask: '次の方程式を解きなさい。', ...q });
  const side = (a, b) => write([a, 'x'], [b, '']);
  const divide = (a) => because('divide', `最後に、両辺を x の係数 ${shown(a)} でわります。`);
  const EQ = [
    { id: 'eq-prop', title: '等式の性質', example: 'x+5=-2', letters: NONE, weight: 0.9,
      make(rng) {
        const x = some(rng, 1, 12), a = some(rng, 2, 9, 0.35), b = some(rng, 1, 9), form = int(rng, 0, 2);
        if (form === 0) return eq({ text: `${side(1, b)}=${x + b}`, answer: String(x), slips: slips(x, [[x + 2 * b, MOVE], [-x - 2 * b, MOVE]]), work: [work('移項する', `x=${x + b}${plus(-b)}`)] });
        if (form === 1) return eq({ text: `${side(a, 0)}=${a * x}`, answer: String(x), slips: slips(x, [[a * x - a, because('divide', `x に ${shown(a)} がかかっているので、ひかずに、わります。`)], [a * x + a, because('divide', '両辺を x の係数でわります。')]]), work: [work('両辺をわる', `x=${par(a * x)}÷${par(a)}`)] });
        const k = Math.abs(a), c = some(rng, 1, 9);
        return eq({ text: `x/${k}=${c}`, answer: String(c * k), slips: slips(c * k, [[c + k, because('divide', `x は ${k} でわられているので、両辺に ${k} をかけます。`)], [c - k, because('divide', `両辺に ${k} をかけます。`)], [c / k, because('divide', `わらずに、両辺に ${k} をかけます。`)]]), work: [work('両辺にかける', `x=${par(c)}×${k}`)] });
      } },
    { id: 'eq-one', title: '数の項を移項する', example: '3x-5=10', letters: NONE, weight: 1.3,
      make(rng) {
        const x = some(rng, 1, 9), a = some(rng, 2, 9, 0.3), b = some(rng, 1, 15), c = a * x + b;
        return eq({ text: rng() < 0.2 ? `${b}${a < 0 ? '-' : '+'}${Math.abs(a)}x=${c}` : `${side(a, b)}=${c}`, answer: String(x), slips: slips(x, [[(c + b) / a, MOVE], [a * x, divide(a)], [a * x - a, divide(a)]]),
          work: [work('移項する', `${side(a, 0)}=${c}${plus(-b)}`), work('まとめる', `${side(a, 0)}=${a * x}`)] });
      } },
    { id: 'eq-both', title: '両辺に x がある', example: '5x+3=2x-9', letters: NONE, weight: 1.8,
      make(rng) {
        const x = rng() < 0.2 ? rat(some(rng, 1, 7), int(rng, 2, 4)) : rat(some(rng, 1, 9)), a = some(rng, 1, 9, 0.25), c = some(rng, 1, 9, 0.35), b = rng() < 0.2 ? 0 : some(rng, 1, 12), k = a - c;
        const d = b + k * x.n / x.d;
        if (!k || Math.abs(k) === 1 || !Number.isInteger(d) || Math.abs(d) > 40) return null;
        const div = (n, m) => (m ? rat(n, m) : { n: NaN });
        return eq({ text: `${side(a, b)}=${side(c, d)}`, answer: num(x), slips: slips(x, [[div(d + b, k), MOVE], [div(d - b, a + c), MOVE], [div(d + b, a + c), MOVE], [rat(d - b), divide(k)]].filter(([v]) => Number.isFinite(v.n))),
          work: [work('移項する', `${write([a, 'x'], [-c, 'x'])}=${write([d, ''], [-b, ''])}`), work('まとめる', `${side(k, 0)}=${d - b}`)] });
      } },
    { id: 'eq-paren', title: 'かっこのある方程式', example: '3(x-4)=x+2', letters: NONE, weight: 2.2,
      make(rng) {
        const x = some(rng, 1, 9), m = some(rng, 2, 6, 0.3), p = some(rng, 1, 8), c = rng() < 0.25 ? 0 : some(rng, 1, 7, 0.3), d = m * (x + p) - c * x, k = m - c;
        if (!k || Math.abs(d) > 50) return null;
        return eq({ text: `${m}(${side(1, p)})=${side(c, d)}`, answer: String(x), slips: slips(x, [[(d - p) / k, because('partial', 'かっこの中の、どちらの項にもかけます。')], [(d + m * p) / k, MOVE], ...(m + c ? [[(d - m * p) / (m + c), MOVE]] : [])]),
          work: [work('かっこを外す', `${side(m, m * p)}=${side(c, d)}`), work('まとめる', `${side(k, 0)}=${d - m * p}`)] });
      } },
    { id: 'eq-decimal', title: '小数のある方程式', example: '0.3x-1.2=0.6', letters: NONE, weight: 2.2,
      make(rng) {
        // All in tenths; one of the numbers is often whole, which is where multiplying by 10 gets forgotten
        const x = some(rng, 1, 9), a = some(rng, 2, 15, 0.2), c = rng() < 0.5 ? 0 : some(rng, 1, 9, 0.3), k = a - c, whole = rng() < 0.6, d = whole ? 10 * some(rng, 1, 5) : some(rng, 1, 30), b = d - k * x;
        const t = (n) => String(Math.abs(n) / 10), sd = (n, m) => { const first = n ? (n < 0 ? '-' : '') + (Math.abs(n) === 10 ? '' : t(n)) + 'x' : ''; return first + (m ? (m < 0 ? '-' : first ? '+' : '') + t(m) : '') || '0'; };
        if (!k || !b || Math.abs(b) > 60 || a % 10 === 0) return null;
        return eq({ text: `${sd(a, b)}=${sd(c, d)}`, answer: String(x), slips: slips(x, [...(whole ? [[(d / 10 - b) / k, because('partial', '整数の項にも、10 をかけます。')]] : []), [(d + b) / k, MOVE], [x * 10, because('decimal', '両辺を同じように10倍しても、x の値は変わりません。')]]),
          work: [work('両辺を10倍する', `${side(a, b)}=${side(c, d)}`), work('まとめる', `${side(k, 0)}=${d - b}`)] });
      } },
    { id: 'eq-frac', title: '分数のある方程式', example: 'x/2-3=x/3', letters: NONE, weight: 2.6,
      make(rng) {
        const [p, q] = pick(rng, [[2, 3], [3, 2], [2, 4], [4, 2], [3, 4], [4, 3], [2, 5], [3, 6], [6, 4], [5, 2], [6, 2]]), L = lcm(p, q);
        if (rng() < 0.6) {
          const a = pick(rng, [1, 1, 1, 2, 3]), c = pick(rng, [0, 1, 1, 1]), x = L * some(rng, 1, 3), b = some(rng, 1, 9), k = a * L / p - c * L / q, d = b + k * x / L, s = (n, r, m) => (n ? over(n, 'x', r) : '') + (m ? (n ? plus(m) : m) : '');
          if (gcd(a, p) > 1 || !k || !Number.isInteger(d) || (!d && !c) || Math.abs(d) > 20) return null;
          const M = c ? L : p, K = c ? k : a;
          return eq({ text: `${s(a, p, b)}=${s(c, q, d) || 0}`, answer: String(x), slips: slips(x, [[(d - b) / K, because('partial', `分母をはらうとき、整数の項にも ${M} をかけます。`)], [(d + b) * M / K, MOVE], [x / M, because('partial', '両辺のすべての項に、同じ数をかけます。')]]),
            work: [work(`両辺に ${M} をかける`, `${side(K + (c ? c * L / q : 0), M * b)}=${side(c ? c * L / q : 0, M * d)}`), work('まとめる', `${side(K, 0)}=${M * (d - b)}`)] });
        }
        const t = some(rng, 1, 4), x = some(rng, 1, 9), a = p * t - x, b = q * t - x, u = L / p, v = L / q;
        if (!a || !b || Math.abs(a) > 9 || Math.abs(b) > 9) return null;
        return eq({ text: `(${side(1, a)})/${p}=(${side(1, b)})/${q}`, answer: String(x), slips: slips(x, [[(b - a) / (u - v), because('partial', '分子の、どちらの項にもかけます。かっこをつけて計算します。')], [(q * b - p * a) / (p - q), because('fraction', `両辺に ${L} をかけて、それぞれ約分します。`)], [(v * b + u * a) / (u - v), MOVE]]),
          work: [work(`両辺に ${L} をかける`, `${u === 1 ? side(1, a) : `${u}(${side(1, a)})`}=${v === 1 ? side(1, b) : `${v}(${side(1, b)})`}`), work('まとめる', `${side(u - v, 0)}=${v * b - u * a}`)] });
      } },
    { id: 'eq-ratio', title: '比例式', example: 'x:6=4:3', letters: NONE, weight: 1.4,
      make(rng) {
        const m = int(rng, 1, 9), n = int(rng, 2, 9), k = int(rng, 2, 7), form = int(rng, 0, 2), RULE = because('ratio', '比例式では、外側どうしの積と、内側どうしの積が等しくなります。');
        if (gcd(m, n) > 1) return null;
        // m : n = mk : nk, with one of the numbers unknown
        if (form === 0) return eq({ ask: '次の比例式を解きなさい。', text: `x:${n * k}=${m}:${n}`, answer: String(m * k), slips: slips(m * k, [[n * k * n / m, RULE], [m * n / (n * k), RULE], [n * k - n + m, because('ratio', '差ではなく、何倍になっているかを考えます。')]]).filter((s) => s.t[0] !== '-'), work: [work('積を等しくする', `${n}x=${n * k}×${m}`), work('まとめる', `${n}x=${n * k * m}`)] });
        if (form === 1) return m === 1 ? null : eq({ ask: '次の比例式を解きなさい。', text: `${m * k}:x=${m}:${n}`, answer: String(n * k), slips: slips(n * k, [[m * k * m / n, RULE], [m * k - m + n, because('ratio', '差ではなく、何倍になっているかを考えます。')]]).filter((s) => s.t[0] !== '-'), work: [work('積を等しくする', `${m}x=${m * k}×${n}`), work('まとめる', `${m}x=${m * k * n}`)] });
        const p = some(rng, 1, 6), x = m * k - p;
        if (!x) return null;
        return eq({ ask: '次の比例式を解きなさい。', text: `(${side(1, p)}):${n * k}=${m}:${n}`, answer: String(x), slips: slips(x, [[m * k, because('partial', `x${plus(p).replace('-', '−')} の値から、x を求めます。`)], [m * k + p, MOVE], [(n * k * m - p) / n, because('partial', 'かっこの中の、どちらの項にもかけます。')]]), work: [work('積を等しくする', `${n}(${side(1, p)})=${n * k * m}`), work('両辺をわる', `${side(1, p)}=${m * k}`)] });
      } },
  ];
  return { NUM: { id: 'num', title: '正の数・負の数', steps: NUM }, EQ: { id: 'eq', title: '1次方程式', steps: EQ } };
});
