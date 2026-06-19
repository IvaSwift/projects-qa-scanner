# QA Scanner v2

A TypeScript CLI that scans any local project and produces a structured quality report across four analysis levels plus an optional AI review. Designed for use as a pre-PR gate, a CI step, or a one-off audit.

```
node dist/cli.js --target ./my-project
```

---

## Quick Start

```bash
# 1. Install
git clone <repo> qa-scanner && cd qa-scanner
npm install

# 2. Build
npm run build

# 3. Scan a project
node dist/cli.js --target ./path/to/project

# 4. Or use a config file (recommended for teams)
node dist/cli.js --config qa-scan.config.json
```

**Try the included demos:**

```bash
# Node.js demo (intentional issues — secrets, missing lockfile, CORS)
node dist/cli.js --target ./demos/demo-project --no-l3 --no-l4

# Flutter demo (intentional issues — hardcoded API key, no CI)
node dist/cli.js --target ./demos/demo-project-flutter --no-l3 --no-l4
```

Sample output from both demos is in `sample-reports/`.

---

## Scanning Any Project

For a quick scan without live service checks:

```bash
node dist/cli.js --target /path/to/any-project --no-l3 --no-l4
```

For a full scan (requires services to be running):

```bash
cat > qa-scan.config.json << 'EOF'
{
  "targetDir": "/path/to/your-project",
  "outputFormat": ["html", "markdown"],
  "outputDir": "./reports",
  "services": [
    { "name": "api", "url": "http://localhost:3000" }
  ],
  "api": {
    "openApiPath": "openapi.yaml",
    "endpoints": [
      { "method": "GET", "path": "/health", "expectedStatus": 200 }
    ]
  },
  "ui": {
    "urls": ["http://localhost:3000"]
  },
  "ai": { "enabled": false }
}
EOF

node dist/cli.js --config qa-scan.config.json
```

---

## CLI Flags

| Flag | Description |
|------|-------------|
| `--target <dir>` | Directory to scan (overrides config) |
| `--config <file>` | Path to JSON config file |
| `--output <dir>` | Output directory for reports |
| `--format <fmt>` | `html`, `markdown`, or `json` (comma-separated) |
| `--no-l1` | Skip L1 (stack/repo checks) |
| `--no-l2` | Skip L2 (security checks) |
| `--no-l3` | Skip L3 (API checks — requires live services) |
| `--no-l4` | Skip L4 (UI checks — requires Playwright + live services) |
| `--no-ai` | Skip AI code review |
| `--quiet` | Suppress console output (still writes report files) |
| `--stack <name>` | Override stack detection |

---

## Analysis Levels

### L1 — Code & Repository

Static checks that don't require a running service.

- **Stack detection** — identifies typescript, node, python, java, go, or flutter from manifest files
- **Manifest** — presence of `package.json` / `pubspec.yaml` / `requirements.txt` / etc.
- **Lock file** — `package-lock.json`, `yarn.lock`, `pubspec.lock`, etc.
- **.gitignore** — presence and non-empty
- **Lint config** — `.eslintrc`, `analysis_options.yaml`, `golangci-lint`, etc.
- **CI config** — `.github/workflows`, `.gitlab-ci.yml`, `Jenkinsfile`, etc.

### L2 — Security

Static analysis + runtime header checks (runtime skipped if no service reachable).

- **Secret scanner** — 5 regex patterns: AWS keys, private key PEM blocks, API key assignments, JWT secrets, hardcoded passwords. Scans `.ts`, `.js`, `.py`, `.go`, `.java`, `.dart`, `.env`, `.json`, `.yml`. Skips `node_modules`, `dist`, `build`, `.git`. Placeholder-aware: patterns like `api_key = 'YOUR_KEY_HERE'` are ignored.
- **CVE audit** — `npm audit` for Node/TypeScript projects. Reports critical/high as Fail, moderate as Warn. Skipped for other stacks (see Known Gaps).
- **Security headers** — checks for `X-Content-Type-Options`, `X-Frame-Options`, `Strict-Transport-Security`, `Content-Security-Policy`, `Referrer-Policy`.
- **CORS** — flags wildcard `Access-Control-Allow-Origin: *` and reflect-request-origin patterns.

