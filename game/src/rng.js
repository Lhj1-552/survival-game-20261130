// A small seeded generator (mulberry32): the same seed grows the same hollow, spawns the
// same wolves and deals the same weather, which is what makes the screenshot scenes
// repeatable. Nothing in the game reads Math.random after boot.

export function createSeededRandom(seed) {
  let state = (seed | 0) || 1;
  return function nextRandom() {
    state = (state + 0x6d2b79f5) | 0;
    let mixed = Math.imul(state ^ (state >>> 15), 1 | state);
    mixed = (mixed + Math.imul(mixed ^ (mixed >>> 7), 61 | mixed)) ^ mixed;
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4294967296;
  };
}

/** Pick an integer in [min, max] from the seeded stream. */
export function randomInt(random, min, max) {
  return min + Math.floor(random() * (max - min + 1));
}

/** Pick one element of an array from the seeded stream. */
export function randomPick(random, list) {
  return list[Math.floor(random() * list.length)];
}

/** A value in [min, max) from the seeded stream. */
export function randomRange(random, min, max) {
  return min + random() * (max - min);
}
