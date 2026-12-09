import dns from "node:dns/promises";
import { domainToASCII } from "node:url";
import { AppError } from "../../utils/app-error";

export interface EmailMxRecord {
  exchange: string;
  priority: number;
}

export interface EmailDnsResolver {
  resolveMx(domain: string): Promise<EmailMxRecord[]>;
  resolve4(domain: string): Promise<string[]>;
  resolve6(domain: string): Promise<string[]>;
}

export interface ParsedEmailResult {
  valid: boolean;
  normalized: string;
  localPart: string;
  domain: string;
  asciiDomain: string;
  reason?: string;
}

interface DomainCacheEntry {
  deliverable: boolean;
  reason?: string;
  code?: string;
  expiresAt: number;
}

const DEFAULT_DNS_TIMEOUT_MS = 2500;
const DOMAIN_CACHE_TTL_MS = 5 * 60 * 1000;
const DOMAIN_CACHE_MAX_ENTRIES = 2000;

const LOCAL_PART_REGEX = /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+$/;
const DOMAIN_LABEL_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;
const TLD_REGEX = /^(?:[a-z]{2,63}|xn--[a-z0-9-]{2,59})$/i;

const DEFINITIVE_MISSING_DNS_CODES = new Set(["ENOTFOUND", "ENODATA"]);
const TRANSIENT_DNS_CODES = new Set([
  "ETIMEOUT",
  "TIMEOUT",
  "ESERVFAIL",
  "EAI_AGAIN",
  "ECONNREFUSED",
  "REFUSED",
  "FORMERR",
  "SERVFAIL",
  "NOTIMP",
]);

const domainCache = new Map<string, DomainCacheEntry>();
let testDnsResolver: EmailDnsResolver | null = null;

export function setEmailDnsResolverForTests(
  resolver: EmailDnsResolver | null
): void {
  testDnsResolver = resolver;
}

export function clearEmailDomainCache(): void {
  domainCache.clear();
}

export function normalizeAndValidateEmailSyntax(
  rawEmail: string
): ParsedEmailResult {
  const normalized = typeof rawEmail === "string" ? rawEmail.trim().toLowerCase() : "";
  if (!normalized || normalized.length > 254) {
    return {
      valid: false,
      normalized,
      localPart: "",
      domain: "",
      asciiDomain: "",
      reason: "Invalid email address length",
    };
  }

  if (/[\s\u0000-\u001f\u007f]/.test(normalized)) {
    return {
      valid: false,
      normalized,
      localPart: "",
      domain: "",
      asciiDomain: "",
      reason: "Email address contains invalid whitespace or control characters",
    };
  }

  const parts = normalized.split("@");
  if (parts.length !== 2) {
    return {
      valid: false,
      normalized,
      localPart: "",
      domain: "",
      asciiDomain: "",
      reason: "Invalid email format",
    };
  }

  const [localPart, domain] = parts;
  if (
    !localPart ||
    localPart.length > 64 ||
    localPart.startsWith(".") ||
    localPart.endsWith(".") ||
    localPart.includes("..") ||
    !LOCAL_PART_REGEX.test(localPart)
  ) {
    return {
      valid: false,
      normalized,
      localPart,
      domain,
      asciiDomain: "",
      reason: "Invalid email format",
    };
  }

  if (
    !domain ||
    domain.length > 253 ||
    domain.startsWith(".") ||
    domain.endsWith(".") ||
    domain.includes("..")
  ) {
    return {
      valid: false,
      normalized,
      localPart,
      domain,
      asciiDomain: "",
      reason: "Invalid email domain",
    };
  }

  const asciiDomain = domainToASCII(domain).toLowerCase();
  if (!asciiDomain || asciiDomain.length > 253 || !asciiDomain.includes(".")) {
    return {
      valid: false,
      normalized,
      localPart,
      domain,
      asciiDomain,
      reason: "Invalid email domain",
    };
  }

  const labels = asciiDomain.split(".");
  if (labels.length < 2 || labels.some((label) => !DOMAIN_LABEL_REGEX.test(label))) {
    return {
      valid: false,
      normalized,
      localPart,
      domain,
      asciiDomain,
      reason: "Invalid email domain",
    };
  }

  const tld = labels[labels.length - 1] || "";
  if (!TLD_REGEX.test(tld)) {
    return {
      valid: false,
      normalized,
      localPart,
      domain,
      asciiDomain,
      reason: "Invalid email domain",
    };
  }

  return {
    valid: true,
    normalized: `${localPart}@${asciiDomain}`,
    localPart,
    domain,
    asciiDomain,
  };
}

function getDnsErrorCode(error: unknown): string {
  if (typeof error === "object" && error !== null && "code" in error) {
    return String((error as { code?: unknown }).code || "").toUpperCase();
  }
  return "";
}

function isNullMxRecords(records: EmailMxRecord[]): boolean {
  if (records.length === 0) return false;
  return records.every((rec) => {
    const exchange = typeof rec.exchange === "string" ? rec.exchange.trim() : "";
    return exchange === "" || exchange === ".";
  });
}

async function withBoundedTimeout<T>(
  promise: Promise<T>,
  timeoutMs: number
): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  try {
    return await Promise.race([
      promise,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          const timeoutError = new Error("DNS lookup timed out") as Error & {
            code?: string;
          };
          timeoutError.code = "ETIMEOUT";
          reject(timeoutError);
        }, timeoutMs);
      }),
    ]);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

function setDomainCache(domain: string, entry: DomainCacheEntry): void {
  if (domainCache.size >= DOMAIN_CACHE_MAX_ENTRIES) {
    const oldestKey = domainCache.keys().next().value;
    if (oldestKey) {
      domainCache.delete(oldestKey);
    }
  }
  domainCache.set(domain, entry);
}

