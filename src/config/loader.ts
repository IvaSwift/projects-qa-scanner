import fs   from 'fs';
import path from 'path';
import dotenv from 'dotenv';
import { ConfigSchema, Config } from './schema.js';

/**
 * Load configuration from a JSON file.
 *
 * - The config file path defaults to `qa-scanner.config.json` in cwd.
 * - A `.env` file in cwd is also loaded for secrets (AI_API_KEY, etc.).
 * - All values are validated and defaulted via Zod.
 */
export function loadConfig(configPath: string): Config {
  // Load .env silently (secrets, API keys)
  dotenv.config();

  if (!fs.existsSync(configPath)) {
    throw new Error(
      `Config file not found: ${configPath}\n` +
      `Copy qa-scanner.config.example.json → qa-scanner.config.json and edit it.`
    );
  }

  let raw: unknown;
  try {
    raw = JSON.parse(fs.readFileSync(configPath, 'utf-8'));
  } catch (e) {
    throw new Error(`Failed to parse config file: ${(e as Error).message}`);
  }

  const result = ConfigSchema.safeParse(raw);
  if (!result.success) {
    const issues = result.error.issues
      .map(i => `  • ${i.path.join('.')} — ${i.message}`)
      .join('\n');
    throw new Error(`Config validation failed:\n${issues}`);
  }

  // Resolve targetDir relative to config file location
  const cfg = result.data;
  cfg.targetDir = path.resolve(path.dirname(configPath), cfg.targetDir);
  cfg.outputDir = path.resolve(path.dirname(configPath), cfg.outputDir);

  return cfg;
}
