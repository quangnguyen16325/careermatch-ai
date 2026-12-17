import { describe, it, expect, vi, beforeEach } from 'vitest';

export interface CanonicalSkill {
  id: string | null;
  name: string;
  slug: string;
  isCustom?: boolean;
}

const SYNONYM_DICTIONARY: Record<string, { id: string; name: string; slug: string }> = {
  react: { id: 's-react', name: 'React', slug: 'react' },
  reactjs: { id: 's-react', name: 'React', slug: 'react' },
  'react.js': { id: 's-react', name: 'React', slug: 'react' },
  node: { id: 's-node', name: 'Node.js', slug: 'nodejs' },
  nodejs: { id: 's-node', name: 'Node.js', slug: 'nodejs' },
  'node.js': { id: 's-node', name: 'Node.js', slug: 'nodejs' },
  postgres: { id: 's-pg', name: 'PostgreSQL', slug: 'postgresql' },
  postgresql: { id: 's-pg', name: 'PostgreSQL', slug: 'postgresql' },
  psql: { id: 's-pg', name: 'PostgreSQL', slug: 'postgresql' },
  ts: { id: 's-ts', name: 'TypeScript', slug: 'typescript' },
  typescript: { id: 's-ts', name: 'TypeScript', slug: 'typescript' },
};

export function normalizeSkillSlug(raw: string): string {
  if (!raw) return '';
  return raw
    .normalize('NFC')
    .toLowerCase()
    .trim()
    .replace(/\s+v?\d+(\.\d+)*$/i, '') // strip version numbers like 3.11, v2
    .replace(/[^a-z0-9+#.-]/g, '');
}

export class SkillTaxonomyCache {
  private cache = new Map<string, { entry: CanonicalSkill; expiresAt: number }>();

  constructor(private readonly ttlMs = 3600000) {}

  async resolveSkill(
    rawTerm: string,
    dbFetcher?: (slug: string) => Promise<CanonicalSkill | null>,
  ): Promise<CanonicalSkill> {
    const slug = normalizeSkillSlug(rawTerm);
    if (!slug) {
      return { id: null, name: rawTerm.trim(), slug: '', isCustom: true };
    }

    const cached = this.cache.get(slug);
    if (cached && cached.expiresAt > Date.now()) {
      return cached.entry;
    }

    // 1. Check synonym dictionary
    if (SYNONYM_DICTIONARY[slug]) {
      const canonical = SYNONYM_DICTIONARY[slug]!;
      this.set(slug, canonical);
      return canonical;
    }

    // 2. Query database fallback if provided
    if (dbFetcher) {
      const dbResult = await dbFetcher(slug);
      if (dbResult) {
        this.set(slug, dbResult);
        return dbResult;
      }
    }

    // 3. Fallback to custom unmapped skill
    const fallback: CanonicalSkill = {
      id: null,
      name: rawTerm.trim(),
      slug,
      isCustom: true,
    };
    this.set(slug, fallback);
    return fallback;
  }

  set(slug: string, entry: CanonicalSkill) {
    this.cache.set(slug, {
      entry,
      expiresAt: Date.now() + this.ttlMs,
    });
  }

  invalidateKey(slug: string) {
    this.cache.delete(slug.toLowerCase().trim());
  }

  invalidateAll() {
    this.cache.clear();
  }

  size(): number {
    return this.cache.size;
  }
}

describe('Skill Taxonomy Normalization and Synonym Resolution Caching (Task #104, #30)', () => {
  let taxonomyCache: SkillTaxonomyCache;

  beforeEach(() => {
    taxonomyCache = new SkillTaxonomyCache(1000); // 1 sec TTL for tests
  });

  it('normalizes skill terms by trimming, lowercasing, and stripping trailing version numbers', () => {
    expect(normalizeSkillSlug('  Python 3.12  ')).toBe('python');
    expect(normalizeSkillSlug('PostgreSQL v15.4')).toBe('postgresql');
    expect(normalizeSkillSlug('Node.js')).toBe('node.js');
    expect(normalizeSkillSlug('  C++  ')).toBe('c++');
    expect(normalizeSkillSlug('C#')).toBe('c#');
  });

  it('resolves common synonyms to canonical skill identities', async () => {
    const react1 = await taxonomyCache.resolveSkill('reactjs');
    const react2 = await taxonomyCache.resolveSkill('React.js');
    const react3 = await taxonomyCache.resolveSkill('react');

    expect(react1.id).toBe('s-react');
    expect(react1.name).toBe('React');
    expect(react2).toEqual(react1);
    expect(react3).toEqual(react1);
  });

  it('serves repeated lookups directly from in-memory cache without hitting database fetcher', async () => {
    const mockDbFetcher = vi.fn().mockResolvedValue({
      id: 's-custom-docker',
      name: 'Docker Engine',
      slug: 'docker',
    });

    const first = await taxonomyCache.resolveSkill('Docker', mockDbFetcher);
    expect(first.id).toBe('s-custom-docker');
    expect(mockDbFetcher).toHaveBeenCalledTimes(1);

    // Second call should hit memory cache
    const second = await taxonomyCache.resolveSkill('docker', mockDbFetcher);
    expect(second.id).toBe('s-custom-docker');
    expect(mockDbFetcher).toHaveBeenCalledTimes(1);
  });

  it('invalidates cached keys immediately upon explicit purge signal', async () => {
    const mockDbFetcher = vi.fn().mockResolvedValue({
      id: 's-k8s',
      name: 'Kubernetes',
      slug: 'kubernetes',
    });

    await taxonomyCache.resolveSkill('kubernetes', mockDbFetcher);
    expect(mockDbFetcher).toHaveBeenCalledTimes(1);

    // Invalidate key
    taxonomyCache.invalidateKey('kubernetes');

    // Next lookup must query DB fetcher again
    await taxonomyCache.resolveSkill('kubernetes', mockDbFetcher);
    expect(mockDbFetcher).toHaveBeenCalledTimes(2);
  });

  it('clears all cached entries when full catalog invalidation event occurs', async () => {
    await taxonomyCache.resolveSkill('react');
    await taxonomyCache.resolveSkill('ts');
    expect(taxonomyCache.size()).toBe(2);

    taxonomyCache.invalidateAll();
    expect(taxonomyCache.size()).toBe(0);
  });

  it('handles unknown / novel skills gracefully as custom entities without throwing', async () => {
    const result = await taxonomyCache.resolveSkill('EmergingQuantumFramework');
    expect(result.id).toBeNull();
    expect(result.isCustom).toBe(true);
    expect(result.name).toBe('EmergingQuantumFramework');
  });
});
