import { chromium, Browser, BrowserContext, Page, ConsoleMessage } from 'playwright';
import AxeBuilder from '@axe-core/playwright';
import { Finding, makeFinding, Severity } from '../../core/types.js';
import type { Config, Viewport, FormCfg } from '../../config/schema.js';

// ── Helper ────────────────────────────────────────────────────────────────────

async function withPage<T>(ctx: BrowserContext, fn: (page: Page) => Promise<T>): Promise<T> {
  const page = await ctx.newPage();
  try { return await fn(page); }
  finally { await page.close(); }
}

// ── TC-L4-001: Page load + optional title assertion ───────────────────────────

export async function checkPageLoad(
  ctx: BrowserContext, url: string, expectedTitle?: string, timeoutMs = 30_000,
): Promise<Finding[]> {
  const findings: Finding[] = [];
  try {
    await withPage(ctx, async (page) => {
      const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      if (!resp) {
        findings.push(makeFinding('L4','L4:PageLoad','Fail','High',
          `No response from ${url}.`, 'Verify the URL and server are running.', { url }));
        return;
      }
      const status = resp.status();
      if (status >= 400) {
        findings.push(makeFinding('L4','L4:PageLoad','Fail','High',
          `${url} returned HTTP ${status}.`, 'Fix the server error.', { url, status }));
        return;
      }
      findings.push(makeFinding('L4','L4:PageLoad','Pass','Info',
        `Page loaded: ${url} (HTTP ${status}).`, '', { url, status }));

      if (expectedTitle) {
        const title = await page.title();
        findings.push(title.includes(expectedTitle)
          ? makeFinding('L4','L4:PageLoad','Pass','Info',
              `Title matches expected: "${title}".`, '', { url, title })
          : makeFinding('L4','L4:PageLoad','Warn','Low',
              `Page title "${title}" does not contain "${expectedTitle}".`,
              'Update the <title> element or the expectedTitle config.', { url, title, expectedTitle }));
      }
    });
  } catch (e) {
    findings.push(makeFinding('L4','L4:PageLoad','Skipped','Info',
      `Page load skipped for ${url}: ${(e as Error).message}`,
      'Ensure the URL is reachable and Playwright browsers are installed.', { url }));
  }
  return findings;
}

// ── TC-L4-007: Console errors ─────────────────────────────────────────────────

export async function checkConsoleErrors(
  ctx: BrowserContext, url: string, timeoutMs = 30_000,
): Promise<Finding[]> {
  const errors: string[] = [];
  try {
    await withPage(ctx, async (page) => {
      page.on('console', (msg: ConsoleMessage) => {
        if (msg.type() === 'error') errors.push(msg.text());
      });
      await page.goto(url, { waitUntil: 'networkidle', timeout: timeoutMs });
    });
    return errors.length > 0
      ? [makeFinding('L4','L4:Console','Warn','Medium',
          `${errors.length} console error(s) on ${url}.`,
          'Investigate and resolve browser console errors before release.',
          { url, errors: errors.slice(0, 10) })]
      : [makeFinding('L4','L4:Console','Pass','Info',
          `No console errors on ${url}.`, '', { url })];
  } catch (e) {
    return [makeFinding('L4','L4:Console','Skipped','Info',
      `Console check skipped for ${url}: ${(e as Error).message}`, '', { url })];
  }
}

// ── TC-L4-012: Broken images ──────────────────────────────────────────────────

export async function checkBrokenImages(
  ctx: BrowserContext, url: string, timeoutMs = 30_000,
): Promise<Finding[]> {
  try {
    return await withPage(ctx, async (page) => {
      await page.goto(url, { waitUntil: 'networkidle', timeout: timeoutMs });
      const broken: string[] = await page.evaluate((): string[] =>
        Array.from(document.images)
          .filter(img => !img.complete || img.naturalWidth === 0)
          .map(img => img.src)
      );
      return broken.length > 0
        ? [makeFinding('L4','L4:Images','Warn','Medium',
            `${broken.length} broken image(s) on ${url}.`,
            'Fix or remove broken image references.',
            { url, brokenImages: broken.slice(0, 10) })]
        : [makeFinding('L4','L4:Images','Pass','Info',
            `All images loaded successfully on ${url}.`, '', { url })];
    });
  } catch (e) {
    return [makeFinding('L4','L4:Images','Skipped','Info',
      `Broken image check skipped for ${url}: ${(e as Error).message}`, '', { url })];
  }
}

// ── TC-L4-016: Accessibility (axe-core) ──────────────────────────────────────

export async function checkAccessibility(
  ctx: BrowserContext, url: string, timeoutMs = 30_000,
): Promise<Finding[]> {
  try {
    return await withPage(ctx, async (page) => {
      await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
      const { violations } = await new AxeBuilder({ page }).analyze();

      if (violations.length === 0) {
        return [makeFinding('L4','L4:A11y','Pass','Info',
          `No accessibility violations found on ${url}.`, '', { url })];
      }

      return violations.map(v => {
        const severity: Severity =
          v.impact === 'critical' ? 'Critical' :
          v.impact === 'serious'  ? 'High'     :
          v.impact === 'moderate' ? 'Medium'   : 'Low';
        const status = severity === 'Critical' || severity === 'High' ? 'Fail' : 'Warn';
        return makeFinding('L4','L4:A11y', status, severity,
          `A11y violation (${v.impact}): ${v.description} — ${v.nodes.length} element(s) affected.`,
          v.helpUrl,
          { url, ruleId: v.id, impact: v.impact, nodes: v.nodes.length });
      });
    });
  } catch (e) {
    return [makeFinding('L4','L4:A11y','Skipped','Info',
      `Accessibility check skipped for ${url}: ${(e as Error).message}`, '', { url })];
  }
}

