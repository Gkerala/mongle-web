// Seeded PRNG (mulberry32): runs are reproducible, resumable from a saved state, and can be shared between players.
export class Rng {
  state: number;

  constructor(seed: number) {
    this.state = seed >>> 0;
  }

  next(): number {
    let t = (this.state = (this.state + 0x6d2b79f5) >>> 0);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }

  int(n: number) { return Math.floor(this.next() * n); } // [0, n)
  range(a: number, b: number) { return a + this.int(b - a); } // [a, b)
  pick<X>(a: readonly X[]): X { return a[this.int(a.length)]; }

  shuffle<X>(a: X[]): X[] {
    for (let i = a.length - 1; i > 0; i--) {
      const j = this.int(i + 1);
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }
}
