import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs   from 'fs';
import path from 'path';
import os   from 'os';
import { detectStack } from '../../src/analysers/l1/stack-detector.js';

let tmpDir: string;

beforeEach(() => { tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-l1-')); });
afterEach(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

function touch(file: string) {
  const full = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, '');
}

describe('detectStack()', () => {
  it('detects typescript when tsconfig.json is present', () => {
    touch('tsconfig.json');
    touch('package.json');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('typescript');
    expect(r.detected).toContain('typescript');
  });

  it('detects node-only when package.json but no tsconfig', () => {
    touch('package.json');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('node');
    expect(r.detected).not.toContain('typescript');
  });

  it('detects flutter via pubspec.yaml', () => {
    touch('pubspec.yaml');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('flutter');
  });

  it('detects python via requirements.txt', () => {
    touch('requirements.txt');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('python');
  });

  it('detects java via pom.xml', () => {
    touch('pom.xml');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('java');
  });

  it('detects go via go.mod', () => {
    touch('go.mod');
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('go');
  });

  it('returns unknown for empty directory', () => {
    const r = detectStack(tmpDir);
    expect(r.primary).toBe('unknown');
  });

  it('respects override parameter', () => {
    touch('package.json'); // would normally detect node
    const r = detectStack(tmpDir, 'python');
    expect(r.primary).toBe('python');
  });
});