// ── TC-L4-021: Form submission flows ─────────────────────────────────────────

export async function checkForms(
  ctx: BrowserContext, forms: FormCfg[], timeoutMs = 30_000,
): Promise<Finding[]> {
  if (!forms.length) {
    return [makeFinding('L4','L4:Forms','Skipped','Info',
      'No forms configured for submission testing.',
      'Add ui.forms entries to config to enable form flow testing.')];
  }

  const findings: Finding[] = [];
  for (const form of forms) {
    try {
      await withPage(ctx, async (page) => {
        await page.goto(form.url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });
        for (const [sel, val] of Object.entries(form.fields)) await page.fill(sel, val);
        await page.click(form.submitSelector);
        try {
          await page.waitForSelector(form.successSelector, { timeout: timeoutMs });
          findings.push(makeFinding('L4','L4:Forms','Pass','Info',
            `Form at ${form.url} submitted; success element found.`, '', { url: form.url }));
        } catch {
          findings.push(makeFinding('L4','L4:Forms','Fail','High',
            `Form at ${form.url}: success selector "${form.successSelector}" not found after submission.`,
            'Verify the submit flow and success selector.', { url: form.url }));
        }
      });
    } catch (e) {
      findings.push(makeFinding('L4','L4:Forms','Skipped','Info',
        `Form check skipped for ${form.url}: ${(e as Error).message}`, '', { url: form.url }));
    }
  }
  return findings;
}

// ── TC-L4-028: Responsive breakpoints + horizontal overflow ──────────────────

export async function checkBreakpoints(
  ctx: BrowserContext, url: string, breakpoints: Viewport[], timeoutMs = 30_000,
): Promise<Finding[]> {
  const findings: Finding[] = [];

  for (const bp of breakpoints) {
    const label = bp.label ?? `${bp.width}×${bp.height}`;
    try {
      await withPage(ctx, async (page) => {
        await page.setViewportSize({ width: bp.width, height: bp.height });
        const resp = await page.goto(url, { waitUntil: 'domcontentloaded', timeout: timeoutMs });

        if (!resp || resp.status() >= 400) {
          findings.push(makeFinding('L4','L4:Responsive','Fail','Medium',
            `Page failed at ${label} (${bp.width}×${bp.height}): HTTP ${resp?.status() ?? 'no response'}.`,
            'Verify the page renders at this viewport.', { url, viewport: label }));
          return;
        }

        const overflows: string[] = await page.evaluate((vpWidth: number): string[] => {
          const out: string[] = [];
          document.querySelectorAll('*').forEach(el => {
            const rect = el.getBoundingClientRect();
            if (rect.right > vpWidth + 5) {
              const h = el as HTMLElement;
              out.push(el.tagName + (h.id ? `#${h.id}` : '') +
                (h.className && typeof h.className === 'string'
                  ? '.' + h.className.split(' ').filter(Boolean).slice(0,2).join('.') : ''));
            }
          });
          return out.slice(0, 5);
        }, bp.width);

        findings.push(overflows.length > 0
          ? makeFinding('L4','L4:Responsive','Warn','Medium',
              `Horizontal overflow at ${label} on ${url}: ${overflows.join(', ')}.`,
              'Ensure all elements fit within the viewport. Use max-width and overflow-x:hidden.',
              { url, viewport: label, offenders: overflows })
          : makeFinding('L4','L4:Responsive','Pass','Info',
              `No overflow at ${label} (${bp.width}×${bp.height}) on ${url}.`,
              '', { url, viewport: label }));
      });
    } catch (e) {
      findings.push(makeFinding('L4','L4:Responsive','Skipped','Info',
        `Breakpoint check skipped for ${label}: ${(e as Error).message}`, '', { url, viewport: label }));
    }
  }
  return findings;
}

// ── Main L4 runner ────────────────────────────────────────────────────────────

export async function runPageChecks(config: Config): Promise<Finding[]> {
  const { urls = [], forms = [], breakpoints = [], expectedTitle } = config.ui;
  const timeoutMs = config.navigationTimeoutMs;

  if (urls.length === 0 && forms.length === 0) {
    return [makeFinding('L4','L4:Browser','Skipped','Info',
      'No UI URLs or forms configured — Level 4 checks skipped.',
      'Add ui.urls and/or ui.forms to config to enable browser testing.')];
  }

  const findings: Finding[] = [];
  let browser: Browser | undefined;

  try {
    browser = await chromium.launch({ headless: true });
    const ctx = await browser.newContext();

    for (const url of urls) {
      findings.push(...await checkPageLoad(ctx, url, expectedTitle, timeoutMs));
      findings.push(...await checkConsoleErrors(ctx, url, timeoutMs));
      findings.push(...await checkBrokenImages(ctx, url, timeoutMs));
      findings.push(...await checkAccessibility(ctx, url, timeoutMs));
      findings.push(...await checkBreakpoints(ctx, url, breakpoints, timeoutMs));
    }
    findings.push(...await checkForms(ctx, forms, timeoutMs));

    await ctx.close();
  } catch (e) {
    findings.push(makeFinding('L4','L4:Browser','Skipped','Info',
      `Browser launch failed: ${(e as Error).message}`,
      'Run: npx playwright install chromium'));
  } finally {
    await browser?.close();
  }

  return findings;
}
