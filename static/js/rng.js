/* LLN rng.js - seeded PRNG (pure). */
/* ================= MODULE: Rng (seeded PRNG; pure, no DOM/state access) ================= */
export const Rng = (() => {
  function xmur3(str){
    let h = 1779033703 ^ str.length;
    for (let i = 0; i < str.length; i++){ h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
    return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
  }
  function makeRng(seed){
    let a = xmur3(String(seed))();
    return {
      get a(){ return a; },
      set a(v){ a = v | 0; },
      next(){ a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }
    };
  }
  return { xmur3, makeRng };
})();
export const { xmur3, makeRng } = Rng;
