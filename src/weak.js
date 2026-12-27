/* Which steps a person gets wrong: {stepId: points}. A miss adds 2; a right answer in a weak set takes 1 away, so one miss
 * is made good by two right answers. Pure: returns new objects and never changes the one it was given. */
(function (root, factory) {
  const node = typeof module === 'object' && module.exports;
  const ns = factory(node ? require('./drills.js') : root.Drills);
  if (node) module.exports = ns;
  else root.Weak = ns;
})(typeof globalThis !== 'undefined' ? globalThis : this, function (D) {
  'use strict';
  const MISS = 2, MAX = 10;   // a cap, so that one bad day does not fill the sets for weeks
  const without = (weak, id) => { const w = { ...weak }; delete w[id]; return w; };

  /* after(weak, id, ok, inWeakSet): in an ordinary set a right answer changes nothing, since a miss early in the set would
   * be forgotten by its end; only a set without a miss clears the step (cleared). */
  function after(weak, id, ok, inWeakSet) {
    const n = weak[id] || 0;
    if (!ok) return { ...weak, [id]: Math.min(MAX, n + MISS) };
    if (!inWeakSet || !n) return weak;
    return n > 1 ? { ...weak, [id]: n - 1 } : without(weak, id);
  }
  const cleared = without;

  // For records from before this was kept: the misses in the best set of each step, over every speed and way of answering
  function fromRecords(best, fall) {
    const least = {}, weak = {}, see = (id, misses) => { least[id] = Math.min(misses, id in least ? least[id] : Infinity); };
    for (const [id, r] of Object.entries(best)) see(id, 10 - r.right);
    for (const [k, r] of Object.entries(fall)) see(k.split('/')[0], 20 - r.right);
    for (const [id, n] of Object.entries(least)) if (n > 0) weak[id] = Math.min(MAX, n * MISS);
    return weak;
  }

  function normalize(d) {
    const weak = {};
    for (const [id, n] of Object.entries(d)) if (Number.isInteger(n) && n > 0) weak[id] = Math.min(MAX, n);
    return weak;
  }

  // The steps to practise, weakest first. Ids this version does not know are kept in the record but not used.
  const steps = (weak) => D.STEPS.filter((s) => weak[s.id] > 0).sort((a, b) => weak[b.id] - weak[a.id]);
  return { after, cleared, fromRecords, normalize, steps };
});
