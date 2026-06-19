/**
 * AI-assisted code review (Level AI).
 *
 * WHY AI IS NECESSARY HERE
 * ─────────────────────────
 * Rule-based approaches can detect patterns (secrets, missing files, broken URLs)
 * but they cannot reason about intent, design quality, or cross-cutting concerns.
 * Examples that require an LLM:
 *
 *   - "Is this TODO a known acceptable gap, or a forgotten security workaround?"
 *   - "Does this code smell suggest a deeper architectural problem?"
 *   - "Are these FIXME markers concentrated in a critical subsystem?"
 *   - "Does the overall code structure suggest maintainability risk?"
 *
 * A regex can count FIXMEs. It cannot judge whether they represent acceptable
 * tech debt or an imminent production risk. An LLM can.
 *
 * FALLBACK MODE
 * ─────────────
 * When AI_API_KEY is not set, the heuristic analyser runs instead:
 *   - Counts TODO / FIXME / HACK markers across source files
 *   - Reports file-level concentrations
 *   - Warns if the count exceeds a threshold
 *
 * This means the AI level always produces findings — the quality just improves
 * when an API key is available.
 *
 * COST WARNING
 * ─────────────
 * ⚠️  This feature uses the Anthropic API (claude-haiku model).
 * Estimated cost: < $0.01 per scan for typical projects (≤10 files, ≤120 lines each).
 * Set AI_API_KEY=your-key in .env. Without it, the heuristic fallback runs silently.
 */

import fs            from 'fs';
import path          from 'path';
import Anthropic      from '@anthropic-ai/sdk';
import { glob }       from 'glob';
import { Finding, makeFinding } from '../../core/types.js';
import { Config }     from '../../config/schema.js';

const MARKER_REGEX = /\b(TODO|FIXME|HACK|XXX|TEMP|BUG)\b/gi;
const SCAN_EXTS    = new Set(['.ts','.tsx','.js','.jsx','.py','.java','.go','.dart']);
const IGNORE_DIRS  = ['node_modules','.git','dist','build','.dart_tool'];

// ── Heuristic fallback ────────────────────────────────────────────────────────

interface MarkerResult {
  file:    string;
  markers: string[];
  count:   number;
}

async function collectMarkers(
  targetDir: string,
  maxFiles:  number,
): Promise<MarkerResult[]> {
  const ignoreGlobs = IGNORE_DIRS.map(d => `**/${d}/**`);
  const allFiles = await glob('**/*', {
    cwd: targetDir, absolute: true, nodir: true, ignore: ignoreGlobs,
  });
  const files = allFiles
    .filter(f => SCAN_EXTS.has(path.extname(f).toLowerCase()))
    .slice(0, maxFiles);

  const results: MarkerResult[] = [];
  for (const file of files) {
    try {
      const content = fs.readFileSync(file, 'utf-8');
      const markers = content.match(MARKER_REGEX) ?? [];
      if (markers.length > 0) {
        results.push({ file: path.relative(targetDir, file), markers, count: markers.length });
      }
    } catch { /* skip */ }
  }
  return results;
}

function heuristicAnalysis(results: MarkerResult[]): Finding[] {
  const total = results.reduce((sum, r) => sum + r.count, 0);

  if (total === 0) {
    return [makeFinding('AI','AI:Heuristic','Pass','Info',
      'No TODO/FIXME/HACK markers found in scanned source files.',
      'Set AI_API_KEY in .env to enable deeper LLM-based code review.')];
  }

  const topFiles = [...results]
    .sort((a, b) => b.count - a.count)
    .slice(0, 3)
    .map(r => `${r.file} (${r.count})`)
    .join(', ');

  const severity = total > 20 ? 'High' : total > 5 ? 'Medium' : 'Low';
  const status   = total > 20 ? 'Fail' : 'Warn';

  return [makeFinding('AI','AI:Heuristic', status, severity,
    `Found ${total} TODO/FIXME/HACK marker(s) across ${results.length} file(s). ` +
    `Highest concentrations: ${topFiles}.`,
    'Review and resolve outstanding markers, especially FIXME and HACK. ' +
    'Set AI_API_KEY in .env for deeper AI-assisted code review.',
    { totalMarkers: total, filesAffected: results.length, topFiles: results.slice(0,5) })];
}

// ── LLM analysis ──────────────────────────────────────────────────────────────

