/* Second year: expressions with two letters, simultaneous equations, linear functions. Same contract as steps.js, and
 *   note: a line of words above the problem, with maths in braces: '点 {(3,-1)} を通る'
 *   judge 'pair': the text is two equations with ; between, the answer '2,-3' (x, then y)
 *   judge 'line': the answer is an expression that `unknown` equals: 2x-3 for y=2x-3 */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./algebra.js') : root.Algebra, node ? require('./steps.js') : root.Steps);
  if (node) module.exports = ns;
  else root.StepsJ2 = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S) {
  'use strict';
  const { rat, gcd } = A;
  const { int, pick, some, par, plus, write, over, pair, work, sign, partial, CALC } = S;
  const lcm = (a, b) => a * b / gcd(a, b);
  const because = (kind, m) => ({ kind, m }), say = (name, text) => ({ name, say: text });
  const xy = (a, b) => write([a, 'x'], [b, 'y']);
  const SIGNS = sign('符号を見直しましょう。');
  const XY = ['x', 'y'], TWO = { keys: XY, text: xy };

  // ---- expressions ----
  const MONO = ['x', 'y', 'xy', 'x^2', 'y^2'];
  const times = (...ks) => [...ks.map((k) => A.parse(k || '1')).reduce((p, q) => A.mul(p, q)).keys()][0];
  const mono = (c, k) => (c < 0 ? `(${write([c, k])})` : write([c, k]));
  const nearMono = (c, k) => [1, -1, 2, -2].map((d) => ({ t: write([c + d, k]), ...CALC }));
  const LETTERS = because('power', '文字の部分も、わって約分します。');
  const EXPR = [
    { id: 'two-paren', title: 'かっこの式の加法・減法', example: '2(3x-2y)-3(x+4y)', letters: XY, weight: 2,
      make(rng) {
        const m = int(rng, 1, 5), s = some(rng, 1, 5, 0.65), a = some(rng, 1, 6, 0.25), b = some(rng, 1, 6), c = some(rng, 1, 6, 0.25), d = some(rng, 1, 6);
        if (m === 1 && s === 1) return null;
        const EACH = partial('かっこの中の、どちらの項にもかけます。'), MINUS = sign('後ろのかっこの前が − のときは、どの項も符号が変わります。');
        const bs = s < 0 ? [{ c: m * b - s * d, ...MINUS }] : [];
        if (Math.abs(s) > 1) bs.push({ c: m * b + Math.sign(s) * d, ...EACH });
        if (m > 1) bs.push({ c: b + s * d, ...EACH });
        return { text: `${m === 1 ? '' : m}(${xy(a, b)})${s < 0 ? '-' : '+'}${Math.abs(s) === 1 ? '' : Math.abs(s)}(${xy(c, d)})`,
          ...pair('x', m * a + s * c, m * b + s * d, [{ c: m * a - s * c, ...SIGNS }], bs, TWO),
          work: [work('かっこを外す', write([m * a, 'x'], [m * b, 'y'], [s * c, 'x'], [s * d, 'y']))] };
      } },
    { id: 'two-frac', title: '分数の形の式', example: '(x+2y)/3-(x-y)/2', letters: XY, weight: 2.6,
      make(rng) {
        const [p, q] = pick(rng, [[2, 3], [3, 2], [2, 4], [4, 2], [3, 4], [4, 3], [3, 6], [6, 2], [2, 5]]), L = lcm(p, q), u = L / p, v = L / q, s = rng() < 0.7 ? -1 : 1;
        const a = some(rng, 1, 4, 0.1), b = some(rng, 1, 5), c = some(rng, 1, 4, 0.1), d = some(rng, 1, 5), N = u * a + s * v * c, M = u * b + s * v * d;
        if (!N || !M || gcd(gcd(N, M), L) > 1 || gcd(gcd(a, b), p) > 1 || gcd(gcd(c, d), q) > 1) return null;
        const text = (n, m) => { const g = gcd(gcd(n, m), L); return L === g ? xy(n / g, m / g) : `(${xy(n / g, m / g)})/${L / g}`; };
        const TOP = because('fraction', '通分するときは、分子の全体に同じ数をかけます。'), k = (n, t) => (n === 1 ? t : `${n}(${t})`);
        const q2 = pair('x', N, M, [{ c: a + s * c, ...TOP }], [{ c: b + s * d, ...TOP }, ...(s < 0 ? [{ c: u * b + v * d, ...sign('前が − の分数は、分子にかっこをつけて考えます。どの項も符号が変わります。') }] : [])], { keys: XY, text });
        q2.grid.over = L;
        return { text: `(${xy(a, b)})/${p}${s < 0 ? '-' : '+'}(${xy(c, d)})/${q}`, ...q2,
          work: [say('通分', `分母を ${L} にそろえます。`), work('分子', `${k(u, xy(a, b))}${s < 0 ? '-' : '+'}${v === 1 ? `(${xy(c, d)})` : k(v, xy(c, d))}`, xy(N, M))] };
      } },
    { id: 'mono-mul', title: '単項式の乗法', example: '3x×(-2y)', letters: XY, weight: 1.2,
      make(rng) {
        const form = int(rng, 0, 2), v = pick(rng, XY), w = v === 'x' ? 'y' : 'x', a = some(rng, 2, 7, 0.4), b = some(rng, 2, 7), n = Math.abs(b);
        if (form === 0) {
          const k2 = pick(rng, [w, w, v, 'xy', v + '^2']), k = times(v, k2);
          return { text: `${mono(a, v)}×${mono(b, k2)}`, answer: write([a * b, k]), work: [work('数と文字に分ける', `${par(a)}×${par(b)}×${v}×${k2}`)],
            slips: [{ t: write([-a * b, k]), ...SIGNS }, { t: write([a + b, k]), ...because('mixed', '係数は、たすのではなく、かけます。') }, ...(k2 !== w ? [{ t: write([a * b, k2]), ...because('power', '同じ文字の積は、かけた回数だけ右上の数がふえます。') }] : []), ...nearMono(a * b, k)] };
        }
        if (form === 1) return { text: `(-${n}${v})^2`, answer: write([n * n, v + '^2']), work: [work('かけ算にもどす', `(-${n}${v})×(-${n}${v})`)],
          slips: [{ t: write([-n * n, v + '^2']), ...sign('負の数の2乗は、正の数になります。') }, { t: write([2 * n, v + '^2']), ...because('double', '2乗は、2倍ではありません。') }, { t: write([-2 * n, v]), ...because('double', '2乗は、2倍ではありません。') }, { t: write([n * n, v]), ...because('power', '文字も2乗します。') }] };
        const c = a * n * n, k = times(w, v + '^2');
        if (Math.abs(c) > 200) return null;
        return { text: `${mono(a, w)}×(${b}${v})^2`, answer: write([c, k]), work: [work('累乗が先', `${mono(a, w)}×${write([n * n, v + '^2'])}`)],
          slips: [{ t: write([-c, k]), ...sign('負の数の2乗は、正の数になります。') }, { t: write([a * n, k]), ...because('double', '2乗は、かっこの中の数にもかかります。') }, { t: write([c, 'xy']), ...because('power', '文字も2乗します。') }, { t: write([a * 2 * b, k]), ...because('double', '2乗は、2倍ではありません。') }] };
      } },
    { id: 'mono-div', title: '単項式の除法', example: '12x^2y÷(-4x)', letters: XY, weight: 1.3,
      make(rng) {
        const q = some(rng, 1, 9), d = some(rng, 2, 9), k = pick(rng, ['x', 'y', 'xy', 'x^2']), kd = pick(rng, MONO), kn = times(k, kd);
        if (/\^[4-9]/.test(kn)) return null;
        return { text: `${write([q * d, kn])}÷(${write([d, kd])})`, answer: write([q, k]),
          slips: [{ t: write([-q, k]), ...SIGNS }, { t: write([q, kn]), ...LETTERS }, { t: write([-q, kn]), ...LETTERS }, { t: write([q * d - d, k]), ...because('mixed', '係数は、ひくのではなく、わります。') }, ...nearMono(q, k)],
          work: [say('数の部分', `${q * d}÷${par(d)} で ${q} です。`.replace(/-/g, '−')), say('文字の部分', '分子と分母に分けて書き、同じ文字を約分します。')] };
      } },
    { id: 'mono-mix', title: '乗除の混じった計算', example: '6x^2×(-2y)÷(3x)', letters: XY, weight: 1.9,
      make(rng) {
        const [a, b, d] = [some(rng, 2, 9, 0.3), some(rng, 2, 9), some(rng, 2, 9)], [ka, kb, kd] = [pick(rng, MONO), pick(rng, MONO), pick(rng, MONO)], first = rng() < 0.4;
        const text = first ? `${write([a, ka])}÷(${write([d, kd])})×${mono(b, kb)}` : `${write([a, ka])}×${mono(b, kb)}÷(${write([d, kd])})`;
        if ((first ? a : a * b) % d) return null;
        let ans; try { ans = A.parse(text); } catch (e) { return null; }   // the letters do not divide
        const [k, c] = [...ans][0], all = times(ka, kb, first ? kd : 'x');
        if (!k || c.d > 1 || Math.abs(c.n) > 60 || /\^[4-9]/.test(k)) return null;
        const n = c.n, kab = times(ka, kb);
        return { text, answer: write([n, k]),
          slips: [{ t: write([-n, k]), ...sign('負の数が偶数個なら +、奇数個なら − です。') }, { t: write([n, kab]), ...LETTERS }, { t: write([-n, kab]), ...LETTERS },
            ...(first && a % (d * b) === 0 ? [{ t: write([a / d / b, k]), ...because('order', 'わるのは、÷ のすぐ後ろの式だけです。') }] : []), ...nearMono(n, k)],
          work: [first ? work('左から計算する', `${mono(a / d, times(ka) === kd ? '' : [...A.parse(`${ka}/(${kd})`).keys()][0])}×${mono(b, kb)}`) : work('左から計算する', `${write([a * b, kab])}÷(${write([d, kd])})`)] };
      } },
    { id: 'two-sub', title: '簡単にしてから代入', given: 'x=2,y=-3', example: '3(x-2y)-(x-5y)', letters: ['', ''], weight: 2.2,
      make(rng) {
        const x = some(rng, 1, 5), y = some(rng, 1, 5, 0.6), given = `x=${x},y=${y}`, SUB = sign('代入するときの符号を見直しましょう。負の数は、かっこをつけて代入します。');
        const nears = (v) => [1, -1, 2, -2].map((d) => ({ t: String(v + d), ...CALC }));
        if (rng() < 0.5) {
          const m = int(rng, 2, 4), s = some(rng, 1, 4, 0.7), a = int(rng, 1, 4), b = some(rng, 1, 5), c = int(rng, 1, 5), d = some(rng, 1, 5), P = m * a + s * c, Q = m * b + s * d, val = P * x + Q * y;
          if (!P || !Q || Math.abs(val) > 60) return null;
          return { given, text: `${m}(${xy(a, b)})${s < 0 ? '-' : '+'}${Math.abs(s) === 1 ? '' : Math.abs(s)}(${xy(c, d)})`, answer: String(val),
            slips: [{ t: String(P * x - Q * y), ...SUB }, { t: String(P * x + (m * b - s * d) * y), ...sign('かっこを外すときの符号を見直しましょう。') }, { t: String(P * y + Q * x), ...because('subst', 'x と y の値が逆になっています。') }, { t: String(-P * x + Q * y), ...SUB }, ...nears(val)],
            work: [work('式を簡単にする', xy(P, Q)), work('代入する', `${P === 1 ? '' : P === -1 ? '-' : P + '×'}${P === -1 || Math.abs(P) > 1 ? par(x) : x}${Q < 0 ? '-' : '+'}${Math.abs(Q) === 1 ? '' : Math.abs(Q) + '×'}${par(y)}`)] };
        }
        const q = some(rng, 1, 5), d = some(rng, 2, 6), k = pick(rng, ['xy', 'x^2', 'y^2', 'x^2y']), kd = pick(rng, XY), V = { xy: x * y, 'x^2': x * x, 'y^2': y * y, 'x^2y': x * x * y }[k], val = q * V;
        if (Math.abs(val) > 80) return null;
        const put = { xy: `${par(x)}×${par(y)}`, 'x^2': `${par(x)}^2`, 'y^2': `${par(y)}^2`, 'x^2y': `${par(x)}^2×${par(y)}` }[k];
        return { given, text: `${write([q * d, times(k, kd)])}÷(${write([d, kd])})`, answer: String(val),
          slips: [{ t: String(-val), ...SUB }, { t: String(val * (kd === 'x' ? x : y)), ...LETTERS }, { t: String(-val * (kd === 'x' ? x : y)), ...LETTERS }, ...nears(val)],
          work: [work('式を簡単にする', write([q, k])), work('代入する', `${q === 1 ? '' : par(q) + '×'}${put}`)] };
      } },
    { id: 'solve-for', title: '等式の変形', note: '{b} について解く', example: 'a+3b=c', letters: ['a', 'c'], weight: 1.8,
      make(rng) {
        const m = int(rng, 2, 9), n = int(rng, 2, 9), form = int(rng, 0, 3), MOVE = sign('移項すると、符号が変わります。');
        const q = (text, answer, list, from) => ({ judge: 'line', unknown: 'b', ask: '次の等式を、b について解きなさい。', note: '{b} について解く', text, answer, slips: list.map(([t, why]) => ({ t, ...why })), work: from });
        const ALL = partial('両辺の全体に、同じ計算をします。');
        if (form === 0) return q(`${m}a+b=${n}c`, `${n}c-${m}a`, [[`${n}c+${m}a`, MOVE], [`${m}a-${n}c`, MOVE], [`-${m}a-${n}c`, MOVE]], [say('移項する', `${m}a を右辺へ移します。`)]);
        if (form === 1) {
          const s = rng() < 0.6 ? 1 : -1, t = s > 0 ? '-' : '+', o = s > 0 ? '+' : '-';
          return q(s > 0 ? `a+${m}b=c` : `${m}b-a=c`, `(c${t}a)/${m}`, [[`(c${o}a)/${m}`, MOVE], [`c${t}a/${m}`, ALL], [`c${o}a/${m}`, MOVE], [`${m}c${t}${m}a`, because('divide', `最後に、両辺を ${m} でわります。`)]], [work('移項する', `${m}b=c${t}a`)]);
        }
        if (form === 2) return q(`c=(a+b)/${m}`, `${m}c-a`, [[`${m}c+a`, MOVE], [`${m}c-${m}a`, ALL], [`c/${m}-a`, because('divide', `わらずに、両辺に ${m} をかけます。`)], [`c-${m}a`, ALL]], [work(`両辺に ${m} をかける`, `${m}c=a+b`)]);
        return q(`c=${m}(a+b)`, `c/${m}-a`, [[`c/${m}+a`, MOVE], [`(c-a)/${m}`, because('order', `先に両辺を ${m} でわり、そのあと a を移項します。`)], [`${m}c-a`, because('divide', `両辺を ${m} でわります。`)], [`(c+a)/${m}`, MOVE]], [work(`両辺を ${m} でわる`, `c/${m}=a+b`)]);
      } },
  ];

  // ---- simultaneous equations ----
  const eqOf = ([a, b, c]) => `${xy(a, b)}=${c}`;
  const COMMA = [',', ''];
  /* The lines of the worked answer, from two equations with whole coefficients [a, b, c] */
  function eliminate(p, q) {
    const cost = (i) => lcm(Math.abs(p[i]), Math.abs(q[i])), gone = !p[1] || !q[1] ? 1 : !p[0] || !q[0] ? 0 : cost(1) <= cost(0) ? 1 : 0, L = cost(gone), kp = L / Math.abs(p[gone]), kq = L / Math.abs(q[gone]), stay = 1 - gone;
    const P = p.map((n) => n * kp), Q = q.map((n) => n * kq), s = P[gone] === -Q[gone] ? 1 : -1, out = [];
    if (kp > 1) out.push(work(`上の式を${kp}倍`, eqOf(P)));
    if (kq > 1) out.push(work(`下の式を${kq}倍`, eqOf(Q)));
    const c = P[stay] + s * Q[stay];
    out.push(work(`${s > 0 ? 'たして' : 'ひいて'} ${XY[gone]} を消す`, `${write([c, XY[stay]])}=${P[2] + s * Q[2]}`));
    return out;
  }
  function system(x, y, text, lines, extra = {}) {
    const CHECK = sign('符号を見直しましょう。答えを両方の式に代入すると確かめられます。');
    const q = pair('x', x, y, [{ c: -x, ...CHECK }], [{ c: -y, ...CHECK }], { keys: XY, text: (a, b) => `${a},${b}` });
    if (Math.abs(x) !== Math.abs(y)) q.slips.unshift({ t: `${y},${x}`, ...because('swap', 'x と y の値が逆になっています。') });
    return { judge: 'pair', unknown: 'x,y', ask: '次の連立方程式を解きなさい。', text, ...q, work: lines, ...extra };
  }
  // In lowest terms, and small enough to work with in the head
  const tidy = ([a, b, c]) => gcd(gcd(a, b), c) === 1 && Math.abs(c) <= 40;
  const answer2 = (rng) => [some(rng, 1, 7, 0.35), some(rng, 1, 7, 0.45)];
  const tenth = (n) => String(Math.abs(n) / 10).replace(/^1$/, ''), SYS = [
    { id: 'sys-add', title: 'たすか、ひいて消す', example: '3x+2y=16;x-2y=0', letters: COMMA, weight: 2.2,
      make(rng) {
        const [x, y] = answer2(rng), k = int(rng, 1, 5), a = some(rng, 1, 5, 0.2), c = some(rng, 1, 5, 0.2), s = rng() < 0.5 ? 1 : -1, side = rng() < 0.6;
        const p = side ? [a, k] : [k, a], q = side ? [c, s * k] : [k, c];
        if (p[0] * q[1] === p[1] * q[0] || p[0] < 0 || q[0] < 0) return null;
        for (const e of [p, q]) e.push(e[0] * x + e[1] * y);
        if (!tidy(p) || !tidy(q)) return null;
        return system(x, y, `${eqOf(p)};${eqOf(q)}`, eliminate(p, q));
      } },
    { id: 'sys-times', title: '何倍かして消す', example: '2x+3y=8;3x-y=1', letters: COMMA, weight: 3,
      make(rng) {
        const [x, y] = answer2(rng), p = [int(rng, 1, 5), some(rng, 1, 5)], q = [int(rng, 1, 5), some(rng, 1, 5)];
        if (p[0] * q[1] === p[1] * q[0] || p[0] === q[0] || Math.abs(p[1]) === Math.abs(q[1])) return null;
        for (const e of [p, q]) e.push(e[0] * x + e[1] * y);
        if (!tidy(p) || !tidy(q)) return null;
        return Math.min(lcm(p[0], q[0]), lcm(Math.abs(p[1]), Math.abs(q[1]))) > 12 ? null : system(x, y, `${eqOf(p)};${eqOf(q)}`, eliminate(p, q));
      } },
    { id: 'sys-put', title: '代入して消す', example: 'y=2x-1;3x+2y=12', letters: COMMA, weight: 2.6,
      make(rng) {
        const [x, y] = answer2(rng), m = some(rng, 1, 4), n = y - m * x, a = int(rng, 1, 5), b = some(rng, 1, 4), c = a * x + b * y, k = a + b * m;
        if (!n || !k || Math.abs(n) > 15 || !tidy([a, b, c])) return null;
        const line = `y=${write([m, 'x'], [n, ''])}`, other = eqOf([a, b, c]), into = `${write([a, 'x'])}${b < 0 ? '-' : '+'}${Math.abs(b) === 1 ? '' : Math.abs(b)}(${write([m, 'x'], [n, ''])})=${c}`;
        return system(x, y, rng() < 0.7 ? `${line};${other}` : `${other};${line}`, [work('y に代入する', into), work('まとめる', `${write([k, 'x'])}=${c - b * n}`)]);
      } },
    { id: 'sys-paren', title: 'かっこのある連立方程式', example: '2(x+y)-y=7;x-2y=-4', letters: COMMA, weight: 3,
      make(rng) {
        const [x, y] = answer2(rng), m = int(rng, 2, 5), s = some(rng, 1, 3), t = some(rng, 1, 4), onX = rng() < 0.4, p = [m + (onX ? t : 0), m * s + (onX ? 0 : t)], q = [int(rng, 1, 4), some(rng, 1, 4)];
        if (!p[0] || !p[1] || p[0] * q[1] === p[1] * q[0]) return null;
        for (const e of [p, q]) e.push(e[0] * x + e[1] * y);
        if (!tidy(p) || !tidy(q)) return null;
        if (Math.min(lcm(Math.abs(p[0]), q[0]), lcm(Math.abs(p[1]), Math.abs(q[1]))) > 12) return null;
        const tail = write([t, onX ? 'x' : 'y']);
        return system(x, y, `${m}(${xy(1, s)})${t < 0 ? '' : '+'}${tail}=${p[2]};${eqOf(q)}`, [work('かっこを外す', eqOf(p)), ...eliminate(p, q)]);
      } },
    { id: 'sys-frac', title: '小数・分数のある連立方程式', example: 'x/2+y/3=4;x-y=3', letters: COMMA, weight: 3.2,
      make(rng) {
        const [x, y] = answer2(rng).map((n) => n * pick(rng, [1, 1, 2])), q = [int(rng, 1, 3), some(rng, 1, 3)];
        let p, first, name;
        if (rng() < 0.5) {
          const [d, e] = pick(rng, [[2, 3], [3, 2], [2, 4], [4, 2], [3, 6], [4, 3], [3, 4], [2, 5]]), s = rng() < 0.5 ? 1 : -1, L = lcm(d, e), c = x / d + s * y / e;
          if (Math.abs(c - Math.round(c)) > 1e-9) return null;
          p = [L / d, s * L / e, Math.round(c) * L]; first = `x/${d}${s < 0 ? '-' : '+'}y/${e}=${Math.round(c)}`; name = `上の式を${L}倍`;
        } else {
          const a = int(rng, 1, 9), b = some(rng, 1, 9), c = a * x + b * y;
          if (gcd(gcd(a, b), c) > 1) return null;
          p = [a, b, c]; first = `${tenth(a)}x${b < 0 ? '-' : '+'}${tenth(b)}y=${c < 0 ? '-' : ''}${Math.abs(c) / 10}`; name = '上の式を10倍';
        }
        if (p[0] * q[1] === p[1] * q[0]) return null;
        q.push(q[0] * x + q[1] * y);
        if (!tidy(q) || Math.abs(p[2]) > 60) return null;
        if (Math.min(lcm(p[0], q[0]), lcm(Math.abs(p[1]), Math.abs(q[1]))) > 12) return null;
        // "3 times the upper equation" would be unclear once that has been multiplied already
        return system(x, y, `${first};${eqOf(q)}`, [work(name, eqOf(p)), ...eliminate(p, q).map((w) => ({ ...w, name: w.name.replace('上の式を', 'さらに') }))]);
      } },
  ];

  // ---- linear functions ----
  const line = (a, b) => write([a, 'x'], [b, '']);
  const at = (p, q) => `{(${p},${q})}`;
  const LINE = { judge: 'line', unknown: 'y', text: 'y=ax+b' };
  const FN = [
    { id: 'fn-rate', title: 'y の増加量', note: '{x} が {2} から {6} まで増えるときの {y} の増加量', example: 'y=3x-5', letters: ['', ''], weight: 1.7,
      make(rng) {
        const a = some(rng, 2, 6), b = some(rng, 1, 9), from = some(rng, 1, 5), d = int(rng, 2, 6), to = from + d;
        return { ask: 'y の増加量を求めなさい。', note: `{x} が {${from}} から {${to}} まで増えるときの {y} の増加量`, text: `y=${line(a, b)}`, answer: String(a * d),
          slips: [{ t: String(-a * d), ...SIGNS }, { t: String(a * to + b), ...because('subst', 'それは y の値です。増加量は、変化の割合×x の増加量です。') }, { t: String(a * d + b), ...because('subst', '切片は、増加量には関係しません。') }, { t: String(d), ...because('subst', 'それは x の増加量です。') }, { t: String(a * to), ...because('subst', 'x の増加量をかけます。x の値ではありません。') }],
          work: [say('決まり', 'y の増加量は、変化の割合 a × x の増加量です。'), work('計算する', `${par(a)}×(${to}${from < 0 ? `-(${from})` : `-${from}`})`)] };
      } },
    { id: 'fn-point', title: '傾きと1点から式を求める', note: '傾きが {2} で、点 {(3,-1)} を通る', example: 'y=ax+b', letters: ['x', ''], weight: 2,
      make(rng) {
        const a = rng() < 0.25 ? rat(some(rng, 1, 3), int(rng, 2, 4)) : rat(some(rng, 1, 5)), p = some(rng, 1, 6), ap = a.n * p / a.d, q = some(rng, 1, 9), b = q - ap, aq = a.n * q / a.d;
        if (!Number.isInteger(ap) || !b || Math.abs(b) > 20) return null;
        const B = (n) => line(a, n);
        return { ...LINE, ask: '次の直線の式を求めなさい。', note: `傾きが {${write([a, ''])}} で、点 ${at(p, q)} を通る`, answer: B(b),
          slips: [{ t: B(q + ap), ...sign('移項すると、符号が変わります。') }, { t: B(-b), ...SIGNS }, { t: B(q), ...because('subst', `${q} は、x が ${p} のときの y の値です。切片ではありません。`.replace(/-/g, '−')) },
            ...(Number.isInteger(aq) ? [{ t: B(p - aq), ...because('swap', '点の x と y が逆になっています。') }] : []), { t: B(b + 1), ...CALC }, { t: B(b - 1), ...CALC }],
          work: [work('代入する', `${q}=${a.d === 1 && a.n === 1 ? '' : a.d === 1 && a.n === -1 ? '-' : write([a, '']) + '×'}${a.d === 1 && Math.abs(a.n) === 1 && a.n > 0 ? p : par(p)}+b`), say('b を求める', `b は ${b} です。`.replace(/-/g, '−'))] };
      } },
    { id: 'fn-two', title: '2点から式を求める', note: '2点 {(1,3)}、{(4,-3)} を通る', example: 'y=ax+b', letters: ['x', ''], weight: 2.8,
      make(rng) {
        const a = some(rng, 1, 4), b = some(rng, 1, 9), p = some(rng, 1, 5), r = p + int(rng, 2, 6), q = a * p + b, s = a * r + b;
        if (!r || Math.abs(q) > 20 || Math.abs(s) > 20) return null;
        const as = [{ c: -a, ...sign('傾きは、y の増加量÷x の増加量です。ひく順番をそろえます。') }];
        if (Math.abs(a) > 1) as.push({ c: rat(1, a), ...because('fraction', '傾きは、x ではなく y の増加量を上にした分数です。') });
        return { ...LINE, ask: '次の直線の式を求めなさい。', note: `2点 ${at(p, q)}、${at(r, s)} を通る`, ...pair('x', a, b, as, [{ c: q + a * p, ...sign('移項すると、符号が変わります。') }, { c: -b, ...SIGNS }]),
          work: [work('傾き', `a=(${s}${q < 0 ? '+' : '-'}${Math.abs(q)})/${r - p}`), work('代入する', `${q}=${par(a)}×${par(p)}+b`)] };
      } },
    { id: 'fn-form', title: '方程式を y=ax+b の形に', note: '{y} について解く', example: '2x+3y=6', letters: ['x', ''], weight: 1.9,
      make(rng) {
        const a = some(rng, 1, 6, 0.3), b = some(rng, 1, 5), k = some(rng, 1, 6), c = b * k, m = rat(-a, b);
        if (Math.abs(b) === 1 && rng() < 0.6) return null;
        const MOVE = sign('移項や、負の数でわるときの符号を見直しましょう。'), neg = rat(a, b);
        return { ...LINE, ask: '次の方程式を、y について解きなさい。', note: '{y} について解く', text: `${xy(a, b)}=${c}`, answer: line(m, k),
          slips: [{ t: line(neg, k), ...MOVE }, { t: line(m, -k), ...MOVE }, { t: line(neg, -k), ...MOVE }, ...(Math.abs(b) > 1 ? [{ t: line(m, c), ...partial(`右辺の、どちらの項も ${b} でわります。`.replace(/-/g, '−')) }, { t: line(neg, c), ...MOVE }] : [{ t: line(m, k + 1), ...CALC }])],
          work: [work('移項する', `${write([b, 'y'])}=${line(-a, c)}`)] };
      } },
    { id: 'fn-cross', title: '2直線の交点', note: '2直線の交点', example: 'y=x+1;y=-2x+7', letters: COMMA, weight: 2.8,
      make(rng) {
        const [x, y] = answer2(rng), a = some(rng, 1, 4, 0.3), c = some(rng, 1, 4, 0.7), b = y - a * x, d = y - c * x;
        if (a === c || !b || !d || Math.abs(b) > 20 || Math.abs(d) > 20) return null;
        return system(x, y, `y=${line(a, b)};y=${line(c, d)}`, [work('右辺どうしを等しくする', `${line(a, b)}=${line(c, d)}`), work('まとめる', `${write([a - c, 'x'])}=${d - b}`)], { ask: '次の2直線の交点の座標を求めなさい。', note: '2直線の交点' });
      } },
  ];
  return { EXPR: { id: 'expr2', title: '式の計算', steps: EXPR }, SYS: { id: 'sys', title: '連立方程式', steps: SYS }, FN: { id: 'fn', title: '1次関数', steps: FN } };
});
