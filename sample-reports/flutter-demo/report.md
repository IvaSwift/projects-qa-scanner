# QA Scan Report

**Scanned:** 2026-06-19T09:07:30.048Z
**Target:** `/tmp/work/qa-scanner-v2/demos/demo-project-flutter`
**Stack:** auto-detected

## Summary

Scan found 1 failure(s) and 2 warning(s) across 11 total checks. 1 Critical issue(s) require immediate attention. Review Fail findings before merging or deploying.

| Status | Count |
|--------|-------|
| ✅ Pass | 4 |
| ⚠️ Warn | 2 |
| ❌ Fail | 1 |
| ⏭️ Skipped | 4 |

| Severity | Count |
|----------|-------|
| Critical | 1 |
| High | 0 |
| Medium | 1 |
| Low | 1 |
| Info | 8 |

| Level | Checks |
|-------|--------|
| Code & Repository | 6 |
| Security | 4 |
| API / Backend | 0 |
| UI / Browser | 0 |
| AI Code Review | 1 |

---

## Findings by Level

### Code & Repository

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ✅ Pass | Info | `L1:Stack` | Detected stack: Flutter / Dart. | No action needed. |
| ✅ Pass | Info | `L1:Manifest` | Dependency manifest found (pubspec.yaml). | — |
| ⚠️ Warn | Medium | `L1:Lockfile` | No lock file found. Expected one of: pubspec.lock. | Commit a lock file to ensure reproducible installs across environments. |
| ✅ Pass | Info | `L1:Gitignore` | .gitignore present. | — |
| ✅ Pass | Info | `L1:Lint` | Lint configuration found (analysis_options.yaml). | — |
| ⚠️ Warn | Low | `L1:CI` | No CI configuration found (.github/workflows, .gitlab-ci.yml, etc.). | Add a CI pipeline that runs install, lint, and tests on every push and pull request. |

### Security

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ❌ Fail | Critical | `L2:Secrets` | API key assignment detected in lib/config.dart (line 5). | Remove the secret immediately, rotate the credential, and load from environment variables or a secrets manager. |
| ⏭️ Skipped | Info | `L2:CVE` | Dependency audit not yet supported for stack "flutter" — only Node/TypeScript via npm audit. | Run an ecosystem-appropriate tool manually: pip-audit (Python), govulncheck (Go), OWASP dependency-check (Java). |
| ⏭️ Skipped | Info | `L2:Headers` | No reachable service — security header checks skipped. | Start a service and add it under "services" in config to enable runtime security checks. |
| ⏭️ Skipped | Info | `L2:CORS` | No reachable service — CORS check skipped. | Start a service and add it under "services" in config to enable runtime security checks. |

### AI Code Review

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ⏭️ Skipped | Info | `AI:LLM` | AI-assisted code review disabled in config (ai.enabled: false). | Set ai.enabled: true and AI_API_KEY in .env to enable. |
