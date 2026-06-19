import { Finding, makeFinding } from '../../core/types.js';
import { Config }               from '../../config/schema.js';
import { detectStack }          from './stack-detector.js';
import { checkManifest }        from './manifest-checker.js';

export async function runL1(config: Config, targetDir: string): Promise<Finding[]> {
  const findings: Finding[] = [];

  // Stack detection
  const stack = detectStack(targetDir, config.stack);
  findings.push(makeFinding(
    'L1', 'L1:Stack', 'Pass', 'Info',
    `Detected stack: ${stack.label}${stack.detected.length > 1 ? ` (signals: ${stack.detected.join(', ')})` : ''}.`,
    'No action needed.',
    { primary: stack.primary, detected: stack.detected },
  ));

  // Manifest / lockfile / lint / CI / gitignore
  findings.push(...checkManifest(targetDir, stack));

  return findings;
}

// Re-export for use in other levels
export { detectStack } from './stack-detector.js';
