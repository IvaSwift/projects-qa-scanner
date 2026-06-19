import { describe, it, expect } from 'vitest';
import { checkForms, checkBreakpoints } from '../../src/analysers/l4/page-checker.js';

// Note: full Playwright tests require a running browser — we test the
// graceful-degradation paths (no ctx) and static logic here.
// End-to-end Playwright tests are in a separate e2e suite.

describe('checkForms()', () => {
  it('returns Skipped when no forms are configured', async () => {
    // We pass an empty array — no browser needed
    const ctx = null as unknown as import('playwright').BrowserContext;
    const findings = await checkForms(ctx, []);
    expect(findings[0].status).toBe('Skipped');
    expect(findings[0].analyser).toBe('L4:Forms');
  });
});

describe('checkBreakpoints() graceful degradation', () => {
  it('returns Skipped findings when browser context throws', async () => {
    const badCtx = { newPage: () => { throw new Error('no browser'); } } as unknown as import('playwright').BrowserContext;
    const viewports = [{ width: 375, height: 812, label: 'Mobile' }];
    const findings = await checkBreakpoints(badCtx, 'http://localhost:9999', viewports);
    expect(findings.every(f => f.status === 'Skipped')).toBe(true);
  });
});
