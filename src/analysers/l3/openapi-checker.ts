import fs   from 'fs';
import path from 'path';
import SwaggerParser from 'swagger-parser';
import { Finding, makeFinding } from '../../core/types.js';

const SPEC_CANDIDATES = [
  'openapi.yaml','openapi.yml','openapi.json',
  'swagger.yaml','swagger.yml','swagger.json',
  'docs/openapi.yaml','docs/swagger.yaml',
  'api/openapi.yaml','spec/openapi.yaml',
];

export async function checkOpenApi(
  targetDir:   string,
  openApiPath?: string,
): Promise<Finding[]> {
  const specPath = openApiPath
    ? path.resolve(targetDir, openApiPath)
    : SPEC_CANDIDATES.map(f => path.join(targetDir, f)).find(fs.existsSync);

  if (!specPath) {
    return [makeFinding('L3','L3:OpenAPI','Skipped','Info',
      'No OpenAPI/Swagger specification found. Checked: openapi.yaml, swagger.yaml, and common locations.',
      'Add an OpenAPI spec to document and validate your API surface.')];
  }

  try {
    const api = await SwaggerParser.validate(specPath) as { info?: { title?: string; version?: string }; paths?: Record<string,unknown> };
    const pathCount = Object.keys(api.paths ?? {}).length;
    return [makeFinding('L3','L3:OpenAPI','Pass','Info',
      `OpenAPI spec "${api.info?.title ?? path.basename(specPath)}" v${api.info?.version ?? '?'} is valid — ${pathCount} path(s) documented.`,
      '', { specPath, paths: pathCount })];
  } catch (e) {
    return [makeFinding('L3','L3:OpenAPI','Fail','Medium',
      `OpenAPI spec at ${path.relative(targetDir, specPath)} is invalid: ${(e as Error).message}`,
      'Fix the spec validation errors. Use https://editor.swagger.io to debug.',
      { specPath })];
  }
}

/** Static route scanning fallback when no live service is running. */
export function checkRoutesStatic(targetDir: string): Finding[] {
  const ROUTE_PATTERNS = [
    /app\.(get|post|put|patch|delete|options)\s*\(\s*['"`]([^'"`]+)['"`]/g,
    /router\.(get|post|put|patch|delete|options)\s*\(\s*['"`]([^'"`]+)['"`]/g,
    /@(Get|Post|Put|Patch|Delete)\s*\(\s*['"`]([^'"`]+)['"`]/g,     // NestJS decorators
  ];

  const findings: Finding[] = [];
  const routes:   string[]  = [];

  function scanDir(dir: string) {
    let entries: import('fs').Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch { return; }

    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['node_modules','.git','dist','build'].includes(entry.name)) scanDir(full);
      } else if (/\.(ts|js|mjs)$/.test(entry.name)) {
        try {
          const content = fs.readFileSync(full, 'utf-8');
          for (const pattern of ROUTE_PATTERNS) {
            for (const match of content.matchAll(pattern)) {
              routes.push(`${match[1].toUpperCase()} ${match[2]}`);
            }
          }
        } catch { /* skip unreadable */ }
      }
    }
  }

  scanDir(targetDir);

  if (routes.length === 0) {
    findings.push(makeFinding('L3','L3:Routes','Skipped','Info',
      'No route definitions found via static scan (Express/NestJS pattern). Run with a live service for contract testing.',
      'Ensure route files are present or add api.endpoints to config for live testing.'));
  } else {
    findings.push(makeFinding('L3','L3:Routes','Pass','Info',
      `Static scan found ${routes.length} route definition(s): ${routes.slice(0, 5).join(', ')}${routes.length > 5 ? '…' : ''}.`,
      'Review that all routes have a corresponding OpenAPI spec entry.',
      { routes }));
  }

  return findings;
}
