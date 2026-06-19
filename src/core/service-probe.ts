import axios from 'axios';

export type ServiceStatus = Record<string, boolean>;

/**
 * Probe each named service URL with a HEAD request (falls back to GET).
 * Never throws — unreachable services simply return false.
 */
export async function probeServices(
  services: Record<string, string>,
  timeoutMs = 5_000,
): Promise<ServiceStatus> {
  const results: ServiceStatus = {};

  await Promise.all(
    Object.entries(services).map(async ([name, url]) => {
      try {
        await axios.head(url, { timeout: timeoutMs });
        results[name] = true;
      } catch {
        try {
          await axios.get(url, { timeout: timeoutMs });
          results[name] = true;
        } catch {
          results[name] = false;
        }
      }
    })
  );

  return results;
}

/** Returns true if any service in the status map is reachable. */
export function anyServiceUp(status: ServiceStatus): boolean {
  return Object.values(status).some(Boolean);
}

/** Returns the first reachable service URL for a given name pattern. */
export function firstReachable(
  services: Record<string, string>,
  status:   ServiceStatus,
  nameHint: string,
): string | undefined {
  for (const [name, url] of Object.entries(services)) {
    if (status[name] && name.toLowerCase().includes(nameHint.toLowerCase())) {
      return url;
    }
  }
  // Fall back to any reachable service
  for (const [name, url] of Object.entries(services)) {
    if (status[name]) return url;
  }
  return undefined;
}
