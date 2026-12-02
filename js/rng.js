// Seeded randomness. Same mulberry32 / hash family as Demoseed and Orders of Magnitude, so a seed means
// the same thing here: one 32-bit number unfolds into a whole song.
//
// The composer never draws from a running generator. Every decision asks for a number by NAME
// (seed + a few keys), so the same decision always gets the same number however the genome around it
// changes. That is the "common random numbers" trick: a hit sounds when its fixed number is below the
// genome's probability, so sliding a pin slides hits in and out one at a time instead of reshuffling
// the bar. The song is a continuous function of the matrix.

export function mulberry(a) {
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function hashSeed(s, k) {
  let h = (s ^ Math.imul((k | 0) + 1, 0x9E3779B1)) >>> 0;
  h = Math.imul(h ^ (h >>> 16), 0x85EBCA6B) >>> 0;
  h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
  return (h ^ (h >>> 16)) >>> 0;
}

export function strHash(str) {
  let h = 0x811C9DC5;
  for (let i = 0; i < str.length; i++) { h ^= str.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h >>> 0;
}

// key(seed, 'drums', 'A', 3, ...) -> 32-bit hash. Strings and numbers both fine.
export function key(seed, ...parts) {
  let h = seed >>> 0;
  for (const p of parts) h = hashSeed(h, typeof p === 'number' ? Math.round(p * 64) : strHash(String(p)));
  return h;
}

// u(seed, ...keys) -> the fixed uniform [0,1) number that belongs to that name
export function u(seed, ...parts) {
  const h = key(seed, ...parts);
  let t = Math.imul(h ^ (h >>> 15), 1 | h);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

// roughly normal, mean 0 sd 1, from the same named numbers
export function n(seed, ...parts) {
  return (u(seed, ...parts, 'a') + u(seed, ...parts, 'b') + u(seed, ...parts, 'c') + u(seed, ...parts, 'd') - 2) * 1.73;
}

// Stable weighted choice (Gumbel-max): each option owns a fixed number, the winner is the best
// weight-times-luck. Nudging the weights only changes the answer when an option actually overtakes.
export function pick(seed, keys, items, weights) {
  let best = -Infinity, bi = 0;
  for (let i = 0; i < items.length; i++) {
    const w = weights ? weights[i] : 1;
    if (!(w > 0)) continue;
    const id = typeof items[i] === 'object' ? i : items[i];
    const g = Math.log(w) - Math.log(-Math.log(Math.max(1e-12, u(seed, ...keys, id))));
    if (g > best) { best = g; bi = i; }
  }
  return items[bi];
}

// choice from a {name: weight} map
export function pickMap(seed, keys, map) {
  const items = Object.keys(map).sort();
  if (!items.length) return null;
  return pick(seed, keys, items, items.map((k) => map[k]));
}

export function Rng(seed) {
  const f = mulberry(seed); f(); f();
  return {
    f, rf: (a, b) => a + (b - a) * f(), ri: (a, b) => a + Math.floor(f() * (b - a + 1)),
    pick: (a) => a[Math.floor(f() * a.length)], chance: (p) => f() < p,
  };
}

export const hex8 = (v) => (v >>> 0).toString(16).toUpperCase().padStart(8, '0');
export const clamp = (x, a = 0, b = 1) => (x < a ? a : x > b ? b : x);
export const lerp = (a, b, t) => a + (b - a) * t;
