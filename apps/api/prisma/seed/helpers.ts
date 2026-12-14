import { createHash } from 'node:crypto';

/** Stable UUID derived from a namespaced seed key; does not depend on run order. */
export function stableSeedUuid(key: string): string {
  const bytes = createHash('sha256').update(`careermatch-demo:${key}`).digest().subarray(0, 16);
  bytes[6] = ((bytes[6] ?? 0) & 0x0f) | 0x50;
  bytes[8] = ((bytes[8] ?? 0) & 0x3f) | 0x80;
  const hex = bytes.toString('hex');
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

/** Small deterministic generator for repeatable, varied fixtures. */
export function createSeedRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

export function demoEmail(role: 'student' | 'employer' | 'admin', index: number): string {
  if (!Number.isInteger(index) || index < 1) throw new Error('Demo account index must be a positive integer.');
  return `${role}${String(index).padStart(3, '0')}@careermatch.local`;
}

export function uniqueBy<T, K>(items: readonly T[], key: (item: T) => K): T[] {
  const seen = new Set<K>();
  return items.filter((item) => {
    const value = key(item);
    if (seen.has(value)) return false;
    seen.add(value);
    return true;
  });
}
