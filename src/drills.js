/* Problems and marking for each step. No DOM, no Math.random: the caller passes the random function,
 * so a test (or a daily drill later) can repeat the same problems from a seed. */
(function (root, factory) {
  const ns = factory(typeof module === 'object' && module.exports ? require('./algebra.js') : root.Algebra, typeof module === 'object' && module.exports ? require('./steps.js') : root.Steps, typeof module === 'object' && module.exports ? require('./steps-h1.js') : root.StepsH1, typeof module === 'object' && module.exports ? require('./steps-factor.js') : root.StepsFactor, typeof module === 'object' && module.exports ? require('./steps-num.js') : root.StepsNum, typeof module === 'object' && module.exports ? require('./steps-j2.js') : root.StepsJ2, typeof module === 'object' && module.exports ? require('./steps-quad.js') : root.StepsQuad);
  if (typeof module === 'object' && module.exports) module.exports = ns;
  else root.Drills = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (A, S, H, F, N, J, Q) {
  'use strict';

  function seeded(seed) {   // mulberry32
    let a = seed >>> 0;
    return () => {
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  const int = (rng, lo, hi) => lo + Math.floor(rng() * (hi - lo + 1));
  const pick = (rng, list) => list[int(rng, 0, list.length - 1)];
  const nonzero = (rng, m) => int(rng, 1, m) * (rng() < 0.5 ? -1 : 1);
  function shuffle(rng, list) {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = int(rng, 0, i); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  const textOf = (terms) => terms.map(({ c, v }, i) =>
    (c < 0 ? '-' : i ? '+' : '') + (Math.abs(c) === 1 && v ? '' : Math.abs(c)) + v).join('');
  const sum = (terms, v) => terms.filter((t) => t.v === v).reduce((s, t) => s + t.c, 0);
  const kinds = (terms) => [...new Set(terms.map((t) => t.v))].sort((a, b) => (a === '') - (b === '') || (a < b ? -1 : 1));

  /* weight: how much longer a problem takes to read and work out (it stretches the fall time).
   * The ids are storage keys for the records: never rename one. */
  const LIKE = [
    { id: 'like-plus', title: '同じ文字をまとめる', example: '3x+5x', letters: ['x', 'a'], weight: 1,
      make(rng) { const v = pick(rng, this.letters); return [{ c: int(rng, 1, 9), v }, { c: int(rng, 1, 9), v }]; } },
    { id: 'like-minus', title: '負の係数が入る', example: '2x-7x+x', letters: ['x', 'a'], weight: 1.2,
      make(rng) {
        const v = pick(rng, this.letters), n = int(rng, 2, 3);
        return Array.from({ length: n }, () => ({ c: nonzero(rng, 9), v }));
      },
      ok: (terms) => terms.some((t) => t.c < 0) },
    { id: 'like-const', title: '文字の項と数の項', example: '4x-3-6x+8', letters: ['x', 'a'], weight: 1.6,
      make(rng) {
        const v = pick(rng, this.letters);
        return shuffle(rng, [v, v, '', '']).map((k) => ({ c: nonzero(rng, 9), v: k }));
      } },
    { id: 'like-two', title: '2種類の文字', example: '5x+2y-3x-6y', letters: ['x', 'y'], weight: 1.6,
      make(rng) { return shuffle(rng, ['x', 'x', 'y', 'y']).map((k) => ({ c: nonzero(rng, 9), v: k })); } },
  ];

  // like-two is second-year work; it keeps its old id, and so its records
  const later = LIKE.find((s) => s.id === 'like-two'), inCourse = (course, ...phases) => phases.map((ph) => ({ ...ph, course }));
  const PHASES = [
    ...inCourse('j1', N.NUM, ...S.PHASES.map((ph) => (ph.id === 'like' ? { ...ph, steps: LIKE.filter((s) => s !== later) } : ph)), N.EQ),
    ...inCourse('j2', { ...J.EXPR, steps: [later, ...J.EXPR.steps] }, J.SYS, J.FN),
    H.PHASES[0], F.PHASE, ...H.PHASES.slice(1), ...inCourse('h1', Q.PHASE),
  ];
  const COURSES = [{ id: 'j1', title: '中1' }, { id: 'j2', title: '中2' }, { id: 'h1', title: '中3・高1' }];
  const STEPS = PHASES.flatMap((ph) => ph.steps);

  // An answer to p as something that A.equal() can compare
  const read = (p, text) => (p.judge === 'pair' ? A.parsePair(text) : p.judge === 'roots' ? A.parseRoots(text) : A.parse(text));

  // A problem from steps.js is usable when nothing vanished, its fractions are in lowest terms and three
  // different wrong answers are left. Slips that happen to equal the answer, or an earlier slip, are dropped.
  function usable(q) {
    if (!q) return null;
    if (q.sets) return usableSets(q);
    for (const f of [q.coprime, q.coprime2]) if (f && A.gcd(f[0], f[1]) !== 1) return null;
    const right = read(q, q.answer), kept = [], polys = [];
    if (!right.size || (q.grid && (!q.grid.a || !q.grid.b))) return null;
    for (const s of q.slips) {
      const p = read(q, s.t);
      if (!A.equal(p, right) && !polys.some((k) => A.equal(k, p))) { kept.push(s); polys.push(p); }
    }
    return kept.length < 3 ? null : { judge: q.judge, ask: q.ask, unknown: q.unknown, given: q.given, note: q.note, text: q.text, answer: q.answer, slips: kept, grid: q.grid, work: q.work };
  }

  /* judge: how the form of an answer is judged. 'factor' and 'prime' want a finished product; 'solve' wants the value of the
   * unknown, 'pair' the values of x and y, 'roots' all the solutions, 'line' what the unknown equals; without one, a finished sum. */
  const issueOf = (p, text) => (p.judge === 'factor' ? A.factoredIssue(text) : p.judge === 'prime' ? A.primeIssue(text)
    : p.judge === 'roots' ? A.splitRoots(text).map((t) => A.expandedIssue(t.replace(/^\+/, ''))).find(Boolean) || null
    : p.judge === 'pair' ? A.normalize(text).replace(/^\((.*,.*)\)$/, '$1').split(',').map(A.expandedIssue).find(Boolean) || null : A.expandedIssue(text));

  // Products: keep the sets whose three choices are really wrong and all different. Equal values are allowed only
  // for a choice that is not finished.
  function usableSets(q) {
    const right = A.parse(q.answer);
    const sets = q.sets.filter((set) => {
      const ps = set.map((s) => A.parse(s.t));
      return set.every((s, i) => (!A.equal(ps[i], right) || issueOf(q, s.t)) && set.every((t, j) => i === j || !A.equal(ps[i], ps[j])));
    });
    if (!sets.length) return null;
    return { judge: q.judge, ask: q.ask, text: q.text, answer: q.answer, sets, slips: sets.flat().filter((s) => !A.equal(A.parse(s.t), right)), work: q.work };
  }

  function makeProblem(step, rng) {
    while (!LIKE.includes(step)) {
      const q = usable(step.make(rng));
      if (q) return { step: step.id, ...q };
    }
    for (;;) {
      const terms = step.make(rng);
      // A term that cancels to nothing is a special case that needs its own explanation; keep it out here.
      if (kinds(terms).some((v) => sum(terms, v) === 0) || (step.ok && !step.ok(terms))) continue;
      const text = textOf(terms);
      return { step: step.id, terms, text, answer: A.format(A.parse(text)) };
    }
  }
  function makeSet(step, count, rng) {
    const out = [], seen = new Set();
    while (out.length < count) {
      const p = makeProblem(step, rng);
      const id = `${p.given || ''}:${p.note || ''}:${p.text}`;
      if (seen.has(id)) continue;
      seen.add(id); out.push(p);
    }
    return out;
  }

  /* makeMixed({stepId: weight}, count, rng) → problems of several steps, each with a `label` saying which step it is, since
   * the same expression may be there to expand or to factor. Every step comes at least once if there is room (the heaviest
   * first), the rest of the places are shared out by weight, and the same step does not come twice running if avoidable. */
  function makeMixed(weights, count, rng) {
    const left = shuffle(rng, STEPS.filter((s) => weights[s.id] > 0)).sort((a, b) => weights[b.id] - weights[a.id]).slice(0, count).map((step) => ({ step, n: 1 }));
    if (!left.length) return [];
    for (let k = left.length; k < count; k++) left.reduce((a, b) => (weights[b.step.id] / (b.n + 1) > weights[a.step.id] / (a.n + 1) ? b : a)).n++;
    const queues = left.map(({ step, n }) => {
      const label = `${PHASES.find((ph) => ph.steps.includes(step)).title}: ${step.title}`;
      return makeSet(step, n, rng).map((p) => ({ ...p, label }));
    });
    const out = [];
    let last = null;
    while (out.length < count) {
      const open = queues.filter((q) => q.length), others = open.filter((q) => q !== last), rest = count - out.length;
      const most = others.find((q) => q.length * 2 > rest);   // must start now, or it would be left over at the end
      last = most || pick(rng, others.length ? others : open);
      out.push(last.shift());
    }
    return out;
  }

  // The lines of the worked answer. Like terms: one line per kind of term, how its coefficients combine.
  function explain(p) {
    if (p.work) return p.work;
    return kinds(p.terms).map((v) => {
      const own = p.terms.filter((t) => t.v === v);
      const coef = own.map(({ c }, i) => (c < 0 ? '-' : i ? '+' : '') + Math.abs(c)).join('');
      const one = textOf([{ c: sum(own, v), v }]);
      return { name: v ? `${v} の項` : '数の項', from: v ? `(${coef})${v}` : coef, to: one };
    });
  }

  function knownChoices(p, rng) {
    const g = p.grid;
    if (g) {   // the same 2×2 crossing as below
      const wrong = (list, fill, c) => {
        const ok = (x) => (typeof x.c === 'number' ? x.c !== 0 && x.c !== c : true), real = list.filter(ok);
        return pick(rng, real.length && rng() < 0.75 ? real : fill.filter(ok)).c;
      };
      const a = wrong(g.as, g.near[0], g.a), b = wrong(g.bs, g.near[1], g.b);
      const right = read(p, p.answer), grid = [g.text(a, g.b), g.text(g.a, b), g.text(a, b)];
      // A wrong shape is crossed with the number it still shows, so that both shapes appear twice
      if (g.alts.length && rng() < 0.4) {
        const w = pick(rng, g.alts), [a2, b2] = w.vary === 'a' ? [a, g.b] : [g.a, b], list = [g.text(a2, b2), w.f(g.a, g.b), w.f(a2, b2)], all = [right, ...list.map((t) => read(p, t))];
        if (all.every((x, i) => all.every((y, j) => i === j || !A.equal(x, y)))) return shuffle(rng, [p.answer, ...list]);
      }
      return shuffle(rng, [p.answer, ...grid]);
    }
    // Real slips first; near misses only fill up
    const real = shuffle(rng, p.slips.filter((s) => s.kind !== 'calc')), calc = shuffle(rng, p.slips.filter((s) => s.kind === 'calc'));
    return shuffle(rng, [p.answer, ...real.concat(calc).slice(0, 3).map((s) => s.t)]);
  }

  /* choices(problem, rng) → four different answer texts in random order, exactly one right.
   * The wrong ones come from real slips (a lost sign, unlike terms merged, x+x = x^2, arithmetic).
   * With two kinds of term they form a 2×2 grid (each coefficient appears twice): if every wrong answer were the
   * right one with a single change, the right one could be picked out as "the most alike" without calculating. */
  function choices(p, rng) {
    if (p.sets) return shuffle(rng, [p.answer, ...pick(rng, p.sets).map((s) => s.t)]);
    if (p.slips) return knownChoices(p, rng);
    const ks = kinds(p.terms), c = ks.map((v) => sum(p.terms, v));
    const write = (list) => A.format(A.parse(textOf(list) || '0'));
    const slip = (i) => {   // a wrong, non-zero coefficient for kind i
      const own = p.terms.filter((t, j) => t.v === ks[i] && j > 0);   // the first term's sign is hard to lose
      for (;;) {
        const r = own.length && rng() < 0.65 ? c[i] - 2 * pick(rng, own).c : rng() < 0.3 ? -c[i] : c[i] + pick(rng, [-2, -1, 1, 2]);
        if (r !== c[i] && r !== 0) return r;
      }
    };
    const right = p.answer;
    for (;;) {
      let list;
      if (ks.length === 1) {
        const v = ks[0], bad = slip(0);
        list = rng() < 0.35 ? [write([{ c: bad, v }]), write([{ c: c[0], v: v + '^2' }]), write([{ c: bad, v: v + '^2' }])]
          : [bad, slip(0), slip(0)].map((n) => write([{ c: n, v }]));
      } else {
        const a = slip(0), b = slip(1), two = (m, n) => write([{ c: m, v: ks[0] }, { c: n, v: ks[1] }]);
        const merged = (m, n) => write([{ c: m + n, v: ks.join('') }]);
        list = rng() < 0.35 ? [two(a, c[1]), merged(c[0], c[1]), merged(a, c[1])] : [two(a, c[1]), two(c[0], b), two(a, b)];
      }
      if (!list.includes('0') && new Set([right, ...list]).size === 4) return shuffle(rng, [right, ...list]);
    }
  }

  const ISSUE = {
    root: '値は合っています。√ の中を、できるだけ小さい数にしましょう。',
    like: '値は合っています。まだまとめられる項があります。',
    one: '値は合っています。文字の前の 1 は書きません。',
    zero: '値は合っています。0 の項は書きません。',
    fraction: '値は合っています。分数を約分しましょう。',
    form: '値は合っています。数を文字の前に書き、かっこや余分な記号のない形にしましょう。',
  };

  const FACTOR_ISSUE = {
    sum: '値は合っています。式全体を、積の形にしましょう。',
    more: '値は合っています。かっこの中を、さらに因数分解できます。',
    common: '値は合っています。かっこの中に、まだくくり出せる共通因数があります。',
    square: '値は合っています。同じかっこの積は、2乗の形で書きます。',
    like: '値は合っています。かっこの中を整理しましょう。',
    form: '値は合っています。数や文字を前に出し、余分な記号のない積の形にしましょう。',
  };

  const PRIME_ISSUE = {
    composite: '値は合っています。まだ素数の積になっていません。',
    repeat: '値は合っています。同じ素数の積は、累乗の形で書きます。',
    form: '値は合っています。素数だけの積の形にしましょう。',
  };

  // Guess the slip, most specific first. `kind` is saved with the record, so never rename one.
  function diagnose(p, got) {
    if (p.slips) {
      let s = p.slips.find((k) => A.equal(read(p, k.t), got));
      if (p.grid && (!s || s.kind === 'calc')) {   // one coefficient may be a known slip while the other is off as well
        const at = (list, key) => { const have = got.get(key), c = have && A.rat(have.n * (p.grid.over || 1), have.d); return c && list.find((k) => { const r = typeof k.c === 'number' ? A.rat(k.c) : k.c; return r.n === c.n && r.d === c.d; }); };
        const { keys, a, b, as, bs } = p.grid;
        s = at(as.filter((k) => k.c !== a), keys[0]) || at(bs.filter((k) => k.c !== b), keys[1]) || s;
      }
      if (p.judge === 'roots' && (!s || s.kind === 'calc') && A.degree(got) === 1 && A.splitRoots(p.answer).some((t) => A.equal(A.parseRoots(t), got))) return { kind: 'half', message: 'それも解ですが、解はもう1つあります。' };
      if (!s && ['solve', 'roots'].includes(p.judge)) return { kind: 'calc', message: '答えをもとの式の x に代入して、左右が等しくなるか確かめましょう。' };
      return s ? { kind: s.kind, message: s.m } : { kind: 'calc', message: p.judge === 'factor' ? '展開して、もとの式にもどるか確かめましょう。' : '計算を見直しましょう。符号と係数を、1つずつ確かめます。' };
    }
    const right = A.parse(p.answer);
    const flipped = p.terms.findIndex((t, i) => A.equal(got, A.parse(textOf(p.terms.map((u, j) => (j === i ? { c: -u.c, v: u.v } : u))))));
    if (flipped >= 0) {
      const t = p.terms[flipped];
      return { kind: 'sign', message: '符号を見直しましょう。次の項は、前の符号もいっしょに動かします。', term: (t.c > 0 && flipped ? '+' : '') + textOf([t]) };
    }
    const ks = kinds(p.terms);
    if (ks.length > 1 && got.size === 1 && ![...got.keys()][0].includes('^')) return { kind: 'unlike', message: '種類のちがう項は、1つにまとめられません。' };
    if (A.degree(got) > 1) return { kind: 'power', message: 'たし算・ひき算では、文字の次数は変わりません。係数だけを計算します。' };
    const off = ks.filter((v) => { const a = got.get(v), b = right.get(v); return !a || a.n !== b.n || a.d !== b.d; });
    if (off.length === 1 && ks.length > 1) return { kind: 'calc', message: `${off[0] ? off[0] + ' の項' : '数の項'}の計算を見直しましょう。` };
    return { kind: 'calc', message: '係数の計算を見直しましょう。' };
  }

  /* check(problem, text) → {status, kind?, message?, term?}
   * status: 'correct' | 'wrong' | 'unfinished' (equal but not in final form) | 'unreadable'.
   * Only 'wrong' counts as a miss: the other two are about writing, not about the calculation. */
  function check(p, text) {
    let got;
    try { got = read(p, text); } catch (e) { if (p.judge === 'pair') return { status: 'unreadable', message: 'x の値、y の値の順に、「2,-3」のように , で区切って書きます。' }; if (p.judge === 'roots') return { status: 'unreadable', message: '解を「2,-3」や「2±√3」のように、数だけで書きます。' }; return { status: 'unreadable', message: '式として読めません。記号の続きや、書きかけの所がないか見てください。' }; }
    if (p.judge === 'solve' && A.degree(got) > 0) return { status: 'unreadable', message: `${p.unknown} の値を、数だけで答えます。` };
    if (!A.equal(got, read(p, p.answer))) return Object.assign({ status: 'wrong' }, diagnose(p, got));
    const issue = issueOf(p, text), say = p.judge === 'factor' ? FACTOR_ISSUE : p.judge === 'prime' ? PRIME_ISSUE : ISSUE;
    return issue ? { status: 'unfinished', kind: issue, message: say[issue] } : { status: 'correct' };
  }

  const rank = (right, total) => (right === total ? 'S' : right >= total * 0.8 ? 'A' : right >= total * 0.6 ? 'B' : 'C');

  return { COURSES, PHASES, STEPS, seeded, makeProblem, makeSet, makeMixed, explain, read, issueOf, choices, check, rank };
});
