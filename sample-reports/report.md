# QA Scan Report

**Scanned:** 2026-06-19T09:03:28.418Z
**Target:** `/tmp/work/qa-scanner-v2/demos/demo-project`
**Stack:** auto-detected

## Summary

Scan found 3 failure(s) and 5 warning(s) across 18 total checks. 3 Critical issue(s) require immediate attention. Review Fail findings before merging or deploying.

| Status | Count |
|--------|-------|
| ✅ Pass | 3 |
| ⚠️ Warn | 5 |
| ❌ Fail | 3 |
| ⏭️ Skipped | 7 |

| Severity | Count |
|----------|-------|
| Critical | 3 |
| High | 0 |
| Medium | 2 |
| Low | 3 |
| Info | 10 |

| Level | Checks |
|-------|--------|
| Code & Repository | 6 |
| Security | 6 |
| API / Backend | 3 |
| UI / Browser | 1 |
| AI Code Review | 2 |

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
| ⏭️ Skipped | Info | `L2:CVE` | CVE check skipped via configuration (security.skipCveCheck: true). | Enable before deploying to production. |
| ⏭️ Skipped | Info | `L2:Headers` | No reachable service — security header checks skipped. | Start a service and add it under "services" in config to enable runtime security checks. |
| ⏭️ Skipped | Info | `L2:CORS` | No reachable service — CORS check skipped. | Start a service and add it under "services" in config to enable runtime security checks. |

### API / Backend

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ⏭️ Skipped | Info | `L3:Endpoints` | No reachable API service — live endpoint contract checks skipped. | Start your service and add it to config.services to enable live API checks. |
| ⏭️ Skipped | Info | `L3:OpenAPI` | No OpenAPI/Swagger specification found (checked openapi.yaml, swagger.yaml, and 8 common locations). | Add an OpenAPI spec to document and validate your API surface. |
| ✅ Pass | Info | `L3:Routes` | Static scan found 5 route(s): GET /health, GET /health, GET /api/users, POST /api/users, GET /admin. | Ensure all routes have a corresponding OpenAPI entry. |

### UI / Browser

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ⏭️ Skipped | Info | `L4:Browser` | No UI service reachable and no ui.urls configured — Level 4 checks skipped. | Start the UI service and/or add ui.urls to config. |

### AI Code Review

| Status | Severity | Analyser | Finding | Recommendation |
|--------|----------|----------|---------|----------------|
| ⚠️ Warn | Medium | `AI:Heuristic` | Found 15 TODO/FIXME/HACK marker(s) across 3 file(s). Highest concentrations: src/routes.ts (9), server.js (4), src/config.ts (2). | Review and resolve outstanding markers, especially FIXME and HACK. Set AI_API_KEY in .env for deeper AI-assisted code review. |
| ⏭️ Skipped | Info | `AI:LLM` | AI_API_KEY not set — running heuristic fallback only. | ⚠️  Set AI_API_KEY in .env to enable LLM-based code review (Anthropic claude-haiku, < $0.01/scan). |
