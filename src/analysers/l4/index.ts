import { Finding, makeFinding }   from '../../core/types.js';
import { Config }                 from '../../config/schema.js';
import { ServiceStatus, firstReachable } from '../../core/service-probe.js';
import { runPageChecks }          from './page-checker.js';

export async function runL4(
  config:        Config,
  serviceStatus: ServiceStatus,
): Promise<Finding[]> {
  const uiUrl = firstReachable(config.services, serviceStatus, 'ui')
             ?? firstReachable(config.services, serviceStatus, '');

  // If no URLs configured but a service is up, auto-add it
  if (config.ui.urls.length === 0 && uiUrl) {
    config.ui.urls = [uiUrl];
  }

  if (config.ui.urls.length === 0 && config.ui.forms.length === 0) {
    return [makeFinding('L4','L4:Browser','Skipped','Info',
      'No UI service reachable and no ui.urls configured — Level 4 checks skipped.',
      'Start the UI service and/or add ui.urls to config.')];
  }

  return runPageChecks(config);
}
