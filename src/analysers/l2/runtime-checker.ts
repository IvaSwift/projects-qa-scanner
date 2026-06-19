import axios from 'axios';
import { Finding, makeFinding } from '../../core/types.js';

const REQUIRED_HEADERS: { header: string; description: string }[] = [
  { header: 'content-security-policy',     description: 'Content-Security-Policy (XSS protection)' },
  { header: 'x-frame-options',             description: 'X-Frame-Options (clickjacking protection)' },
  { header: 'x-content-type-options',      description: 'X-Content-Type-Options (MIME sniffing)' },
  { header: 'strict-transport-security',   description: 'Strict-Transport-Security / HSTS' },
  { header: 'referrer-policy',             description: 'Referrer-Policy' },
];

export async function checkSecurityHeaders(
  baseUrl:  string,
  timeout:  number,
): Promise<Finding[]> {
  const findings: Finding[] = [];

  let headers: Record<string, string>;
  try {
    const resp = await axios.get(baseUrl, { timeout });
    headers = Object.fromEntries(
      Object.entries(resp.headers as Record<string, unknown>)
        .map(([k, v]) => [k.toLowerCase(), String(v)])
    );
  } catch (e) {
    return [makeFinding('L2','L2:Headers','Skipped','Info',
      `Security header check skipped — could not reach ${baseUrl}: ${(e as Error).message}`,
      'Ensure the service is running before re-scanning.')];
  }

  for (const { header, description } of REQUIRED_HEADERS) {
    findings.push(headers[header]
      ? makeFinding('L2','L2:Headers','Pass','Info',
          `Security header present: ${description}.`, '')
      : makeFinding('L2','L2:Headers','Warn','Medium',
          `Missing security header: ${description}.`,
          `Add the ${header} response header to all HTTP responses.`,
          { header }));
  }

  return findings;
}

export async function checkCors(
  baseUrl:  string,
  timeout:  number,
): Promise<Finding[]> {
  try {
    const resp = await axios.options(baseUrl, {
      timeout,
      headers: { Origin: 'https://evil.example.com' },
    });
    const acao = (resp.headers as Record<string,string>)['access-control-allow-origin'] ?? '';

    if (acao === '*') {
      return [makeFinding('L2','L2:CORS','Warn','Medium',
        `CORS wildcard detected: Access-Control-Allow-Origin: * on ${baseUrl}.`,
        'Restrict CORS to known origins. Wildcard is acceptable only for fully public, read-only APIs.')];
    }
    if (acao === 'https://evil.example.com') {
      return [makeFinding('L2','L2:CORS','Fail','High',
        `CORS origin reflection detected: ${baseUrl} echoes arbitrary Origin headers.`,
        'Validate the Origin header against a strict allowlist before reflecting it.')];
    }
    return [makeFinding('L2','L2:CORS','Pass','Info',
      `CORS policy appears correctly restricted on ${baseUrl}.`, '')];
  } catch {
    return [makeFinding('L2','L2:CORS','Skipped','Info',
      `CORS check skipped — OPTIONS request to ${baseUrl} failed.`,
      'Ensure the service is running and OPTIONS requests are not blocked.')];
  }
}
