import axios, { AxiosRequestConfig } from 'axios';
import { Finding, makeFinding }      from '../../core/types.js';
import { Endpoint, AuthConfig }      from '../../config/schema.js';

function buildAuthHeaders(auth?: AuthConfig): Record<string, string> {
  if (!auth) return {};
  switch (auth.type) {
    case 'bearer': return { Authorization: `Bearer ${auth.token ?? ''}` };
    case 'basic':  return { Authorization: `Basic ${Buffer.from(`${auth.key}:${auth.value}`).toString('base64')}` };
    case 'apikey': return { [auth.headerName ?? 'X-API-Key']: auth.value ?? '' };
    default:       return {};
  }
}

export async function checkEndpoints(
  baseUrl:     string,
  endpoints:   Endpoint[],
  auth?:       AuthConfig,
  timeoutMs?:  number,
): Promise<Finding[]> {
  if (endpoints.length === 0) {
    return [makeFinding('L3','L3:Endpoints','Skipped','Info',
      'No API endpoints configured for contract testing.',
      'Add api.endpoints entries to config to enable live contract checks.')];
  }

  const findings: Finding[] = [];
  const authHeaders = auth ? buildAuthHeaders(auth) : {};

  for (const ep of endpoints) {
    const url   = `${baseUrl.replace(/\/$/, '')}${ep.path}`;
    const start = Date.now();

    const reqConfig: AxiosRequestConfig = {
      method:          ep.method,
      url,
      timeout:         timeoutMs ?? 5_000,
      headers:         { ...authHeaders, ...(ep.sendAuth ? {} : {}), ...(ep.headers ?? {}) },
      data:            ep.body,
      validateStatus:  () => true, // handle status ourselves
    };

    try {
      const resp    = await axios(reqConfig);
      const latency = Date.now() - start;
      const ok      = resp.status === ep.expectedStatus;
      const slow    = ep.latencyThresholdMs ? latency > ep.latencyThresholdMs : false;

      if (!ok) {
        findings.push(makeFinding('L3','L3:Endpoints','Fail','High',
          `${ep.method} ${ep.path} returned HTTP ${resp.status} (expected ${ep.expectedStatus}).`,
          `Investigate why ${ep.path} is not returning the expected status code.`,
          { url, status: resp.status, expected: ep.expectedStatus, latencyMs: latency }));
      } else if (slow) {
        findings.push(makeFinding('L3','L3:Endpoints','Warn','Medium',
          `${ep.method} ${ep.path} responded in ${latency}ms (threshold: ${ep.latencyThresholdMs}ms).`,
          'Profile and optimise this endpoint — consider caching or query optimisation.',
          { url, latencyMs: latency, threshold: ep.latencyThresholdMs }));
      } else {
        findings.push(makeFinding('L3','L3:Endpoints','Pass','Info',
          `${ep.method} ${ep.path} — HTTP ${resp.status} in ${latency}ms.`,
          '', { url, status: resp.status, latencyMs: latency }));
      }
    } catch (e) {
      findings.push(makeFinding('L3','L3:Endpoints','Fail','High',
        `${ep.method} ${ep.path} — request failed: ${(e as Error).message}`,
        'Verify the service is running and the endpoint path is correct.',
        { url }));
    }
  }

  return findings;
}