const defaultSystemResolver: EmailDnsResolver = {
  resolveMx: (domain) => dns.resolveMx(domain),
  resolve4: (domain) => dns.resolve4(domain),
  resolve6: (domain) => dns.resolve6(domain),
};

async function checkAddressFallback(
  resolver: EmailDnsResolver,
  domain: string,
  timeoutMs: number
): Promise<{
  outcome: "HAS_ADDRESS" | "NO_DOMAIN" | "TRANSIENT";
}> {
  const results = await Promise.allSettled([
    withBoundedTimeout(resolver.resolve4(domain), timeoutMs),
    withBoundedTimeout(resolver.resolve6(domain), timeoutMs),
  ]);

  for (const res of results) {
    if (res.status === "fulfilled" && Array.isArray(res.value) && res.value.length > 0) {
      return { outcome: "HAS_ADDRESS" };
    }
  }

  for (const res of results) {
    if (res.status === "rejected") {
      const code = getDnsErrorCode(res.reason);
      if (TRANSIENT_DNS_CODES.has(code) || !DEFINITIVE_MISSING_DNS_CODES.has(code)) {
        return { outcome: "TRANSIENT" };
      }
    }
  }

  return { outcome: "NO_DOMAIN" };
}

/**
 * Validates email syntax and checks MX records (plus RFC 7505 Null MX rejection
 * and RFC 5321 A/AAAA address fallback) before dispatching OTPs via Brevo.
 *
 * Temporary DNS failures/timeouts fail gracefully so legitimate domains are
 * not blocked due to upstream DNS instability.
 */
export async function verifyEmailDomainDeliverable(
  rawEmail: string,
  options?: {
    resolver?: EmailDnsResolver;
    timeoutMs?: number;
    bypassCache?: boolean;
  }
): Promise<string> {
  const syntax = normalizeAndValidateEmailSyntax(rawEmail);
  if (!syntax.valid) {
    throw new AppError(
      syntax.reason || "Invalid email format",
      400,
      "INVALID_EMAIL_FORMAT"
    );
  }

  const activeResolver = options?.resolver ?? testDnsResolver;
  if (!activeResolver && process.env.NODE_ENV === "test") {
    return syntax.normalized;
  }

  const resolver = activeResolver ?? defaultSystemResolver;
  const timeoutMs = options?.timeoutMs ?? DEFAULT_DNS_TIMEOUT_MS;
  const now = Date.now();

  if (!options?.bypassCache) {
    const cached = domainCache.get(syntax.asciiDomain);
    if (cached && cached.expiresAt > now) {
      if (!cached.deliverable) {
        throw new AppError(
          cached.reason || "Email domain cannot receive messages",
          400,
          cached.code || "INVALID_EMAIL_DOMAIN"
        );
      }
      return syntax.normalized;
    }
  }

  let mxRecords: EmailMxRecord[] = [];
  let mxErrorCode = "";

  try {
    mxRecords = await withBoundedTimeout(
      resolver.resolveMx(syntax.asciiDomain),
      timeoutMs
    );
  } catch (error) {
    mxErrorCode = getDnsErrorCode(error);
  }

  if (!mxErrorCode) {
    if (mxRecords.length > 0 && isNullMxRecords(mxRecords)) {
      const reason =
        "This email domain does not accept incoming emails (Null MX).";
      setDomainCache(syntax.asciiDomain, {
        deliverable: false,
        reason,
        code: "EMAIL_DOMAIN_NULL_MX",
        expiresAt: now + DOMAIN_CACHE_TTL_MS,
      });
      throw new AppError(reason, 400, "EMAIL_DOMAIN_NULL_MX");
    }

    if (mxRecords.length > 0) {
      setDomainCache(syntax.asciiDomain, {
        deliverable: true,
        expiresAt: now + DOMAIN_CACHE_TTL_MS,
      });
      return syntax.normalized;
    }

    mxErrorCode = "ENODATA";
  }

  if (TRANSIENT_DNS_CODES.has(mxErrorCode)) {
    return syntax.normalized;
  }

  if (mxErrorCode === "ENOTFOUND") {
    const reason =
      "Email domain does not exist. Please check your email address.";
    setDomainCache(syntax.asciiDomain, {
      deliverable: false,
      reason,
      code: "INVALID_EMAIL_DOMAIN",
      expiresAt: now + DOMAIN_CACHE_TTL_MS,
    });
    throw new AppError(reason, 400, "INVALID_EMAIL_DOMAIN");
  }

  if (mxErrorCode === "ENODATA") {
    const fallback = await checkAddressFallback(
      resolver,
      syntax.asciiDomain,
      timeoutMs
    );
    if (fallback.outcome === "HAS_ADDRESS") {
      setDomainCache(syntax.asciiDomain, {
        deliverable: true,
        expiresAt: now + DOMAIN_CACHE_TTL_MS,
      });
      return syntax.normalized;
    }
    if (fallback.outcome === "TRANSIENT") {
      return syntax.normalized;
    }

    const reason =
      "Email domain does not have active mail servers or address records.";
    setDomainCache(syntax.asciiDomain, {
      deliverable: false,
      reason,
      code: "INVALID_EMAIL_DOMAIN",
      expiresAt: now + DOMAIN_CACHE_TTL_MS,
    });
    throw new AppError(reason, 400, "INVALID_EMAIL_DOMAIN");
  }

  // Unexpected non-definitive DNS failure: fail gracefully without blocking valid users.
  return syntax.normalized;
}
