import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('OpenAPI 3.0 Contract & Specification Verification [CM-030]', () => {
  const specPath = join(process.cwd(), '../../docs/api/openapi.json');

  it('ensures exported OpenAPI 3.0 specification file exists on disk', () => {
    const exists = existsSync(specPath) || existsSync(join(process.cwd(), 'docs/api/openapi.json'));
    expect(exists).toBe(true);
  });

  it('validates OpenAPI version conforms to 3.0 standards', () => {
    const target = existsSync(specPath)
      ? specPath
      : join(process.cwd(), 'docs/api/openapi.json');

    const spec = JSON.parse(readFileSync(target, 'utf-8'));
    expect(spec.openapi).toMatch(/^3\.0\./);
    expect(spec.info).toBeDefined();
    expect(spec.info.title).toBe('CareerMatch AI API');
  });

  it('verifies bearerAuth securityScheme definition', () => {
    const target = existsSync(specPath)
      ? specPath
      : join(process.cwd(), 'docs/api/openapi.json');

    const spec = JSON.parse(readFileSync(target, 'utf-8'));
    expect(spec.components?.securitySchemes?.bearerAuth).toBeDefined();
    expect(spec.components.securitySchemes.bearerAuth.type).toBe('http');
    expect(spec.components.securitySchemes.bearerAuth.scheme).toBe('bearer');
  });

  it('ensures all path operations define tags and response codes', () => {
    const target = existsSync(specPath)
      ? specPath
      : join(process.cwd(), 'docs/api/openapi.json');

    const spec = JSON.parse(readFileSync(target, 'utf-8'));
    for (const [pathKey, methods] of Object.entries<Record<string, { tags: string[]; responses: Record<string, unknown> }>>(spec.paths)) {
      for (const [method, operation] of Object.entries(methods)) {
        expect(Array.isArray(operation.tags)).toBe(true);
        expect(operation.tags.length).toBeGreaterThan(0);
        expect(operation.responses).toBeDefined();
        expect(Object.keys(operation.responses).length).toBeGreaterThan(0);
      }
    }
  });
});
