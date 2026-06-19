import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import fs   from 'fs';
import path from 'path';
import os   from 'os';

let tmpDir: string;

beforeEach(() => {
  tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'qa-ai-'));
  // Ensure AI_API_KEY is not set in test environment
  delete process.env['AI_API_KEY'];
  delete process.env['ANTHROPIC_API_KEY'];
});
afterEach(() => {
  fs.rmSync(tmpDir, { recursive: true, force: true });
  vi.restoreAllMocks();
});

function write(file: string, content: string) {
  const full = path.join(tmpDir, file);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, content);
}

const defaultConfig = {
  ai: { enabled: true, maxFiles: 10, maxLinesPerFile: 120 },
} as import('../../src/config/schema.js').Config;

describe('runAI() heuristic fallback', () => {
  it('returns Pass when no markers found', async () => {
    const { runAI } = await import('../../src/analysers/ai/index.js');
    write('src/clean.ts', 'export const x = 1 + 1;');
    const findings = await runAI(defaultConfig, tmpDir);
    const heuristic = findings.find(f => f.analyser === 'AI:Heuristic');
    expect(heuristic?.status).toBe('Pass');
  });

  it('warns when TODO markers are present', async () => {
    const { runAI } = await import('../../src/analysers/ai/index.js');
    write('src/app.ts', [
      '// TODO: fix this',
      '// FIXME: broken',
      '// HACK: workaround',
    ].join('\n'));
    const findings = await runAI(defaultConfig, tmpDir);
    const heuristic = findings.find(f => f.analyser === 'AI:Heuristic');
    expect(heuristic?.status).toBe('Warn');
    expect(heuristic?.metadata?.totalMarkers).toBe(3);
  });

  it('returns Skipped for AI:LLM when no API key', async () => {
    const { runAI } = await import('../../src/analysers/ai/index.js');
    write('src/app.ts', 'const x = 1;');
    const findings = await runAI(defaultConfig, tmpDir);
    const llmSkip = findings.find(f => f.analyser === 'AI:LLM' && f.status === 'Skipped');
    expect(llmSkip).toBeDefined();
    expect(llmSkip?.finding).toContain('AI_API_KEY');
  });

  it('returns Skipped when ai.enabled is false', async () => {
    const { runAI } = await import('../../src/analysers/ai/index.js');
    const cfg = { ...defaultConfig, ai: { enabled: false, maxFiles: 10, maxLinesPerFile: 120 } };
    const findings = await runAI(cfg, tmpDir);
    expect(findings[0].status).toBe('Skipped');
  });
});
