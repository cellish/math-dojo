/* Quadratic equations. Same contract as steps.js, with judge 'roots': the answer lists the solutions, '2,-3', '2±√3',
 * '(-3±√5)/2' or '3', and their order does not matter. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./algebra.js') : root.Algebra, node ? require('./steps.js') : root.Steps);
  if (node) module.exports = ns;
  else root.StepsQuad = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S) {
  'use strict';
  const { rat, gcd } = A;
  const { int, pick, some, par, plus, write, work, sign, CALC } = S;
  const because = (kind, m) => ({ kind, m }), say = (name, text) => ({ name, say: text.replace(/-/g, '−') });
  const quad = (a, b, c) => write([a, 'x^2'], [b, 'x'], [c, '']);
  const num = (r) => write([r, '']);
  const pairOf = (p, q) => (p.n * q.d === q.n * p.d ? num(p) : `${num(p)},${num(q)}`);
  const two = (p, q) => pairOf(rat(p), rat(q));
  /* (p±√n)/d in its simplest form; null when √n is not needed or not real */
  function surd(p, n, d = 1) {
    if (n <= 0) return null;
    const r = A.root(n);
    if (r.in === 1) return null;
    const g = gcd(gcd(p, r.out), d), k = r.out / g, top = `${p ? p / g : ''}±${k > 1 ? k : ''}√${r.in}`;
    return d / g === 1 ? top : `(${top})/${d / g}`;
  }
  const HALF = because('half', '2乗して同じ数になるのは、正の数と負の数の2つです。');
  const BOTH = sign('かっこの中が 0 になる x の値です。符号が逆になります。');
  const eq = (text, answer, list, lines, extra) => ({ judge: 'roots', unknown: 'x', ask: '次の方程式を解きなさい。', text, answer,
    slips: list.filter(([t]) => t).map(([t, why]) => ({ t, ...why })), work: lines, ...extra });
  const nears = (p, q) => [[p + 1, q], [p, q + 1], [p - 1, q], [p, q - 1], [p + 1, q - 1]].map(([a, b]) => [two(a, b), CALC]);
  const KEYS = ['±', '√', ','];

  const STEPS = [
    { id: 'quad-square', title: 'x² = k の形', example: '2x^2=50', letters: KEYS, weight: 1.4,
      make(rng) {
        const a = pick(rng, [1, 1, 2, 3, 4, 5]), whole = rng() < 0.45, k = whole ? int(rng, 2, 9) ** 2 : int(rng, 2, 30), r = A.root(k), form = int(rng, 0, 1);
        if (!whole && r.in === 1) return null;
        const pm = (n) => { const t = A.root(n); return t.in === 1 ? `±${t.out}` : surd(0, n); }, plusOnly = (t) => t.replace('±', '');
        const list = [[plusOnly(pm(k)), HALF], [`±${k}`, because('double', '2乗して k になる数です。平方根を求めます。'.replace('k', k))], ...(a > 1 ? [[pm(a * k), because('divide', `先に、両辺を ${a} でわります。`)], [plusOnly(pm(a * k)), because('divide', `先に、両辺を ${a} でわります。`)]] : []), ...(k % 2 === 0 ? [[`±${k / 2}`, because('double', '2でわるのではなく、平方根を求めます。')]] : []), [String(k), HALF], [pm(k + 1), CALC]];
        return eq(form ? `${write([a, 'x^2'])}=${a * k}` : `${quad(a, 0, -a * k)}=0`, pm(k), list, [...(a > 1 || !form ? [work('x²= の形に', `x^2=${k}`)] : []), say('平方根を求める', `2乗して ${k} になる数は、正と負の2つあります。`)]);
      } },
    { id: 'quad-shift', title: '(x+p)² = k の形', example: '(x-3)^2=5', letters: KEYS, weight: 1.8,
      make(rng) {
        const p = some(rng, 1, 9), whole = rng() < 0.4, k = whole ? int(rng, 2, 7) ** 2 : int(rng, 2, 28), m = Math.sqrt(k), text = `(${write([1, 'x'], [p, ''])})^2=${k}`;
        if (!whole && Number.isInteger(m)) return null;
        const MOVE = sign('移項すると、符号が変わります。'), first = work('平方根を求める', `${write([1, 'x'], [p, ''])}=${whole ? `±${m}` : surd(0, k)}`);
        if (whole) return eq(text, two(-p + m, -p - m), [[two(p + m, p - m), MOVE], [num(rat(-p + m)), HALF], [two(-p + k, -p - k), because('double', '右辺の平方根を求めます。')], [num(rat(p + m)), MOVE], ...nears(-p + m, -p - m)], [first, work('移項する', `x=${-p}±${m}`)]);
        const one = surd(-p, k).replace('±', '+');
        return eq(text, surd(-p, k), [[surd(p, k), MOVE], [one, HALF], [surd(p, k).replace('±', '+'), MOVE], [two(-p + k, -p - k), because('double', '右辺の平方根を求めます。')]], [first]);
      } },
    { id: 'quad-common', title: 'x でくくる', example: 'x^2-5x=0', letters: KEYS, weight: 1.4,
      make(rng) {
        const a = pick(rng, [1, 1, 1, 2, 3, 4]), r = some(rng, 1, 9), b = -a * r, moved = rng() < 0.35, LOST = because('half', 'x でわると、x=0 の解を見落とします。x でくくります。');
        return eq(moved ? `${write([a, 'x^2'])}=${write([-b, 'x'])}` : `${quad(a, b, 0)}=0`, two(0, r),
          [[two(0, -r), BOTH], [String(r), LOST], [String(-r), LOST], [`±${Math.abs(r)}`, because('double', '一方の解は 0 です。x でくくって考えます。')], ...(a > 1 ? [[two(0, a * r), because('divide', `かっこの中を 0 にする x を、${a} でわって求めます。`)]] : [])],
          [work('左辺を因数分解', `${write([a, 'x'])}(${write([1, 'x'], [-r, ''])})=0`), say('0 になるのは', '積が 0 なので、どちらかの因数が 0 です。')]);
      } },
    { id: 'quad-factor', title: '因数分解で解く', example: 'x^2-5x+6=0', letters: KEYS, weight: 1.9,
      make(rng) {
        const p = some(rng, 1, 9), q = rng() < 0.12 ? p : some(rng, 1, 9), b = -(p + q), c = p * q;
        if (!b || Math.abs(c) > 48) return null;
        const br = (r) => `(${write([1, 'x'], [-r, ''])})`, SUM = because('pair', `たして ${b}、かけて ${c} になる2つの数を見つけます。`.replace(/-/g, '−'));
        const text = `${quad(1, b, c)}=0`;
        if (p === q) return eq(text, String(p), [[String(-p), BOTH], [`±${Math.abs(p)}`, because('double', '同じ因数の2乗なので、解は1つです。')], [two(p, 2 * p), SUM], [two(-p, -2 * p), SUM]], [work('左辺を因数分解', `${br(p)}^2=0`)]);
        return eq(text, two(p, q), [[two(-p, -q), BOTH], [two(-p, q), sign('解の符号を、1つずつ見直しましょう。')], [two(p, -q), sign('解の符号を、1つずつ見直しましょう。')], ...nears(p, q)], [work('左辺を因数分解', `${br(p)}${br(q)}=0`)]);
      } },
    { id: 'quad-arrange', title: '整理してから解く', example: '(x+1)(x-4)=6', letters: KEYS, weight: 2.8,
      make(rng) {
        const p = some(rng, 1, 7), q = some(rng, 1, 7), b = -(p + q), c = p * q, form = int(rng, 0, 2), ZERO = because('zero', '右辺が 0 でないときは、そのまま因数ごとに分けられません。展開して整理します。');
        if (p === q || !b) return null;
        const lin = (r) => write([1, 'x'], [r, '']), end = [work('整理する', `${quad(1, b, c)}=0`), work('左辺を因数分解', `(${lin(-p)})(${lin(-q)})=0`)], basic = [[two(-p, -q), BOTH], [two(-p, q), sign('符号を見直しましょう。')], [two(p, -q), sign('符号を見直しましょう。')], ...nears(p, q)];
        if (form === 0) return eq(`x^2=${write([-b, 'x'], [-c, ''])}`, two(p, q), basic, end);
        if (form === 1) {   // (x+m)(x+n)=k
          const m = some(rng, 1, 6), n = b - m, k = m * n - c;
          if (!n || !k || m === n || Math.abs(n) > 9 || Math.abs(k) > 30) return null;
          return eq(`(${lin(m)})(${lin(n)})=${k}`, two(p, q), [[two(-m, -n), ZERO], [two(k - m, k - n), ZERO], ...basic], end);
        }
        const m = some(rng, 1, 6), s = 2 * m - b, t = m * m - c;   // (x+m)^2=sx+t
        if (!s || Math.abs(s) > 9 || Math.abs(t) > 30) return null;
        return eq(`(${lin(m)})^2=${write([s, 'x'], [t, ''])}`, two(p, q), basic, end);
      } },
    { id: 'quad-formula', title: '解の公式', example: 'x^2+3x+1=0', letters: KEYS, weight: 2.8,
      make(rng) {
        const a = pick(rng, [1, 1, 1, 2, 3]), b = some(rng, 1, 7), c = some(rng, 1, 5);
        return b % 2 === 0 ? null : formula(a, b, c);
      } },
    { id: 'quad-half', title: '解の公式(約分がある)', example: 'x^2-4x+1=0', letters: KEYS, weight: 3,
      make(rng) { return formula(pick(rng, [1, 1, 1, 2, 3]), 2 * some(rng, 1, 5), some(rng, 1, 7)); } },
    { id: 'quad-rational', title: '解の公式(√ が外れる)', example: '2x^2+5x-3=0', letters: KEYS, weight: 3,
      make(rng) {
        // (mx-n)(kx-l) with at least one fraction
        const m = int(rng, 2, 4), k = pick(rng, [1, 1, 2]), n = some(rng, 1, 5), l = some(rng, 1, 5), a = m * k, b = -(m * l + k * n), c = n * l, D = b * b - 4 * a * c, w = Math.sqrt(D);
        if (gcd(m, n) > 1 || gcd(k, l) > 1 || !w || !b || Math.abs(b) > 13 || Math.abs(c) > 12) return null;
        const at = (p, d) => pairOf(rat(p + w, d), rat(p - w, d));
        return eq(`${quad(a, b, c)}=0`, at(-b, 2 * a), [[at(b, 2 * a), FIRST], [at(-b, 2), UNDER], [at(-b, a), UNDER], [at(b, a), UNDER], [pairOf(rat(-b + D, 2 * a), rat(-b - D, 2 * a)), because('double', '√ を外すときは、平方根を求めます。')]],
          [disc(a, b, c), work('公式にあてはめる', `x=(${-b}±${w})/${2 * a}`)]);
      } },
  ];
  const FIRST = sign('公式の分子は −b から始まります。b の符号を変えます。'), UNDER = because('fraction', '公式の分母は 2a です。');
  const disc = (a, b, c) => say('√ の中', `b²-4ac = ${par(b)}²-4×${a}×${par(c)} = ${b * b - 4 * a * c}`);
  function formula(a, b, c) {
    const D = b * b - 4 * a * c, answer = surd(-b, D, 2 * a);
    if (!answer || D > 120 || gcd(gcd(a, b), c) > 1) return null;
    const r = A.root(D), INSIDE = sign('√ の中は b²−4ac です。符号を見直しましょう。'), RED = because('fraction', '約分するときは、分子のどちらの項も同じ数でわります。');
    const lines = [disc(a, b, c), work('公式にあてはめる', `x=(${-b}±√${D})/${2 * a}`)];
    return eq(`${quad(a, b, c)}=0`, answer, [[surd(b, D, 2 * a), FIRST], [surd(-b, b * b + 4 * a * c, 2 * a), INSIDE], [surd(b, b * b + 4 * a * c, 2 * a), INSIDE], [surd(-b, D, a), UNDER], ...(b % 2 === 0 ? [[surd(-b / 2, D, a), RED], [surd(-b, D / 4, a), RED]] : []), [surd(-b, D + 4 * a, 2 * a), CALC]],
      r.out > 1 && b % 2 === 0 ? [...lines, work('√ を簡単にする', `x=(${-b}±${r.out}√${r.in})/${2 * a}`)] : lines);
  }
  return { PHASE: { id: 'quad', title: '2次方程式', steps: STEPS } };
});
