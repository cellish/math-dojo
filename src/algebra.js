/* Polynomials with rational coefficients: parse, compare, and check the written form.
 * No DOM here, so Node can test it. Later topics (expansion, factoring) reuse parse() and equal();
 * only the form check differs per topic, because "2x+3x" equals "5x" but is not an answer. */
(function (root, factory) {
  const ns = factory();
  if (typeof module === 'object' && module.exports) module.exports = ns;
  else root.Algebra = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const gcd = (a, b) => { a = Math.abs(a); b = Math.abs(b); while (b) [a, b] = [b, a % b]; return a; };
  function rat(n, d = 1) {
    if (d === 0) throw new Error('zero denominator');
    const g = gcd(n, d) || 1, s = d < 0 ? -1 : 1;
    return { n: s * n / g, d: s * d / g };
  }

  // √n with the largest square taken out: 72 → {out: 6, in: 2}
  function root(n) {
    let out = 1;
    for (let k = 2; k * k <= n; k++) while (n % (k * k) === 0) { n /= k * k; out *= k; }
    return { out, in: n };
  }

  // A polynomial is a Map: monomial key → non-zero rational. A key is letters, then a square-free root:
  // '' for constants, 'x', 'x^2', 'xy^2', '√3', 'x√3'.
  const surdOf = (key) => Number((/√(\d+)/.exec(key) || [0, 1])[1]);
  const keyOf = (pows) => Object.keys(pows).filter((v) => pows[v]).sort().map((v) => v + (pows[v] > 1 ? '^' + pows[v] : '')).join('');
  function powsOf(key) {
    const p = {};
    for (const m of key.matchAll(/([a-z])(?:\^(\d+))?/g)) p[m[1]] = Number(m[2] || 1);
    return p;
  }
  function addTo(p, key, c) {
    const o = p.get(key) || rat(0), r = rat(o.n * c.d + c.n * o.d, o.d * c.d);
    if (r.n === 0) p.delete(key); else p.set(key, r);
  }
  function add(a, b, sign = 1) {
    const r = new Map(a);
    for (const [k, c] of b) addTo(r, k, rat(sign * c.n, c.d));
    return r;
  }
  function mul(a, b) {
    const r = new Map();
    for (const [k1, c1] of a) for (const [k2, c2] of b) {
      const p = powsOf(k1);
      for (const [v, e] of Object.entries(powsOf(k2))) p[v] = (p[v] || 0) + e;
      const s = root(surdOf(k1) * surdOf(k2));
      addTo(r, keyOf(p) + (s.in > 1 ? '√' + s.in : ''), rat(c1.n * c2.n * s.out, c1.d * c2.d));
    }
    return r;
  }
  /* 1/p for a number p, which may have roots: 1/(√3-1) = (√3+1)/2. Each round multiplies by the conjugate for one
   * prime under a root, which removes that prime, until the denominator is rational. */
  function inverse(p) {
    let top = new Map([['', rat(1)]]), low = p;
    if (!p.size || [...p.keys()].some((k) => /[a-z]/.test(k))) throw new Error('cannot divide');
    for (;;) {
      const k = [...low.keys()].find((x) => x);
      if (!k) break;
      let q = 2; while (surdOf(k) % q) q++;
      const conj = new Map([...low].map(([x, c]) => [x, surdOf(x) % q === 0 ? rat(-c.n, c.d) : c]));
      top = mul(top, conj); low = mul(low, conj);
    }
    const d = low.get('');
    return mul(top, new Map([['', rat(d.d, d.n)]]));
  }
  /* p divided by one term, 12x^2y/(4xy): only when the letters divide */
  function overTerm(p, d) {
    const [k, c] = [...d][0], low = powsOf(k), r = new Map();
    if (d.size !== 1 || surdOf(k) > 1) throw new Error('cannot divide');
    for (const [k1, c1] of p) {
      const top = powsOf(k1);
      for (const [v, e] of Object.entries(low)) if ((top[v] = (top[v] || 0) - e) < 0) throw new Error('cannot divide');
      addTo(r, keyOf(top) + (surdOf(k1) > 1 ? '√' + surdOf(k1) : ''), rat(c1.n * c.d, c1.d * c.n));
    }
    return r;
  }
  function equal(a, b) {
    if (a.size !== b.size) return false;
    for (const [k, c] of a) { const o = b.get(k); if (!o || o.n !== c.n || o.d !== c.d) return false; }
    return true;
  }
  const degree = (p) => Math.max(0, ...[...p.keys()].map((k) => Object.values(powsOf(k)).reduce((s, e) => s + e, 0)));

  // Full-width characters and the typographic minus come from Japanese keyboards and pasted text.
  const normalize = (s) => String(s).normalize('NFKC').replace(/[−–ー]/g, '-').replace(/×/g, '*').replace(/÷/g, '/').replace(/\s+/g, '').toLowerCase();

  /* parse(text) → polynomial; throws on anything unreadable. "2/3x" is (2/3)x, as written by hand. */
  function parse(text) {
    const s = normalize(text);
    let i = 0;
    const fail = () => { throw new Error('unreadable at ' + i); };
    const int = () => { const m = /^\d{1,6}/.exec(s.slice(i)); if (!m) fail(); i += m[0].length; return Number(m[0]); };
    function atom() {
      if (s[i] === '(') { i++; const p = expr(); if (s[i] !== ')') fail(); i++; return p; }
      if (/[a-z]/.test(s[i] || '')) return new Map([[s[i++], rat(1)]]);
      if (s[i] === '√') { i++; const n = int(), r = root(n); return n ? new Map([[r.in > 1 ? '√' + r.in : '', rat(r.out)]]) : new Map(); }
      const dec = /^(\d{1,6})\.(\d{1,4})/.exec(s.slice(i));
      if (dec) { i += dec[0].length; const d = 10 ** dec[2].length, n = Number(dec[1]) * d + Number(dec[2]); return n ? new Map([['', rat(n, d)]]) : new Map(); }
      const n = int(); return n ? new Map([['', rat(n)]]) : new Map();
    }
    function factor() {
      const p = atom();
      if (s[i] !== '^') return p;
      i++;
      const e = int(); if (e > 9) fail();
      let r = new Map([['', rat(1)]]);
      for (let k = 0; k < e; k++) r = mul(r, p);
      return r;
    }
    function term() {
      let p = factor();
      while (i < s.length && !/[+\-)]/.test(s[i])) {
        if (s[i] === '/') { i++; const d = factor(); p = degree(d) ? overTerm(p, d) : mul(p, inverse(d)); }
        else { if (s[i] === '*') i++; p = mul(p, factor()); }
      }
      return p;
    }
    function expr() {
      let sign = 1;
      if (s[i] === '+' || s[i] === '-') sign = s[i++] === '-' ? -1 : 1;
      let p = add(new Map(), term(), sign);
      while (s[i] === '+' || s[i] === '-') { sign = s[i++] === '-' ? -1 : 1; p = add(p, term(), sign); }
      return p;
    }
    const p = expr();
    if (i < s.length) fail();
    return p;
  }

  /* Two numbers with a comma between, (2,-3) or 2,-3: kept as 2x-3y, so that equal() compares both. */
  function parsePair(text) {
    const s = normalize(text).replace(/、/g, ','), m = /^\((.*,.*)\)$/.exec(s), two = (m ? m[1] : s).split(',').map(parse);
    if (two.length !== 2 || two.some(degree)) throw new Error('not two numbers');
    return add(mul(two[0], new Map([['x', rat(1)]])), mul(two[1], new Map([['y', rat(1)]])));
  }

  /* The solutions of an equation: '2,-3', '2±√3', '(-3±√5)/2'. Kept as (x-p)(x-q), so that equal() ignores their order. */
  const splitRoots = (text) => normalize(text).replace(/、/g, ',').split(',').flatMap((t) => (t.includes('±') ? [t.replace('±', '+'), t.replace('±', '-')] : [t]));
  function parseRoots(text) {
    let p = new Map([['', rat(1)]]); const seen = [];
    for (const r of splitRoots(text).map(parse)) {
      if (degree(r)) throw new Error('not a number');
      if (seen.some((o) => equal(o, r))) continue;
      seen.push(r); p = mul(p, add(new Map([['x', rat(1)]]), r, -1));
    }
    return p;
  }

  /* format(poly) → text: higher degree first, then alphabetical, constants last. */
  function format(p) {
    if (!p.size) return '0';
    const deg = (k) => Object.values(powsOf(k)).reduce((s, e) => s + e, 0);
    return [...p].sort(([a], [b]) => deg(b) - deg(a) || (a < b ? -1 : 1)).map(([k, c], i) => {
      const n = Math.abs(c.n), size = c.d > 1 ? `${n}/${c.d}` : (n === 1 && k ? '' : String(n));
      return (c.n < 0 ? '-' : i ? '+' : '') + size + k;
    }).join('');
  }

  /* expandedIssue(text) → null when the text is a finished sum of terms, else why it is not:
   * 'root' (√12), 'like' (like terms left), 'one' (1x), 'zero' (+0), 'fraction' (2/4), 'form' (anything else).
   * The text must already be readable by parse(). */
  function expandedIssue(text) {
    const s = normalize(text);
    if (s === '0') return null;
    // One fraction over a sum, as in (√5+√2)/3
    const whole = /^-?\(([^()]+)\)\/(\d+)$/.exec(s);
    if (whole) {
      const inner = expandedIssue(whole[1]); if (inner) return inner;
      const cs = [...parse(whole[1]).values()];
      if (cs.length < 2) return 'form';
      return Number(whole[2]) === 1 || cs.some((c) => c.d > 1) || cs.reduce((g, c) => gcd(g, c.n), Number(whole[2])) > 1 ? 'fraction' : null;
    }
    if (!/^-?[^+\-]+([+\-][^+\-]+)*$/.test(s)) return 'form';
    const seen = new Set();
    for (const t of s.replace(/^-/, '').split(/[+\-]/)) {
      const m = /^(\d+)?(?:\/(\d+))?((?:[a-z](?:\^\d+)?)*(?:√\d+)?)(?:\/(\d+))?$/.exec(t);
      // A denominator goes after the number (2/3x) or after the letters (2x/3)
      if (!m || (m[2] && (!m[1] || m[4])) || (m[4] && !m[3])) return 'form';
      const den = m[2] || m[4];
      const letters = [...m[3].matchAll(/([a-z])(?:\^(\d+))?/g)];
      if (new Set(letters.map((l) => l[1])).size !== letters.length || letters.some((l) => l[2] && Number(l[2]) < 2)) return 'form';
      if (m[1] && Number(m[1]) === 0) return 'zero';
      if (m[1] && m[1][0] === '0') return 'form';
      if (den && (Number(den) === 1 || gcd(Number(m[1] || 1), Number(den)) > 1)) return 'fraction';
      if (m[1] === '1' && !m[2] && m[3]) return 'one';
      const under = surdOf(m[3]);
      if (/√/.test(m[3]) && (under < 2 || root(under).out > 1)) return 'root';
      const k = keyOf(powsOf(m[3])) + '√' + under;
      if (seen.has(k)) return 'like';
      seen.add(k);
    }
    return null;
  }

  /* factoredIssue(text) → null when the text is a finished factorization, else why not: 'sum' (not a product),
   * 'more' (a bracket still factors), 'common' (a bracket has a common factor), 'square' (the same bracket twice),
   * 'like' (a bracket is not simplified), 'form'. Judges brackets up to second degree, which is all the steps use;
   * a second-degree bracket with two letters counts as 'more'. The text must be readable by parse(). */
  function factoredIssue(text) {
    let s = normalize(text).replace(/^-/, '');
    const seen = new Set(); let first = true, brackets = 0;
    while (s) {
      const m = /^(?:(\d+)|([a-z])(?:\^\d+)?|\(([^()]+)\)(?:\^\d+)?)/.exec(s);
      if (!m) return /^[+\-]/.test(s) ? 'sum' : 'form';
      s = s.slice(m[0].length);
      if (/^[+\-]/.test(s)) return 'sum';
      if (m[1] && (!first || m[1] === '1')) return 'form';
      first = false;
      if (m[2]) { if (seen.has(m[2])) return 'form'; seen.add(m[2]); }
      if (!m[3]) continue;
      brackets++;
      const p = parse(m[3]), cs = [...p.values()], pows = [...p.keys()].map(powsOf), letters = [...new Set(pows.flatMap(Object.keys))];
      if (p.size < 2) return 'form';
      if (expandedIssue(m[3])) return 'like';
      if (cs.some((c) => c.d > 1) || cs.reduce((g, c) => gcd(g, c.n), 0) > 1 || letters.some((v) => pows.every((k) => k[v]))) return 'common';
      if (degree(p) > 1) {
        if (letters.length > 1 || degree(p) > 2) return 'more';
        const v = letters[0], at = (k) => (p.get(k) || { n: 0 }).n, disc = at(v) ** 2 - 4 * at(v + '^2') * at('');
        if (disc >= 0 && Number.isInteger(Math.sqrt(disc))) return 'more';
      }
      const id = [...p].map(([k, c]) => k + ':' + c.n).sort().join();
      if (seen.has(id)) return 'square';
      seen.add(id);
    }
    return brackets ? null : 'form';
  }

  /* primeIssue(text) → null for a product of prime powers, else 'composite' (8×3^2) or 'repeat' (2×2×3). */
  function primeIssue(text) {
    const seen = new Set();
    for (const f of normalize(text).split('*')) {
      const m = /^(\d+)(?:\^(\d+))?$/.exec(f), n = m && Number(m[1]);
      if (!m) return 'form';
      if (n < 2) return 'form';
      for (let k = 2; k * k <= n; k++) if (n % k === 0) return 'composite';
      if (seen.has(n) || Number(m[2]) === 1) return 'repeat';
      seen.add(n);
    }
    return null;
  }

  return { rat, gcd, factoredIssue, primeIssue, root, parse, parsePair, parseRoots, splitRoots, equal, add, mul, degree, format, normalize, expandedIssue };
});