### L3 — API / Backend

Requires services to be running (or use `--no-l3` to skip).

- **OpenAPI validation** — validates spec with swagger-parser. Checks standard paths or uses `api.openApiPath` from config.
- **Static route scan** — finds `app.get(...)`, `router.post(...)`, `@Get(...)` (NestJS) patterns across all `.ts`/`.js` files.
- **Live endpoint checks** — fires real HTTP requests to each `api.endpoints` entry. Validates status code and latency against `latencyThresholdMs`. Supports bearer, basic, and API key auth.

### L4 — UI / Browser

Requires Playwright and a reachable UI URL. Install browsers once: `npx playwright install --with-deps chromium`.

- **Page load** — navigates to each configured URL, checks HTTP status and load time.
- **Console errors** — captures `console.error` calls during page load.
- **Broken images** — detects images with zero dimensions or failed network requests.
- **Accessibility** — runs axe-core via `@axe-core/playwright`. Maps violations to severity: critical/serious → Critical, moderate → Medium, minor → Low.
- **Form checks** — verifies forms have submit buttons and labelled inputs.
- **Responsive breakpoints** — loads each configured viewport and checks for horizontal overflow.

### AI — Code Review

Optional. Off by default. Requires `ANTHROPIC_API_KEY` env var.

```bash
export ANTHROPIC_API_KEY=sk-ant-...
```

Enable in config:

```json
{ "ai": { "enabled": true, "maxFiles": 20, "maxLinesPerFile": 300 } }
```

Sends a sample of source files to Claude (`claude-haiku-4-5-20251001`) for structured code quality review. The prompt requests severity-rated findings in JSON format.

**Fallback**: if the API key is absent or the call fails, falls back to a heuristic marker counter — counts TODO, FIXME, HACK, XXX, NOSONAR comments. 5+ markers → Warn, 10+ → Fail. The fallback is free and always available.

**Cost warning**: Haiku pricing. Scanning 20 files of 300 lines each costs roughly $0.002–0.01 per run. Control exposure with `maxFiles` and `maxLinesPerFile`.

---

## Configuration Reference

All fields are optional except `targetDir`:

```json
{
  "targetDir":           "./my-project",
  "outputFormat":        ["html", "markdown", "json"],
  "outputDir":           "./reports",
  "stack":               "typescript",
  "navigationTimeoutMs": 30000,

  "services": [
    { "name": "api",      "url": "http://localhost:3000" },
    { "name": "frontend", "url": "http://localhost:5173" }
  ],

  "security": {
    "skipCveCheck":        false,
    "extraSecretPatterns": ["MY_CUSTOM_SECRET_\\w+"],
    "protectedEndpoints":  ["/admin", "/internal"]
  },

  "api": {
    "openApiPath":        "openapi.yaml",
    "latencyThresholdMs": 500,
    "auth": { "type": "bearer", "token": "${API_TOKEN}" },
    "endpoints": [
      { "method": "GET",  "path": "/health", "expectedStatus": 200 },
      { "method": "POST", "path": "/users",  "expectedStatus": 201 }
    ]
  },

  "ui": {
    "urls":          ["http://localhost:5173"],
    "expectedTitle": "My App",
    "breakpoints": [
      { "name": "mobile",  "width": 375,  "height": 812 },
      { "name": "desktop", "width": 1440, "height": 900 }
    ],
    "forms": [{ "selector": "#login-form", "fillable": true }]
  },

  "ai": { "enabled": false, "maxFiles": 20, "maxLinesPerFile": 300 }
}
```

Auth values can reference env vars with `${VAR_NAME}` syntax — resolved from `.env` or the shell environment at scan time.

---

## Architecture

```
src/
├── cli.ts                    — Commander entry point; runs levels sequentially
├── config/
│   ├── schema.ts             — Zod schema for config validation
│   └── loader.ts             — JSON loader + .env resolver
├── core/
│   ├── types.ts              — Finding, ScanResult, makeFinding() factory
│   └── service-probe.ts      — probeServices(), firstReachable(), anyServiceUp()
├── analysers/
│   ├── l1/  stack-detector.ts, manifest-checker.ts
│   ├── l2/  secret-scanner.ts, cve-scanner.ts, runtime-checker.ts
│   ├── l3/  openapi-checker.ts, endpoint-checker.ts
│   ├── l4/  page-checker.ts
│   └── ai/  index.ts
└── report/
    └── index.ts              — buildSummary(), toHtml(), toMarkdown(), toJson()
```

