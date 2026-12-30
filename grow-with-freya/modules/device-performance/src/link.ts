export interface PerfRequest {
  scenario: string;
  minutes: number;
  sessionId: string;
}

const DEFAULT_MINUTES = 5;
const LONGEST_MINUTES = 180;
const SESSION_ID = /^[A-Za-z0-9_-]{1,64}$/;

function settleMinutes(value: string | null): number {
  const minutes = Number(value);
  if (!Number.isFinite(minutes) || minutes <= 0) return DEFAULT_MINUTES;

  return Math.min(minutes, LONGEST_MINUTES);
}

export function parsePerfLink(link: string): PerfRequest | null {
  if (/^https?:/i.test(link) || !link.includes('?')) return null;

  const params = new URLSearchParams(link.slice(link.indexOf('?') + 1));
  const scenario = params.get('perf');
  const sessionId = params.get('perfId');
  if (!scenario || !sessionId || !SESSION_ID.test(sessionId)) return null;

  return { scenario, sessionId, minutes: settleMinutes(params.get('perfMinutes')) };
}
