// Uniformly random derangement (permutation with no fixed points).
// Fisher–Yates shuffle with a cryptographic RNG, rejected and retried while any
// element maps to itself. Expected tries ≈ e (2.718), so this is fast for any n ≥ 2.

function randomInt(maxExclusive: number): number {
  // Rejection sampling to avoid modulo bias.
  const limit = Math.floor(0x100000000 / maxExclusive) * maxExclusive
  const buf = new Uint32Array(1)
  for (;;) {
    crypto.getRandomValues(buf)
    if (buf[0] < limit) return buf[0] % maxExclusive
  }
}

export function derangement<T>(items: T[]): Map<T, T> {
  const n = items.length
  if (n < 2) throw new Error('NEED_TWO')
  const idx = items.map((_, i) => i)
  for (let attempt = 0; attempt < 10000; attempt++) {
    for (let i = n - 1; i > 0; i--) {
      const j = randomInt(i + 1)
      ;[idx[i], idx[j]] = [idx[j], idx[i]]
    }
    if (idx.every((v, i) => v !== i)) {
      const out = new Map<T, T>()
      items.forEach((giver, i) => out.set(giver, items[idx[i]]))
      return out
    }
  }
  throw new Error('DERANGEMENT_FAILED')
}

export function isValidDerangement<T>(items: T[], map: Map<T, T>): boolean {
  if (map.size !== items.length) return false
  const receivers = new Set<T>()
  for (const giver of items) {
    const r = map.get(giver)
    if (r === undefined || r === giver || !items.includes(r)) return false
    receivers.add(r)
  }
  return receivers.size === items.length
}
