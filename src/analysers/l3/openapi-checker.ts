import fs   from 'fs';
import path from 'path';
import { Finding, makeFinding } from '../../core/types.js';

const SPEC_CANDIDATES = [
  'openapi.yaml','openapi.yml','openapi.json',
  'swagger.yaml','swagger.yml','swagger.json',
  'docs/openapi.yaml','docs/swagger.yaml',
  'api/openapi.yaml','spec/openapi.yaml',
];

// swagger-parser is CJS; cast away the type issue — runtime shape is { validate: fn }
// eslint-disable-next-line @typescript-eslint/no-require-imports, @typescript-eslint/no-explicit-any
const SwaggerParser = require('swagger-parser') as {
  validate: (p: string) => Promise<{
    info?: { title?: string; version?: string };
    paths?: Record<string, unknown>;
  }>;
};

export async function checkOpenApi(
  targetDir:    string,
  openApiPath?: string,
): Promise<Finding[]> {
  const specPath = openApiPath
    ? path.resolve(targetDir, openApiPath)
    : SPEC_CANDIDATES.map(f => path.join(targetDir, f)).find(fs.existsSync);

  if (!specPath) {
    return [makeFinding('L3','L3:OpenAPI','Skipped','Info',
      'No OpenAPI/Swagger spec found (checked openapi.yaml, swagger.yaml, and 8 common paths).',
      'Add an OpenAPI spec to document and validate your API surface.')];
  }

  try {
    const api = await SwaggerParser.validate(specPath);
    const pathCount = Object.keys(api.paths ?? {}).length;
    return [makeFinding('L3','L3:OpenAPI','Pass','Info',
      `OpenAPI spec "${api.info?.title ?? path.basename(specPath)}" v${api.info?.version ?? '?'} — ${pathCount} path(s) valid.`,
      '', { specPath, paths: pathCount })];
  } catch (e) {
    return [makeFinding('L3','L3:OpenAPI','Fail','Medium',
      `OpenAPI spec invalid: ${(e as Error).message}`,
      'Fix validation errors at https://editor.swagger.io', { specPath })];
  }
}

export function checkRoutesStatic(targetDir: string): Finding[] {
  const ROUTE_PATTERNS = [
    /app\.(get|post|put|patch|delete|options)\s*\(\s*['"`]([^'"`]+)['"`]/g,
    /router\.(get|post|put|patch|delete|options)\s*\(\s*['"`]([^'"`]+)['"`]/g,
    /@(Get|Post|Put|Patch|Delete)\s*\(\s*['"`]([^'"`]+)['"`]/g,
  ];
  const routes: string[] = [];

  function scanDir(dir: string) {
    let entries: fs.Dirent[];
    try { entries = fs.readdirSync(dir, { withFileTypes: true }); }
    catch { return; }
    for (const entry of entries) {
      const full = path.join(dir, entry.name);
      if (entry.isDirectory()) {
        if (!['node_modules','.git','dist','build'].includes(entry.name)) scanDir(full);
      } else if (/\.(ts|js|mjs)$/.test(entry.name)) {
        try {
          const content = fs.readFileSync(full, 'utf-8');
          for (const pat of ROUTE_PATTERNS)
            for (const m of content.matchAll(pat)) routes.push(`${m[1].toUpperCase()} ${m[2]}`);
        } catch { /* skip */ }
      }
    }
  }
  scanDir(targetDir);

  return routes.length === 0
    ? [makeFinding('L3','L3:Routes','Skipped','Info',
        'No route definitions found via static scan.',
        'Add api.endpoints to config for live contract testing.')]
    : [makeFinding('L3','L3:Routes','Pass','Info',
        `Static scan found ${routes.length} route(s): ${routes.slice(0,5).join(', ')}${routes.length > 5 ? '…' : ''}.`,
        'Ensure all routes have a corresponding OpenAPI entry.', { routes })];
}
