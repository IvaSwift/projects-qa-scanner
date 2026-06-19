import fs   from 'fs';
import path from 'path';
import {
  ScanResult, ScanSummary, Finding,
  Status, Severity, Level,
} from '../core/types.js';

// ── Constants ─────────────────────────────────────────────────────────────────

const STATUS_EMOJI: Record<Status,   string> = { Pass:'✅', Warn:'⚠️', Fail:'❌', Skipped:'⏭️' };
const SEV_ORDER:    Severity[]               = ['Critical','High','Medium','Low','Info'];
const LEVEL_ORDER:  Level[]                  = ['L1','L2','L3','L4','AI'];

const LEVEL_LABEL: Record<Level, string> = {
  L1: 'Code & Repository',
  L2: 'Security',
  L3: 'API / Backend',
  L4: 'UI / Browser',
  AI: 'AI Code Review',
};

const STATUS_COLOR: Record<Status, string> = {
  Pass:'#375623', Warn:'#7D6608', Fail:'#C00000', Skipped:'#555555',
};
const STATUS_BG: Record<Status, string> = {
  Pass:'#D5E8D4', Warn:'#FEF9E7', Fail:'#F8CECC', Skipped:'#F2F2F2',
};

// ── Summary builder ───────────────────────────────────────────────────────────

function buildSummary(findings: Finding[], targetDir: string, stack: string): ScanSummary {
  const byStatus:   Record<Status,   number> = { Pass:0, Warn:0, Fail:0, Skipped:0 };
  const bySeverity: Record<Severity, number> = { Critical:0, High:0, Medium:0, Low:0, Info:0 };
  const byLevel:    Record<Level,    number> = { L1:0, L2:0, L3:0, L4:0, AI:0 };

  for (const f of findings) {
    byStatus[f.status]++;
    bySeverity[f.severity]++;
    byLevel[f.level]++;
  }

  const fails = byStatus.Fail + byStatus.Warn;
  const narrative = fails === 0
    ? `All ${findings.length} checks passed. The project appears healthy across all scanned levels.`
    : `Scan found ${byStatus.Fail} failure(s) and ${byStatus.Warn} warning(s) across ${findings.length} total checks.` +
      (bySeverity.Critical > 0 ? ` ${bySeverity.Critical} Critical issue(s) require immediate attention.` : '') +
      ` Review Fail findings before merging or deploying.`;

  return {
    scannedAt: new Date().toISOString(),
    targetDir, stack,
    byStatus, bySeverity, byLevel,
    narrative,
  };
}

// ── JSON ──────────────────────────────────────────────────────────────────────

function toJson(result: ScanResult): string {
  return JSON.stringify(result, null, 2);
}

// ── Markdown ──────────────────────────────────────────────────────────────────

function toMarkdown(result: ScanResult): string {
  const { summary, findings } = result;
  const lines: string[] = [
    '# QA Scan Report',
    '',
    `**Scanned:** ${summary.scannedAt}`,
    `**Target:** \`${summary.targetDir}\``,
    `**Stack:** ${summary.stack}`,
    '',
    '## Summary',
    '',
    summary.narrative,
    '',
    '| Status | Count |',
    '|--------|-------|',
    ...(['Pass','Warn','Fail','Skipped'] as Status[])
      .map(s => `| ${STATUS_EMOJI[s]} ${s} | ${summary.byStatus[s]} |`),
    '',
    '| Severity | Count |',
    '|----------|-------|',
    ...SEV_ORDER.map(s => `| ${s} | ${summary.bySeverity[s]} |`),
    '',
    '| Level | Checks |',
    '|-------|--------|',
    ...LEVEL_ORDER.map(l => `| ${LEVEL_LABEL[l]} | ${summary.byLevel[l]} |`),
    '',
    '---',
    '',
    '## Findings by Level',
    '',
  ];

  const byLevel: Record<string, Finding[]> = {};
  for (const f of findings) (byLevel[f.level] ??= []).push(f);

  for (const lvl of LEVEL_ORDER) {
    const group = byLevel[lvl];
    if (!group?.length) continue;
    lines.push(`### ${LEVEL_LABEL[lvl]}`);
    lines.push('');
    lines.push('| Status | Severity | Analyser | Finding | Recommendation |');
    lines.push('|--------|----------|----------|---------|----------------|');
    for (const f of group) {
      lines.push(`| ${STATUS_EMOJI[f.status]} ${f.status} | ${f.severity} | \`${f.analyser}\` | ${f.finding} | ${f.recommendation || '—'} |`);
    }
    lines.push('');
  }

  return lines.join('\n');
}

