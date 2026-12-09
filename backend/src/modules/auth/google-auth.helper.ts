import {
  createPublicKey,
  verify as cryptoVerify,
} from "node:crypto";
import { AppError } from "../../utils/app-error";

const GOOGLE_JWKS_URL = "https://www.googleapis.com/oauth2/v3/certs";
const ALLOWED_GOOGLE_ISSUERS = new Set([
  "https://accounts.google.com",
  "accounts.google.com",
]);
const CLOCK_SKEW_SECONDS = 300;

export interface VerifiedGoogleIdentity {
  sub: string;
  email: string;
  name: string;
  emailVerified: true;
  jti?: string;
}

interface GoogleJwk {
  kty: string;
  n?: string;
  e?: string;
  kid?: string;
  alg?: string;
  use?: string;
  [key: string]: unknown;
}

interface JwksCacheEntry {
  keys: GoogleJwk[];
  expiresAtMs: number;
}

let jwksCache: JwksCacheEntry | null = null;

export function clearGoogleJwksCache(): void {
  jwksCache = null;
}

function getAllowedGoogleClientIds(): string[] {
  const raw = process.env.GOOGLE_CLIENT_ID?.trim();
  if (!raw) {
    throw new AppError("Google Sign-In is not configured", 503);
  }
  const ids = raw
    .split(",")
    .map((id) => id.trim())
    .filter(Boolean);
  if (ids.length === 0) {
    throw new AppError("Google Sign-In is not configured", 503);
  }
  return ids;
}

function decodeBase64UrlJson<T>(segment: string): T {
  const jsonText = Buffer.from(segment, "base64url").toString("utf8");
  return JSON.parse(jsonText) as T;
}

async function fetchGoogleJwks(forceRefresh = false): Promise<GoogleJwk[]> {
  if (!forceRefresh && jwksCache && jwksCache.expiresAtMs > Date.now()) {
    return jwksCache.keys;
  }

  const response = await fetch(GOOGLE_JWKS_URL, {
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) {
    throw new AppError("Unable to validate Google authentication keys", 502);
  }

  const payload = (await response.json()) as { keys?: GoogleJwk[] };
  if (!Array.isArray(payload.keys) || payload.keys.length === 0) {
    throw new AppError("Unable to validate Google authentication keys", 502);
  }

  const cacheControl = response.headers.get("cache-control") ?? "";
  const maxAgeMatch = /max-age=(\d+)/i.exec(cacheControl);
  const maxAgeSeconds = maxAgeMatch ? Number(maxAgeMatch[1]) : 3600;
  const ttlMs =
    Number.isFinite(maxAgeSeconds) && maxAgeSeconds > 0
      ? maxAgeSeconds * 1000
      : 3600 * 1000;

  jwksCache = {
    keys: payload.keys,
    expiresAtMs: Date.now() + ttlMs,
  };

  return payload.keys;
}

async function findSigningKey(kid: string): Promise<GoogleJwk | null> {
  const keys = await fetchGoogleJwks(false);
  const existing = keys.find((k) => k.kid === kid);
  if (existing) {
    return existing;
  }
  const refreshed = await fetchGoogleJwks(true);
  return refreshed.find((k) => k.kid === kid) ?? null;
}

/**
 * Verifies a Google OpenID Connect ID token against Google's JWKS keys,
 * issuer, audience, expiry, email verification, and subject claims.
 */
export async function verifyGoogleIdToken(
  idToken: string
): Promise<VerifiedGoogleIdentity> {
  const allowedAudiences = getAllowedGoogleClientIds();
  const parts = idToken.trim().split(".");
  if (parts.length !== 3 || parts.some((p) => !p)) {
    throw new AppError("Invalid Google credential", 401);
  }

  const [headerSeg, payloadSeg, sigSeg] = parts;
  let header: { alg?: string; kid?: string };
  let payload: Record<string, unknown>;

  try {
    header = decodeBase64UrlJson<{ alg?: string; kid?: string }>(headerSeg);
    payload = decodeBase64UrlJson<Record<string, unknown>>(payloadSeg);
  } catch {
    throw new AppError("Invalid Google credential", 401);
  }

  if (header.alg !== "RS256" || typeof header.kid !== "string" || !header.kid) {
    throw new AppError("Invalid Google credential", 401);
  }

  const jwk = await findSigningKey(header.kid);
  if (!jwk) {
    throw new AppError("Invalid Google credential", 401);
  }

  let signatureValid = false;
  try {
    const publicKey = createPublicKey({
      key: jwk as Parameters<typeof createPublicKey>[0] extends infer T
        ? T extends { format: "jwk"; key: infer K }
          ? K
          : never
        : never,
      format: "jwk",
    });
    signatureValid = cryptoVerify(
      "RSA-SHA256",
      Buffer.from(`${headerSeg}.${payloadSeg}`, "utf8"),
      publicKey,
      Buffer.from(sigSeg, "base64url")
    );
  } catch {
    signatureValid = false;
  }

  if (!signatureValid) {
    throw new AppError("Invalid Google credential", 401);
  }

  const iss = typeof payload.iss === "string" ? payload.iss : "";
  const aud = typeof payload.aud === "string" ? payload.aud : "";
  const sub = typeof payload.sub === "string" ? payload.sub.trim() : "";
  const exp = typeof payload.exp === "number" ? payload.exp : 0;
  const iat = typeof payload.iat === "number" ? payload.iat : 0;
  const email =
    typeof payload.email === "string" ? payload.email.trim().toLowerCase() : "";
  const emailVerified = payload.email_verified === true;
  const nowSeconds = Math.floor(Date.now() / 1000);

  if (
    !ALLOWED_GOOGLE_ISSUERS.has(iss) ||
    !allowedAudiences.includes(aud) ||
    !sub ||
    !email ||
    !emailVerified ||
    exp <= nowSeconds ||
    (iat > 0 && iat > nowSeconds + CLOCK_SKEW_SECONDS)
  ) {
    throw new AppError("Google authentication failed validation", 401);
  }

  const rawName = typeof payload.name === "string" ? payload.name.trim() : "";
  const fallbackName = email.split("@")[0] || "NEXORA User";
  const jti = typeof payload.jti === "string" && payload.jti.trim() ? payload.jti.trim() : undefined;

  return {
    sub,
    email,
    name: rawName || fallbackName,
    emailVerified: true,
    ...(jti ? { jti } : {}),
  };
}
