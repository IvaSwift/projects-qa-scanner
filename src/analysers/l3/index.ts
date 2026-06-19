import { Finding, makeFinding }   from '../../core/types.js';
import { Config }                 from '../../config/schema.js';
import { ServiceStatus, firstReachable } from '../../core/service-probe.js';
import { checkEndpoints }         from './endpoint-checker.js';
import { checkOpenApi, checkRoutesStatic } from './openapi-checker.js';

export async function runL3(
  config:        Config,
  targetDir:     string,
  serviceStatus: ServiceStatus,
): Promise<Finding[]> {
  const findings: Finding[] = [];

  const baseUrl = firstReachable(config.services, serviceStatus, 'api')
               ?? firstReachable(config.services, serviceStatus, '');

  if (baseUrl) {
    // Live: configured endpoint contracts
    findings.push(...await checkEndpoints(
      baseUrl,
      config.api.endpoints,
      config.api.auth,
      config.navigationTimeoutMs,
    ));
  } else {
    findings.push(makeFinding('L3','L3:Endpoints','Skipped','Info',
      'No reachable API service — live endpoint contract checks skipped.',
      'Start your service and add it to config.services to enable live API checks.'));
  }

  // OpenAPI spec validation (static — always runs)
  findings.push(...await checkOpenApi(targetDir, config.api.openApiPath));

  // Static route scan (fallback when no spec + no live service)
  if (!baseUrl) {
    findings.push(...checkRoutesStatic(targetDir));
  }

  return findings;
}
