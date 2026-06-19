// ─── Domain types ────────────────────────────────────────────────────────────

export type Status   = 'Pass' | 'Warn' | 'Fail' | 'Skipped';
export type Severity = 'Critical' | 'High' | 'Medium' | 'Low' | 'Info';
export type Level    = 'L1' | 'L2' | 'L3' | 'L4' | 'AI';

export interface Finding {
  /** Overall result of this check. */
  status:          Status;
  /** Human-readable description of what was observed. */
  finding:         string;
  /** How important this finding is. */
  severity:        Severity;
  /** Concrete, actionable next step for an engineer. */
  recommendation:  string;
  /** Identifier of the specific analyser that produced this finding. */
  analyser:        string;
  /** Which analysis level this belongs to. */
  level:           Level;
  /** ISO timestamp of when the check ran. */
  timestamp:       string;
  /** Optional structured data (file path, line number, etc.). */
  metadata?:       Record<string, unknown>;
}

/** Convenience factory — ensures all required fields are always set. */
export function makeFinding(
  level:          Level,
  analyser:       string,
  status:         Status,
  severity:       Severity,
  finding:        string,
  recommendation: string,
  metadata?:      Record<string, unknown>,
): Finding {
  return {
    level, analyser, status, severity,
    finding, recommendation,
    timestamp: new Date().toISOString(),
    metadata,
  };
}

// ─── Report shape ─────────────────────────────────────────────────────────────

export interface ScanSummary {
  scannedAt:  string;
  targetDir:  string;
  stack:      string;
  byStatus:   Record<Status,   number>;
  bySeverity: Record<Severity, number>;
  byLevel:    Record<Level,    number>;
  narrative:  string;
}

export interface ScanResult {
  summary:  ScanSummary;
  findings: Finding[];
}
