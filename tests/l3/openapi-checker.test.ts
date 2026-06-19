import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs   from 'fs';
import path from 'path';
import os   from 'os';
import { checkOpenApi, checkRoutesStatic } from '../../src/analysers/l3/openapi-checker.js';

let tmpDir: string;

beforeEach(() => { tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-l3-')); });
afterEach(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

function write(file: string, content: string) {
  const full = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

const VALID_SPEC = `
openapi: "3.0.0"
info:
  title: Test API
  version: "1.0.0"
paths:
  /health:
    get:
      summary: Health check
      responses:
        "200":
          description: OK
`;

describe('checkOpenApi()', () => {
  it('returns Skipped when no spec exists', async () => {
    const findings = await checkOpenApi(tmpDir);
    expect(findings[0].status).toBe('Skipped');
  });

  it('returns Pass for a valid spec', async () => {
    write('openapi.yaml', VALID_SPEC);
    const findings = await checkOpenApi(tmpDir);
    expect(findings[0].status).toBe('Pass');
    expect(findings[0].finding).toContain('1 path');
  });

  it('returns Fail for an invalid spec', async () => {
    write('openapi.yaml', 'not: valid: yaml: spec: [[[');
    const findings = await checkOpenApi(tmpDir);
    expect(findings[0].status).toBe('Fail');
  });
});

describe('checkRoutesStatic()', () => {
  it('returns Skipped when no route files found', () => {
    const findings = checkRoutesStatic(tmpDir);
    expect(findings[0].status).toBe('Skipped');
  });

  it('finds Express-style routes', () => {
    write('src/routes.js', `
      app.get('/health', handler);
      app.post('/users', handler);
      router.delete('/users/:id', handler);
    `);
    const findings = checkRoutesStatic(tmpDir);
    expect(findings[0].status).toBe('Pass');
    expect(findings[0].metadata?.routes).toHaveLength(3);
  });
});
