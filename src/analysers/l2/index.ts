import { Finding }            from '../../core/types.js';
import { Config }             from '../../config/schema.js';
import { ServiceStatus, firstReachable } from '../../core/service-probe.js';
import { detectStack }        from '../l1/stack-detector.js';
import { runSecretScanner }   from './secret-scanner.js';
import { runCveScanner }      from './cve-scanner.js';
import { checkSecurityHeaders, checkCors } from './runtime-checker.js';

export async function runL2(
  config:        Config,
  targetDir:     string,
  serviceStatus: ServiceStatus,
): Promise<Finding[]> {
  const findings: Finding[] = [];
  const stack = detectStack(targetDir, config.stack);

  // Static: secrets
  findings.push(...await runSecretScanner(targetDir, config.security.extraSecretPatterns));

  // Static: CVE / dependency audit
  findings.push(...runCveScanner(targetDir, stack.primary, config.security.skipCveCheck));

  // Runtime: security headers + CORS
  const baseUrl = firstReachable(config.services, serviceStatus, 'api')
               ?? firstReachable(config.services, serviceStatus, 'ui')
               ?? firstReachable(config.services, serviceStatus, '');

  if (baseUrl) {
    findings.push(...await checkSecurityHeaders(baseUrl, config.navigationTimeoutMs));
    findings.push(...await checkCors(baseUrl, config.navigationTimeoutMs));
  } else {
    const skippedNote = 'Start a service and add it under "services" in config to enable runtime security checks.';
    findings.push(
      { level:'L2', analyser:'L2:Headers', status:'Skipped', severity:'Info',
        finding:'No reachable service — security header checks skipped.',
        recommendation: skippedNote, timestamp: new Date().toISOString() },
      { level:'L2', analyser:'L2:CORS', status:'Skipped', severity:'Info',
        finding:'No reachable service — CORS check skipped.',
        recommendation: skippedNote, timestamp: new Date().toISOString() },
    );
  }

  return findings;
}
