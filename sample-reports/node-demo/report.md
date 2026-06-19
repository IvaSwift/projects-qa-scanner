# QA Scan Report

**Scanned:** 2026-06-19T09:07:25.188Z
**Target:** `/tmp/work/qa-scanner-v2/demos/demo-project`
**Stack:** auto-detected

## Summary

Scan found 3 failure(s) and 5 warning(s) across 13 total checks. 3 Critical issue(s) require immediate attention. Review Fail findings before merging or deploying.

| Status | Count |
|--------|-------|
| ✅ Pass | 2 |
| ⚠️ Warn | 5 |
| ❌ Fail | 3 |
| ⏭️ Skipped | 3 |

| Severity | Count |
|----------|-------|
| Critical | 3 |
| High | 0 |
| Medium | 2 |
| Low | 3 |
| Info | 5 |

| Level | Checks |
|-------|--------|
| Code & Repository | 6 |
| Security | 6 |
| API / Backend | 0 |
| UI / Browser | 0 |
| AI Code Review | 1 |

---

## Findings by Level

### Code & Repository

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ✅ Pass | Info | `L1:Stack` | Detected stack: Node.js / JavaScript. | No action needed. |
| ✅ Pass | Info | `L1:Manifest` | Dependency manifest found (package.json). | — |
| ⚠️ Warn | Medium | `L1:Lockfile` | No lock file found. Expected one of: package-lock.json, yarn.lock, pnpm-lock.yaml. | Commit a lock file to ensure reproducible installs across environments. |
| ⚠️ Warn | Low | `L1:Gitignore` | No .gitignore found. | Add a .gitignore appropriate for your stack to avoid committing build artefacts and secrets. |
| ⚠️ Warn | Low | `L1:Lint` | No linter configuration found. | Add a linter (ESLint, Ruff, Checkstyle, etc.) and enforce it in CI. |
| ⚠️ Warn | Low | `L1:CI` | No CI configuration found (.github/workflows, .gitlab-ci.yml, etc.). | Add a CI pipeline that runs install, lint, and tests on every push and pull request. |

### Security

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ❌ Fail | Critical | `L2:Secrets` | API key assignment detected in src/config.ts (line 8). | Remove the secret immediately, rotate the credential, and load from environment variables or a secrets manager. |
| ❌ Fail | Critical | `L2:Secrets` | Hardcoded JWT secret detected in src/config.ts (line 6). | Remove the secret immediately, rotate the credential, and load from environment variables or a secrets manager. |
| ❌ Fail | Critical | `L2:Secrets` | Hardcoded password detected in src/config.ts (line 7). | Remove the secret immediately, rotate the credential, and load from environment variables or a secrets manager. |
| ⚠️ Warn | Medium | `L2:CVE` | No package-lock.json — npm audit requires a lock file. | Run npm install to generate one. |
| ⏭️ Skipped | Info | `L2:Headers` | No reachable service — security header checks skipped. | Start a service and add it under "services" in config to enable runtime security checks. |
| ⏭️ Skipped | Info | `L2:CORS` | No reachable service — CORS check skipped. | Start a service and add it under "services" in config to enable runtime security checks. |

### AI Code Review

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ⏭️ Skipped | Info | `AI:LLM` | AI-assisted code review disabled in config (ai.enabled: false). | Set ai.enabled: true and AI_API_KEY in .env to enable. |
