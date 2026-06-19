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

function toHtml(result: ScanResult): string {
  const { summary, findings } = result;

  const groupedRows = LEVEL_ORDER.map(lvl => {
    const group = findings.filter(f => f.level === lvl);
    if (!group.length) return '';
    const header = `<tr><td colspan="5" style="background:#1F497D;color:#fff;font-weight:700;padding:10px 14px;">${LEVEL_LABEL[lvl]}</td></tr>`;
    const rows = group.map(f => `
      <tr style="background:${STATUS_BG[f.status]}">
        <td style="color:${STATUS_COLOR[f.status]};font-weight:700;white-space:nowrap">${STATUS_EMOJI[f.status]} ${f.status}</td>
        <td><code style="font-size:11px">${f.analyser}</code></td>
        <td>${f.finding}</td>
        <td style="font-weight:700;white-space:nowrap">${f.severity}</td>
        <td style="font-size:12px">${f.recommendation || '—'}</td>
      </tr>`).join('');
    return header + rows;
  }).join('');

  const badgeHtml = (['Pass','Warn','Fail','Skipped'] as Status[])
    .map(s => `<div style="background:${STATUS_BG[s]};color:${STATUS_COLOR[s]};padding:8px 16px;border-radius:6px;font-weight:700;">${STATUS_EMOJI[s]} ${s}: ${summary.byStatus[s]}</div>`)
    .join('');

  const sevBadges = SEV_ORDER.filter(s => summary.bySeverity[s] > 0)
    .map(s => `<div style="background:#eee;color:#333;padding:8px 16px;border-radius:6px;font-weight:700;">${s}: ${summary.bySeverity[s]}</div>`)
    .join('');

  return `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>QA Scan Report</title>
<style>
  *, *::before, *::after { box-sizing: border-box; }
  body { font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif; margin: 0; padding: 24px; background: #f5f7fa; color: #222; font-size: 14px; }
  h1   { color: #1F497D; margin-bottom: 4px; }
  .meta { color: #888; font-size: 12px; margin-bottom: 16px; }
  .narrative { background: #EBF2FB; border-left: 4px solid #2E75B6; padding: 12px 16px; border-radius: 4px; margin-bottom: 20px; }
  .badges { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 24px; }
  table { width: 100%; border-collapse: collapse; background: #fff; border-radius: 8px; overflow: hidden; box-shadow: 0 1px 4px rgba(0,0,0,.08); }
  th { background: #1F497D; color: #fff; padding: 10px 14px; text-align: left; font-size: 12px; text-transform: uppercase; letter-spacing: .04em; }
  td { padding: 9px 14px; border-bottom: 1px solid #eee; vertical-align: top; }
  tr:last-child td { border-bottom: none; }
  code { font-family: monospace; font-size: 11px; background: #f0f4fa; padding: 2px 5px; border-radius: 3px; }
</style>
</head>
<body>
<h1>🔍 QA Scan Report</h1>
<div class="meta">Scanned: ${summary.scannedAt} &nbsp;·&nbsp; Target: <code>${summary.targetDir}</code> &nbsp;·&nbsp; Stack: ${summary.stack}</div>
<div class="narrative">${summary.narrative}</div>
<div class="badges">${badgeHtml}${sevBadges}</div>
<table>
  <thead><tr>
    <th>Status</th><th>Analyser</th><th>Finding</th><th>Severity</th><th>Recommendation</th>
  </tr></thead>
  <tbody>${groupedRows}</tbody>
</table>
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
