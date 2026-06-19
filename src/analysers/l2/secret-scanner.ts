import fs   from 'fs';
import path from 'path';
import { glob } from 'glob';
import { Finding, makeFinding } from '../../core/types.js';

interface SecretPattern {
  id:          string;
  label:       string;
  regex:       RegExp;
  /** Lines matching this are considered safe placeholder values, not real secrets. */
  placeholder: RegExp;
}

const BUILT_IN_PATTERNS: SecretPattern[] = [
  {
    id: 'aws-access-key', label: 'AWS Access Key ID',
    regex:       /AKIA[A-Z0-9]{16}/,
    placeholder: /AKIAIOSFODNN7EXAMPLE|AKIA_EXAMPLE|YOUR_AWS_KEY/i,
  },
  {
    id: 'private-key', label: 'Private key / PEM block',
    regex:       /-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----/,
    placeholder: /-----BEGIN EXAMPLE PRIVATE KEY-----/,
  },
  {
    id: 'generic-api-key', label: 'API key assignment',
    regex:       /(?:api[_-]?key|apikey)\s*[:=]\s*['"][A-Za-z0-9_.~\-]{16,}['"]/i,
    placeholder: /YOUR_API_KEY|<REPLACE|EXAMPLE|placeholder|changeme|xxxx/i,
  },
  {
    id: 'jwt-secret', label: 'Hardcoded JWT secret',
    regex:       /(?:jwt[_-]?secret|jwtSecret)\s*[:=]\s*['"][^'"]{8,}['"]/i,
    placeholder: /YOUR_JWT_SECRET|<REPLACE|EXAMPLE|changeme/i,
  },
  {
    id: 'generic-password', label: 'Hardcoded password',
    regex:       /(?:password|passwd|pwd)\s*[:=]\s*['"][^'"]{6,}['"]/i,
    placeholder: /YOUR_PASSWORD|<REPLACE|EXAMPLE|changeme|placeholder|admin123/i,
  },
];

const IGNORE_DIRS = new Set(['node_modules','.git','dist','build','.next','coverage','.dart_tool']);
const SCAN_EXTS   = new Set([
  '.ts','.tsx','.js','.jsx','.mjs','.cjs',
  '.py','.java','.go','.dart',
  '.env','.sh','.yaml','.yml','.json','.toml',
]);

export interface SecretFinding {
  file:      string;
  line:      number;
  patternId: string;
  label:     string;
}

export async function runSecretScanner(
  targetDir:     string,
  extraPatterns: string[] = [],
): Promise<Finding[]> {
  const patterns: SecretPattern[] = [...BUILT_IN_PATTERNS];

  for (const p of extraPatterns) {
    try {
      patterns.push({
        id: 'custom', label: 'Custom pattern',
        regex: new RegExp(p, 'i'),
        placeholder: /^$/, // never suppress custom patterns
      });
    } catch { /* invalid regex — skip */ }
  }

  const ignoreGlobs = [...IGNORE_DIRS].map(d => `**/${d}/**`);
  const allFiles = await glob('**/*', {
    cwd: targetDir, absolute: true, nodir: true, ignore: ignoreGlobs,
  });
  const files = allFiles.filter(f => {
    const ext  = path.extname(f).toLowerCase();
    const base = path.basename(f);
    return SCAN_EXTS.has(ext) || base.startsWith('.env');
  });

  const hits: SecretFinding[] = [];

  for (const file of files) {
    let content: string;
    try { content = fs.readFileSync(file, 'utf-8'); }
    catch { continue; }

    const lines = content.split('\n');
    const rel   = path.relative(targetDir, file);

    for (const pat of patterns) {
      for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        if (pat.regex.test(line) && !pat.placeholder.test(line)) {
          hits.push({ file: rel, line: i + 1, patternId: pat.id, label: pat.label });
        }
      }
    }
  }

  if (hits.length === 0) {
    return [makeFinding('L2','L2:Secrets','Pass','Info',
      `No secrets detected across ${files.length} source file(s) using ${patterns.length} pattern(s).`,
      'Note: this is a regex-based scan. Use a dedicated tool (gitleaks, trufflehog) for deeper scanning.')];
  }

  return hits.map(h =>
    makeFinding('L2','L2:Secrets','Fail','Critical',
      `${h.label} detected in ${h.file} (line ${h.line}).`,
      'Remove the secret immediately, rotate the credential, and load from environment variables or a secrets manager.',
      { file: h.file, line: h.line, patternId: h.patternId })
  );
}
