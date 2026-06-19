import fs   from 'fs';
import path from 'path';

export type Stack =
  | 'typescript' | 'node'
  | 'python' | 'java' | 'go'
  | 'flutter' | 'unknown';

export interface StackProfile {
  name:            string;
  manifestFiles:   string[];
  lockFiles:       string[];
  lintConfigFiles: string[];
}

export interface StackResult {
  primary:  Stack;
  detected: Stack[];
  label:    string;
  profile:  StackProfile;
}

export const STACK_PROFILES: Record<Stack, StackProfile> = {
  typescript: {
    name:            'Node.js / TypeScript',
    manifestFiles:   ['package.json'],
    lockFiles:       ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'],
    lintConfigFiles: [
      '.eslintrc', '.eslintrc.js', '.eslintrc.cjs',
      '.eslintrc.json', 'eslint.config.js', 'eslint.config.mjs', 'eslint.config.ts',
    ],
  },
  node: {
    name:            'Node.js / JavaScript',
    manifestFiles:   ['package.json'],
    lockFiles:       ['package-lock.json', 'yarn.lock', 'pnpm-lock.yaml'],
    lintConfigFiles: ['.eslintrc', '.eslintrc.js', '.eslintrc.json', 'eslint.config.js'],
  },
  python: {
    name:            'Python',
    manifestFiles:   ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py'],
    lockFiles:       ['poetry.lock', 'Pipfile.lock'],
    lintConfigFiles: ['.flake8', 'ruff.toml', '.pylintrc', 'setup.cfg', 'pyproject.toml'],
  },
  java: {
    name:            'Java',
    manifestFiles:   ['pom.xml', 'build.gradle', 'build.gradle.kts'],
    lockFiles:       ['gradle.lockfile'],
    lintConfigFiles: ['checkstyle.xml', '.checkstyle'],
  },
  go: {
    name:            'Go',
    manifestFiles:   ['go.mod'],
    lockFiles:       ['go.sum'],
    lintConfigFiles: ['.golangci.yml', '.golangci.yaml'],
  },
  flutter: {
    name:            'Flutter / Dart',
    manifestFiles:   ['pubspec.yaml'],
    lockFiles:       ['pubspec.lock'],
    lintConfigFiles: ['analysis_options.yaml'],
  },
  unknown: {
    name:            'Unknown',
    manifestFiles:   [],
    lockFiles:       [],
    lintConfigFiles: [],
  },
};

/** Detection order — more specific stacks first. */
const DETECTION_ORDER: { stack: Stack; files: string[] }[] = [
  { stack: 'typescript', files: ['tsconfig.json'] },
  { stack: 'node',       files: ['package.json'] },
  { stack: 'flutter',    files: ['pubspec.yaml'] },
  { stack: 'python',     files: ['requirements.txt', 'pyproject.toml', 'Pipfile', 'setup.py'] },
  { stack: 'java',       files: ['pom.xml', 'build.gradle', 'build.gradle.kts'] },
  { stack: 'go',         files: ['go.mod'] },
];

function exists(dir: string, file: string): boolean {
  return fs.existsSync(path.join(dir, file));
}

export function detectStack(targetDir: string, override?: string): StackResult {
  if (override?.trim()) {
    const s = override.trim().toLowerCase() as Stack;
    const profile = STACK_PROFILES[s] ?? STACK_PROFILES.unknown;
    return { primary: s, detected: [s], label: profile.name, profile };
  }

  const detected: Stack[] = [];
  for (const { stack, files } of DETECTION_ORDER) {
    if (files.some(f => exists(targetDir, f))) {
      detected.push(stack);
    }
  }

  if (detected.length === 0) {
    return { primary: 'unknown', detected: [], label: 'Unknown', profile: STACK_PROFILES.unknown };
  }

  // typescript + node together → label as Node/TypeScript, primary = typescript
  const hasTs   = detected.includes('typescript');
  const primary = hasTs ? 'typescript' : detected[0];
  const profile = STACK_PROFILES[primary];

  const label =
    hasTs && detected.includes('node') ? 'Node.js / TypeScript' :
    detected.map(s => STACK_PROFILES[s].name).join(' + ');

  return { primary, detected, label, profile };
}
