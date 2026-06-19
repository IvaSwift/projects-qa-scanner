import fs   from 'fs';
import path from 'path';
import { Finding, makeFinding } from '../../core/types.js';
import { StackResult }          from './stack-detector.js';

const CI_FILES = [
  '.github/workflows',
  '.gitlab-ci.yml',
  '.circleci/config.yml',
  'Jenkinsfile',
  '.travis.yml',
  'azure-pipelines.yml',
  'bitbucket-pipelines.yml',
];

function exists(dir: string, file: string): boolean {
  return fs.existsSync(path.join(dir, file));
}

export function checkManifest(targetDir: string, stack: StackResult): Finding[] {
  const findings: Finding[] = [];
  const { profile } = stack;

  // Manifest files
  const hasManifest = profile.manifestFiles.some(f => exists(targetDir, f));
  findings.push(hasManifest
    ? makeFinding('L1','L1:Manifest','Pass','Info',
        `Dependency manifest found (${profile.manifestFiles.find(f => exists(targetDir, f))}).`,
        '')
    : makeFinding('L1','L1:Manifest','Warn','Medium',
        `No dependency manifest found. Expected one of: ${profile.manifestFiles.join(', ')}.`,
        'Add a manifest file to declare your project dependencies explicitly.'));

  // Lock files
  const hasLock = profile.lockFiles.some(f => exists(targetDir, f));
  findings.push(hasLock
    ? makeFinding('L1','L1:Lockfile','Pass','Info',
        `Lock file found — dependency versions are pinned (${profile.lockFiles.find(f => exists(targetDir, f))}).`,
        '')
    : makeFinding('L1','L1:Lockfile','Warn','Medium',
        `No lock file found. Expected one of: ${profile.lockFiles.join(', ')}.`,
        'Commit a lock file to ensure reproducible installs across environments.'));

  // .gitignore
  findings.push(exists(targetDir, '.gitignore')
    ? makeFinding('L1','L1:Gitignore','Pass','Info','.gitignore present.','')
    : makeFinding('L1','L1:Gitignore','Warn','Low',
        'No .gitignore found.',
        'Add a .gitignore appropriate for your stack to avoid committing build artefacts and secrets.'));

  // Lint config
  const hasLint = profile.lintConfigFiles.some(f => exists(targetDir, f));
  findings.push(hasLint
    ? makeFinding('L1','L1:Lint','Pass','Info',
        `Lint configuration found (${profile.lintConfigFiles.find(f => exists(targetDir, f))}).`,
        '')
    : makeFinding('L1','L1:Lint','Warn','Low',
        'No linter configuration found.',
        'Add a linter (ESLint, Ruff, Checkstyle, etc.) and enforce it in CI.'));

  // CI configuration
  const hasCI = CI_FILES.some(f => exists(targetDir, f));
  findings.push(hasCI
    ? makeFinding('L1','L1:CI','Pass','Info',
        `CI configuration found (${CI_FILES.find(f => exists(targetDir, f))}).`,
        '')
    : makeFinding('L1','L1:CI','Warn','Low',
        'No CI configuration found (.github/workflows, .gitlab-ci.yml, etc.).',
        'Add a CI pipeline that runs install, lint, and tests on every push and pull request.'));

  return findings;
}
