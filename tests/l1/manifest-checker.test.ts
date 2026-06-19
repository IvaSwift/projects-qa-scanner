import { describe, it, expect, beforeEach, afterEach } from 'vitest';
import fs   from 'fs';
import path from 'path';
import os   from 'os';
import { checkManifest } from '../../src/analysers/l1/manifest-checker.js';
import { detectStack }   from '../../src/analysers/l1/stack-detector.js';

let tmpDir: string;

beforeEach(() => { tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-manifest-')); });
afterEach(() => { fs.rmSync(tmpDir, { recursive: true, force: true }); });

function touch(file: string) {
  const full = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, '');
}

describe('checkManifest()', () => {
  it('passes all checks on a well-configured Node/TS project', () => {
    touch('tsconfig.json');
    touch('package.json');
    touch('package-lock.json');
    touch('.gitignore');
    touch('.eslintrc.json');
    touch('.github/workflows/ci.yml');

    const stack = detectStack(tmpDir);
    const findings = checkManifest(tmpDir, stack);

    const fails = findings.filter(f => f.status === 'Fail' || f.status === 'Warn');
    expect(fails).toHaveLength(0);
  });

  it('warns when lock file is missing', () => {
    touch('package.json');
    touch('.gitignore');

    const stack = detectStack(tmpDir);
    const findings = checkManifest(tmpDir, stack);

    const lockWarn = findings.find(f => f.analyser === 'L1:Lockfile' && f.status === 'Warn');
    expect(lockWarn).toBeDefined();
  });

  it('warns when .gitignore is missing', () => {
    touch('package.json');
    touch('package-lock.json');

    const stack = detectStack(tmpDir);
    const findings = checkManifest(tmpDir, stack);

    const gitWarn = findings.find(f => f.analyser === 'L1:Gitignore' && f.status === 'Warn');
    expect(gitWarn).toBeDefined();
  });

  it('warns when no CI configuration is found', () => {
    touch('package.json');

    const stack = detectStack(tmpDir);
    const findings = checkManifest(tmpDir, stack);

    const ciWarn = findings.find(f => f.analyser === 'L1:CI' && f.status === 'Warn');
    expect(ciWarn).toBeDefined();
  });
});
