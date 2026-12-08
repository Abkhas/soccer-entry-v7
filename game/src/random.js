// Seeded PRNG so screenshots and simulated matches are byte-stable.
export function createRandom(seed = 1) {
  let a = (seed | 0) || 0x9e3779b9;
  const rand = () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  rand.range = (lo, hi) => lo + rand() * (hi - lo);
  rand.int = (lo, hi) => Math.floor(rand.range(lo, hi + 1));
  rand.pick = (arr) => arr[Math.floor(rand() * arr.length)];
  rand.chance = (p) => rand() < p;
  return rand;
}
