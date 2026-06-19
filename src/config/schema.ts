import { z } from 'zod';

const ViewportSchema = z.object({
  width:  z.number().int().positive(),
  height: z.number().int().positive(),
  label:  z.string().optional(),
});

const FormConfigSchema = z.object({
  url:             z.string(),
  fields:          z.record(z.string()),
  submitSelector:  z.string(),
  successSelector: z.string(),
});

const EndpointSchema = z.object({
  path:               z.string(),
  method:             z.enum(['GET','POST','PUT','PATCH','DELETE','HEAD','OPTIONS']).default('GET'),
  expectedStatus:     z.number().int().default(200),
  latencyThresholdMs: z.number().int().positive().optional(),
  responseSchema:     z.record(z.unknown()).optional(),
  headers:            z.record(z.string()).optional(),
  body:               z.unknown().optional(),
  sendAuth:           z.boolean().default(false),
});

const AuthConfigSchema = z.object({
  type:  z.enum(['bearer', 'basic', 'apikey']),
  token: z.string().optional(),
  key:   z.string().optional(),
  value: z.string().optional(),
  headerName: z.string().optional(),
});

export const ConfigSchema = z.object({
  /** Absolute or relative path to the project being scanned. */
  targetDir:            z.string().default('./'),
  /** Output formats to write. */
  outputFormat:         z.array(z.enum(['html','json','markdown'])).default(['html','markdown']),
  /** Directory where reports are written. */
  outputDir:            z.string().default('./qa-report'),
  /** Override auto-detected stack (typescript | node | python | java | go | flutter). */
  stack:                z.string().optional(),
  /** Timeout for Playwright navigation and HTTP requests (ms). */
  navigationTimeoutMs:  z.number().int().positive().default(30_000),
  /** Named services to probe at startup, e.g. { "api": "http://localhost:3000" }. */
  services:             z.record(z.string()).default({}),

  security: z.object({
    /** Skip npm audit CVE check (e.g. in air-gapped environments). */
    skipCveCheck:        z.boolean().default(false),
    /** Additional regex patterns (as strings) for the secrets scanner. */
    extraSecretPatterns: z.array(z.string()).default([]),
    /** Endpoints to probe for auth enforcement (expects 401/403 without creds). */
    protectedEndpoints:  z.array(z.string()).default([]),
  }).default({}),

  api: z.object({
    /** Path to an OpenAPI/Swagger spec file (yaml or json). */
    openApiPath:         z.string().optional(),
    /** Authentication config for live API checks. */
    auth:                AuthConfigSchema.optional(),
    /** Explicit endpoint contracts to verify. */
    endpoints:           z.array(EndpointSchema).default([]),
    /** Default latency threshold for all endpoints (ms). */
    latencyThresholdMs:  z.number().int().positive().default(2_000),
  }).default({}),

  ui: z.object({
    /** URLs to load with Playwright. */
    urls:           z.array(z.string()).default([]),
    /** Optional expected page title substring. */
    expectedTitle:  z.string().optional(),
    /** Viewport breakpoints for responsive testing. */
    breakpoints:    z.array(ViewportSchema).default([
      { width: 1920, height: 1080, label: 'Desktop' },
      { width: 768,  height: 1024, label: 'Tablet'  },
      { width: 375,  height: 812,  label: 'Mobile'  },
    ]),
    /** Form submission flows to test. */
    forms:          z.array(FormConfigSchema).default([]),
  }).default({}),

  ai: z.object({
    /** Enable the AI-assisted code review check. Requires AI_API_KEY env var. */
    enabled:        z.boolean().default(true),
    /** Max source files to send to the LLM (keep costs predictable). */
    maxFiles:       z.number().int().positive().default(10),
    /** Max lines per file sent to the LLM. */
    maxLinesPerFile:z.number().int().positive().default(120),
  }).default({}),
});

export type Config     = z.infer<typeof ConfigSchema>;
export type Endpoint   = z.infer<typeof EndpointSchema>;
export type Viewport   = z.infer<typeof ViewportSchema>;
export type FormCfg    = z.infer<typeof FormConfigSchema>;
export type AuthConfig = z.infer<typeof AuthConfigSchema>;