**Design principles:**

- **Never throws** — every analyser wraps in try/catch and returns a `Skipped` finding on error. The CLI always produces a report.
- **`makeFinding()` factory** — enforces consistent Finding shape across all analysers.
- **Graceful degradation** — L3/L4 skip automatically when no service is reachable.
- **Placeholder-aware secrets** — patterns like `api_key = 'YOUR_KEY_HERE'` are whitelisted to avoid false positives in example configs.

---

## Supported Stacks

| Stack | Detected by | Lock file | Lint config |
|-------|-------------|-----------|-------------|
| TypeScript | `tsconfig.json` | `package-lock.json`, `yarn.lock`, `pnpm-lock.yaml` | `.eslintrc*`, `biome.json` |
| Node.js | `package.json` (no tsconfig) | same | same |
| Python | `requirements.txt`, `pyproject.toml` | `Pipfile.lock`, `poetry.lock` | `.flake8`, `pyproject.toml` |
| Java | `pom.xml`, `build.gradle` | `pom.xml` | `checkstyle.xml` |
| Go | `go.mod` | `go.sum` | `.golangci.yml` |
| Flutter | `pubspec.yaml` | `pubspec.lock` | `analysis_options.yaml` |

---

## Tests

```bash
npm test              # 29 Vitest tests
npm run test:watch    # watch mode
npm run test:coverage
```

Tests use `tmp` directories with synthetic fixtures — no network calls, no browser launch.

```
tests/
├── l1/  stack-detector.test.ts (8)    manifest-checker.test.ts (4)
├── l2/  secret-scanner.test.ts (6)    cve-scanner.test.ts (4)
├── l3/  openapi-checker.test.ts (5)   endpoint-checker.test.ts (2)
├── l4/  page-checker.test.ts (2)
└── ai/  ai-checker.test.ts (4)
```

---

## Known Gaps

Documented trade-offs, not oversights:

- **L2: CVE audit is Node-only.** Python (`pip-audit`), Java (OWASP Dependency-Check), and Go (`govulncheck`) return a `Skipped` finding with instructions to run manually.
- **L2: Secret scanner is regex-based.** Will miss secrets in unusual formats. Entropy-based tools like `trufflehog` or `gitleaks` catch more but produce more false positives — a different trade-off.
- **L3/L4 require live services.** If your stack doesn't expose HTTP (e.g. a CLI tool or library), use `--no-l3 --no-l4`.
- **L4 requires a Playwright browser.** Run `npx playwright install --with-deps chromium` once before using L4. CI environments need the same step.
- **AI level sends source code to Anthropic.** Review your organisation's data-handling policy before enabling on proprietary codebases.
- **No parallel execution.** Levels run sequentially. For large repos with many endpoints, L3 and L4 can be slow.

---

## Design Rationale

This repo combines the best parts of two earlier implementations:

**Brought from qa-scanner-repo (Repo A):**
- Granular commit history (one commit per feature)
- Demo projects with intentional issues across all levels
- Flutter/Dart stack support including `.dart` secret scanning
- AI component with Anthropic API + heuristic fallback

**Brought from projects_qa_scanner (Repo B):**
- Vitest as the test runner (faster, ESM-native, better DX than Jest)
- Richer Zod config schema with nested security/api/ui/ai sections
- Better code organisation (analysers by level, shared `makeFinding` factory)
- This README

---

## Commit Convention

Follows [Conventional Commits](https://www.conventionalcommits.org/):

```
feat(l1): stack detection + code/repo checks + Vitest tests (12 passing)
fix(l3): resolve swagger-parser CJS/ESM interop type error
chore(samples): add sample scan reports for node + flutter demos
```

Scopes: `l1`, `l2`, `l3`, `l4`, `ai`, `report`, `config`, `demos`, `samples`.
