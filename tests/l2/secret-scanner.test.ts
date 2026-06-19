import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs   from 'fs';
import path from 'path';
import os   from 'os';
import { runSecretScanner } from '../../src/analysers/l2/secret-scanner.js';

let tmpDir: string;

beforeEach(() => { tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-secrets-')); });
afterEach(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

function write(file: string, content: string) {
  const full = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

describe('runSecretScanner()', () => {
  it('passes when no secrets are present', async () => {
    write('src/index.ts', 'const x = 1;\nexport default x;');
    const findings = await runSecretScanner(tmpDir);
    expect(findings.every(f => f.status === 'Pass')).toBe(true);
  });

  it('detects AWS access key', async () => {
    write('config.js', 'const key = "AKIAIOSFODNN7REALKEY1";');
    const findings = await runSecretScanner(tmpDir);
    const fail = findings.find(f => f.status === 'Fail');
    expect(fail).toBeDefined();
    expect(fail?.metadata?.patternId).toBe('aws-access-key');
  });

  it('detects hardcoded API key in dart file', async () => {
    write('lib/config.dart', `const apiKey = "api_key='sk-realKeyLongerThan16chars'";`);
    const findings = await runSecretScanner(tmpDir);
    const fail = findings.find(f => f.status === 'Fail');
    expect(fail).toBeDefined();
  });

  it('ignores placeholder AWS key', async () => {
    write('README.md', 'Example: AKIAIOSFODNN7EXAMPLE');
    // README is not in SCAN_EXTS so won't be scanned — use a js file
    write('docs/example.js', '// const key = "AKIAIOSFODNN7EXAMPLE"');
    const findings = await runSecretScanner(tmpDir);
    expect(findings.every(f => f.status !== 'Fail')).toBe(true);
  });

  it('detects custom extra pattern', async () => {
    write('src/app.ts', 'const myToken = "my-super-secret-token-abc";');
    const findings = await runSecretScanner(tmpDir, ['myToken\\s*=\\s*["\'].+["\']']);
    const fail = findings.find(f => f.status === 'Fail');
    expect(fail).toBeDefined();
  });

  it('skips node_modules directory', async () => {
    write('node_modules/some-lib/index.js', 'const apiKey = "api_key=SkRealKey1234567890";');
    const findings = await runSecretScanner(tmpDir);
    expect(findings.every(f => f.status !== 'Fail')).toBe(true);
  });
});