function buildPrompt(snippets: { file: string; lines: string }[]): string {
  const code = snippets
    .map(s => `\`\`\`\n// FILE: ${s.file}\n${s.lines}\n\`\`\``)
    .join('\n\n');

  return `You are a senior software engineer performing a code quality review.
Analyse the following source file excerpts and identify:
1. Code smells (unclear intent, overly complex logic, magic numbers, deep nesting)
2. Maintenance risks (concentrations of TODO/FIXME/HACK, commented-out code)
3. Architectural concerns (tight coupling, missing error handling patterns)

For each issue found, respond with a JSON array of objects in this exact format:
[
  {
    "severity": "Critical|High|Medium|Low|Info",
    "finding": "Short description of what was observed",
    "recommendation": "Concrete actionable next step"
  }
]

If no meaningful issues are found, respond with an empty array: []

Source files to review:
${code}`;
}

async function llmAnalysis(
  targetDir:      string,
  maxFiles:       number,
  maxLinesPerFile:number,
): Promise<Finding[]> {
  const apiKey = process.env['AI_API_KEY'] ?? process.env['ANTHROPIC_API_KEY'];
  if (!apiKey) return []; // caller will use heuristic instead

  const ignoreGlobs = IGNORE_DIRS.map(d => `**/${d}/**`);
  const allFiles = await glob('**/*', {
    cwd: targetDir, absolute: true, nodir: true, ignore: ignoreGlobs,
  });
  const srcFiles = allFiles
    .filter(f => SCAN_EXTS.has(path.extname(f).toLowerCase()))
    .slice(0, maxFiles);

  if (srcFiles.length === 0) {
    return [makeFinding('AI','AI:LLM','Skipped','Info',
      'No source files found to send to AI review.', '')];
  }

  const snippets = srcFiles.map(f => ({
    file:  path.relative(targetDir, f),
    lines: fs.readFileSync(f, 'utf-8').split('\n').slice(0, maxLinesPerFile).join('\n'),
  }));

  const client = new Anthropic({ apiKey });

  let raw: string;
  try {
    const msg = await client.messages.create({
      model:      'claude-haiku-4-5-20251001',
      max_tokens: 1024,
      messages:   [{ role: 'user', content: buildPrompt(snippets) }],
    });
    raw = msg.content[0].type === 'text' ? msg.content[0].text : '[]';
  } catch (e) {
    return [makeFinding('AI','AI:LLM','Warn','Info',
      `AI review failed: ${(e as Error).message} — falling back to heuristic analysis.`,
      'Check your AI_API_KEY and network connectivity.')];
  }

  let issues: { severity: string; finding: string; recommendation: string }[];
  try {
    const jsonMatch = raw.match(/\[[\s\S]*\]/);
    issues = jsonMatch ? JSON.parse(jsonMatch[0]) : [];
  } catch {
    issues = [];
  }

  if (issues.length === 0) {
    return [makeFinding('AI','AI:LLM','Pass','Info',
      `AI review of ${srcFiles.length} file(s) found no significant code quality issues.`,
      '', { filesReviewed: srcFiles.length })];
  }

  return issues.map(issue =>
    makeFinding(
      'AI', 'AI:LLM',
      issue.severity === 'Critical' || issue.severity === 'High' ? 'Fail' : 'Warn',
      issue.severity as Finding['severity'],
      issue.finding,
      issue.recommendation,
      { filesReviewed: srcFiles.length },
    )
  );
}

// ── Public runner ─────────────────────────────────────────────────────────────

export async function runAI(config: Config, targetDir: string): Promise<Finding[]> {
  if (!config.ai.enabled) {
    return [makeFinding('AI','AI:LLM','Skipped','Info',
      'AI-assisted code review disabled in config (ai.enabled: false).',
      'Set ai.enabled: true and AI_API_KEY in .env to enable.')];
  }

  const apiKey = process.env['AI_API_KEY'] ?? process.env['ANTHROPIC_API_KEY'];

  if (apiKey) {
    const findings = await llmAnalysis(targetDir, config.ai.maxFiles, config.ai.maxLinesPerFile);
    // If LLM returned actual results, use them; otherwise fall through to heuristic
    if (findings.some(f => f.analyser === 'AI:LLM' && f.status !== 'Warn')) return findings;
  }

  // Heuristic fallback
  const markers = await collectMarkers(targetDir, config.ai.maxFiles);
  const findings = heuristicAnalysis(markers);

  if (!apiKey) {
    findings.push(makeFinding('AI','AI:LLM','Skipped','Info',
      'AI_API_KEY not set — running heuristic fallback only.',
      '⚠️  Set AI_API_KEY in .env to enable LLM-based code review (Anthropic claude-haiku, < $0.01/scan).'));
  }

  return findings;
}