// ── HTML ──────────────────────────────────────────────────────────────────────

function escapeHtml(s: string): string {
  return s.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
}

function toHtml(result: ScanResult): string {
  const { summary, findings } = result;

  // Levels that actually have findings (for nav links)
  const activeLevels = LEVEL_ORDER.filter(lvl => findings.some(f => f.level === lvl));

  // Nav: one clickable chip per active level
  const nav = activeLevels
    .map(lvl => `<a href="#level-${lvl}" class="nav-chip">${LEVEL_LABEL[lvl]}</a>`)
    .join('');

  // Sections: each level gets its own <section id="level-X"> with a table
  const sections = activeLevels.map(lvl => {
    const group = findings.filter(f => f.level === lvl);
    const rows = group.map(f => `
      <tr class="row-${f.status.toLowerCase()}">
        <td><span class="badge badge-${f.status.toLowerCase()}">${STATUS_EMOJI[f.status]} ${f.status}</span></td>
        <td><span class="badge badge-sev-${f.severity.toLowerCase()}">${f.severity}</span></td>
        <td><code>${escapeHtml(f.analyser)}</code></td>
        <td>${escapeHtml(f.finding)}</td>
        <td class="rec">${escapeHtml(f.recommendation || '—')}</td>
      </tr>`).join('');
    return `
    <section id="level-${lvl}">
      <h2>${LEVEL_LABEL[lvl]}</h2>
      <table>
        <thead><tr><th>Status</th><th>Severity</th><th>Analyser</th><th>Finding</th><th>Recommendation</th></tr></thead>
        <tbody>${rows}</tbody>
      </table>
    </section>`;
  }).join('');

  // Summary cards
  const statusCards = (['Pass','Warn','Fail','Skipped'] as Status[])
    .map(s => `<div class="card card-${s.toLowerCase()}"><div class="card-num">${summary.byStatus[s]}</div><div class="card-label">${s}</div></div>`)
    .join('');

  const sevCards = SEV_ORDER.filter(s => summary.bySeverity[s] > 0)
    .map(s => `<div class="card card-sev"><div class="card-num">${summary.bySeverity[s]}</div><div class="card-label">${s}</div></div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>QA Scan Report</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; background: #f5f7fa; color: #222; font-size: 14px; }
  .container { max-width: 1100px; margin: 0 auto; padding: 2rem 1.5rem 3rem; }
  h1 { color: #1F497D; margin: 0 0 4px; font-size: 1.75rem; }
  h2 { margin: 0 0 12px; font-size: 1.1rem; color: #1F497D; }
  .meta { color: #888; font-size: 12px; margin-bottom: 14px; }
  .narrative { background: #EBF2FB; border-left: 4px solid #2E75B6; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px; }

  /* Nav */
  nav.level-nav { display: flex; flex-wrap: wrap; gap: 8px; margin-bottom: 24px; }
  .nav-chip { text-decoration: none; color: #2E75B6; background: #fff; border: 1px solid #c8d8ec; border-radius: 20px; padding: 5px 14px; font-size: 13px; font-weight: 500; transition: background 0.15s; }
  .nav-chip:hover { background: #EBF2FB; }

  /* Summary cards */
  .cards { display: flex; flex-wrap: wrap; gap: 10px; margin-bottom: 28px; }
  .card { background: #fff; border: 1px solid #e0e0e0; border-radius: 8px; padding: 10px 18px; text-align: center; min-width: 80px; box-shadow: 0 1px 2px rgba(0,0,0,.05); }
  .card-num { font-size: 1.6rem; font-weight: 700; line-height: 1.2; }
  .card-label { font-size: 11px; text-transform: uppercase; letter-spacing: .05em; color: #777; margin-top: 2px; }
  .card-pass  .card-num { color: #1e7e34; }
  .card-warn  .card-num { color: #997404; }
  .card-fail  .card-num { color: #c0392b; }
  .card-skipped .card-num { color: #607d8b; }
  .card-sev .card-num { color: #333; }

  /* Sections */
  section { background: #fff; border: 1px solid #e0e0e0; border-radius: 10px; padding: 1.25rem 1.5rem; margin-bottom: 1.5rem; box-shadow: 0 1px 3px rgba(0,0,0,.06); scroll-margin-top: 16px; }

  /* Table */
  table { width: 100%; border-collapse: collapse; font-size: 13px; }
  th { background: #1F497D; color: #fff; padding: 9px 12px; text-align: left; font-size: 11px; text-transform: uppercase; letter-spacing: .04em; }
  td { padding: 8px 12px; border-bottom: 1px solid #f0f0f0; vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  .rec { font-size: 12px; color: #555; }

  /* Row accents */
  .row-fail td:first-child  { border-left: 3px solid #c0392b; }
  .row-warn td:first-child  { border-left: 3px solid #997404; }
  .row-pass td:first-child  { border-left: 3px solid #1e7e34; }
  .row-skipped td:first-child { border-left: 3px solid #b0bec5; }

  /* Badges */
  .badge { display: inline-block; padding: 2px 8px; border-radius: 4px; font-size: 11px; font-weight: 600; white-space: nowrap; }
  .badge-pass    { background: #e6f4ea; color: #1e7e34; }
  .badge-warn    { background: #fff8e1; color: #997404; }
  .badge-fail    { background: #fdecea; color: #c0392b; }
  .badge-skipped { background: #eceff1; color: #607d8b; }
  .badge-sev-critical { background: #c0392b; color: #fff; }
  .badge-sev-high     { background: #e67e22; color: #fff; }
  .badge-sev-medium   { background: #f1c40f; color: #333; }
  .badge-sev-low      { background: #d6eaf8; color: #2471a3; }
  .badge-sev-info     { background: #eceff1; color: #607d8b; }

  code { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; font-size: 11px; background: #f0f4fa; padding: 2px 5px; border-radius: 3px; }
  footer { color: #bbb; font-size: 11px; margin-top: 8px; }
</style>
</head>
<body>
<div class="container">
  <h1>🔍 QA Scan Report</h1>
  <div class="meta">Scanned: ${summary.scannedAt} &nbsp;·&nbsp; Target: <code>${escapeHtml(summary.targetDir)}</code> &nbsp;·&nbsp; Stack: ${escapeHtml(summary.stack)}</div>
  <div class="narrative">${escapeHtml(summary.narrative)}</div>

  <div class="cards">${statusCards}${sevCards}</div>

  <nav class="level-nav">${nav}</nav>

  ${sections}

  <footer>Generated by qa-scanner v2.0.0</footer>
</div>
</body></html>`;
}

// ── Writer ────────────────────────────────────────────────────────────────────

export function writeReport(
  findings:  Finding[],
  targetDir: string,
  stack:     string,
  outputDir: string,
  formats:   string[],
): ScanResult {
  const result: ScanResult = {
    summary:  buildSummary(findings, targetDir, stack),
    findings,
  };

  fs.mkdirSync(outputDir, { recursive: true });

  if (formats.includes('json'))     fs.writeFileSync(path.join(outputDir, 'report.json'),  toJson(result),     'utf-8');
  if (formats.includes('markdown')) fs.writeFileSync(path.join(outputDir, 'report.md'),    toMarkdown(result), 'utf-8');
  if (formats.includes('html'))     fs.writeFileSync(path.join(outputDir, 'report.html'),  toHtml(result),     'utf-8');

  return result;
}
