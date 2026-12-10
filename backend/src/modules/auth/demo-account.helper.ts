import { createHash, timingSafeEqual } from "node:crypto";
import { AppError } from "../../utils/app-error";

const DEFAULT_DEMO_USER_EMAIL = "demo@nexora-demo.ai";
const PROTECTED_DEMO_USER_EMAILS = [
  "demo@nexora-demo.ai",
  "demo@nexora.ai",
] as const;
const DEMO_SESSION_PREFIX = "demo-sessions:v1:";
const MAX_DEMO_REFRESH_SESSIONS = 50;

export interface DemoRefreshSessionEntry {
  h: string;
  exp: number;
}

/**
 * Returns the primary configured demo user email address.
 */
export function getDemoUserEmail(): string {
  return (
    process.env.DEMO_USER_EMAIL?.trim().toLowerCase() ||
    DEFAULT_DEMO_USER_EMAIL
  );
}

/**
 * Returns all normalized email addresses protected as public demo accounts.
 * Always preserves protections for both demo@nexora-demo.ai and legacy demo@nexora.ai.
 */
export function getProtectedDemoUserEmails(): Set<string> {
  const emails = new Set<string>(PROTECTED_DEMO_USER_EMAILS);
  const configuredSingle = process.env.DEMO_USER_EMAIL?.trim().toLowerCase();
  if (configuredSingle) {
    emails.add(configuredSingle);
  }
  const configuredList = process.env.DEMO_USER_EMAILS;
  if (configuredList) {
    for (const entry of configuredList.split(",")) {
      const normalized = entry.trim().toLowerCase();
      if (normalized) {
        emails.add(normalized);
      }
    }
  }
  return emails;
}

/**
 * Returns true when the given email matches any protected public demo account.
 */
export function isDemoAccountEmail(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }

  return getProtectedDemoUserEmails().has(email.trim().toLowerCase());
}

/**
 * Throws a 403 AppError when a restricted mutation is attempted by a public demo account.
 */
export function assertNotDemoAccount(
  email: string | null | undefined,
  message: string
): void {
  if (isDemoAccountEmail(email)) {
    throw new AppError(message, 403);
  }
}

export function hashRefreshTokenValue(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

function constantTimeHashEquals(a: string, b: string): boolean {
  const aBuf = Buffer.from(a, "utf8");
  const bBuf = Buffer.from(b, "utf8");
  return aBuf.length === bBuf.length && timingSafeEqual(aBuf, bBuf);
}

export function parseDemoRefreshSessions(
  stored: string | null,
  now = Date.now()
): DemoRefreshSessionEntry[] {
  if (!stored || !stored.startsWith(DEMO_SESSION_PREFIX)) {
    return [];
  }

  try {
    const parsed = JSON.parse(stored.slice(DEMO_SESSION_PREFIX.length));
    if (!Array.isArray(parsed)) {
      return [];
    }
    return parsed.filter(
      (entry): entry is DemoRefreshSessionEntry =>
        Boolean(entry) &&
        typeof entry.h === "string" &&
        entry.h.length === 64 &&
        typeof entry.exp === "number" &&
        Number.isFinite(entry.exp) &&
        entry.exp > now
    );
  } catch {
    return [];
  }
}

export function serializeDemoRefreshSessions(
  entries: DemoRefreshSessionEntry[],
  now = Date.now()
): string {
  const active = entries
    .filter((entry) => entry.exp > now)
    .slice(-MAX_DEMO_REFRESH_SESSIONS);
  return `${DEMO_SESSION_PREFIX}${JSON.stringify(active)}`;
}

export function hasMatchingDemoRefreshSession(
  stored: string | null,
  incomingToken: string,
  now = Date.now()
): boolean {
  const incomingHash = hashRefreshTokenValue(incomingToken);
  const sessions = parseDemoRefreshSessions(stored, now);
  return sessions.some((entry) => constantTimeHashEquals(entry.h, incomingHash));
}

export function appendDemoRefreshSession(
  stored: string | null,
  newToken: string,
  expiresAtMs: number,
  now = Date.now()
): string {
  const sessions = parseDemoRefreshSessions(stored, now);
  sessions.push({ h: hashRefreshTokenValue(newToken), exp: expiresAtMs });
  return serializeDemoRefreshSessions(sessions, now);
}

export function rotateDemoRefreshSession(
  stored: string | null,
  oldToken: string,
  newToken: string,
  newExpiresAtMs: number,
  now = Date.now()
): string | null {
  const oldHash = hashRefreshTokenValue(oldToken);
  const sessions = parseDemoRefreshSessions(stored, now);
  const matchIndex = sessions.findIndex((entry) =>
    constantTimeHashEquals(entry.h, oldHash)
  );
  if (matchIndex === -1) {
    return null;
  }

  const nextSessions = sessions.filter((_, idx) => idx !== matchIndex);
  nextSessions.push({ h: hashRefreshTokenValue(newToken), exp: newExpiresAtMs });
  return serializeDemoRefreshSessions(nextSessions, now);
}

export function removeDemoRefreshSession(
  stored: string | null,
  tokenToRevoke: string,
  now = Date.now()
): string | null {
  const targetHash = hashRefreshTokenValue(tokenToRevoke);
  const sessions = parseDemoRefreshSessions(stored, now);
  const remaining = sessions.filter(
    (entry) => !constantTimeHashEquals(entry.h, targetHash)
  );
  if (remaining.length === 0) {
    return null;
  }
  return serializeDemoRefreshSessions(remaining, now);
}
