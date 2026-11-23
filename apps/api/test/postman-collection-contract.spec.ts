import { describe, it, expect } from 'vitest';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

describe('Postman API Collection Contract Verification [CM-030]', () => {
  const collectionPath = join(process.cwd(), '../../docs/api/careermatch-api.postman_collection.json');

  it('ensures exported collection file exists on disk', () => {
    // Fallback for current working directory variance (monorepo root vs apps/api)
    const exists = existsSync(collectionPath) || existsSync(join(process.cwd(), 'docs/api/careermatch-api.postman_collection.json'));
    expect(exists).toBe(true);
  });

  it('validates collection parses cleanly and conforms to Postman v2.1 schema', () => {
    const target = existsSync(collectionPath)
      ? collectionPath
      : join(process.cwd(), 'docs/api/careermatch-api.postman_collection.json');

    const content = readFileSync(target, 'utf-8');
    const json = JSON.parse(content);

    expect(json).toHaveProperty('info');
    expect(json.info.schema).toBe('https://schema.getpostman.com/json/collection/v2.1.0/collection.json');
    expect(Array.isArray(json.variable)).toBe(true);
    expect(Array.isArray(json.item)).toBe(true);
  });

  it('verifies all expected core domain folders exist in collection', () => {
    const target = existsSync(collectionPath)
      ? collectionPath
      : join(process.cwd(), 'docs/api/careermatch-api.postman_collection.json');

    const json = JSON.parse(readFileSync(target, 'utf-8'));
    const folderNames = json.item.map((item: { name: string }) => item.name);

    expect(folderNames).toContain('1. Authentication');
    expect(folderNames).toContain('2. Recruitment - Jobs & Applications');
    expect(folderNames).toContain('3. Notifications & Realtime');
    expect(folderNames).toContain('4. Admin Governance & Auditing');
  });

  it('verifies all nested requests define valid HTTP methods', () => {
    const target = existsSync(collectionPath)
      ? collectionPath
      : join(process.cwd(), 'docs/api/careermatch-api.postman_collection.json');

    const json = JSON.parse(readFileSync(target, 'utf-8'));
    const validMethods = ['GET', 'POST', 'PATCH', 'PUT', 'DELETE'];

    for (const folder of json.item) {
      for (const req of folder.item) {
        expect(validMethods).toContain(req.request.method);
        expect(req.request.url).toBeDefined();
      }
    }
  });
});
