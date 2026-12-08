import {
  createCipheriv,
  createDecipheriv,
  createHash,
  randomBytes,
} from "node:crypto";

const ENCRYPTION_ALGORITHM = "aes-256-gcm";
const IV_BYTES = 12;

interface EncryptedPayload {
  v: 1;
  iv: string;
  tag: string;
  ciphertext: string;
  hints?: Record<string, string>;
}

function getEncryptionKey(): Buffer {
  const rawKey =
    process.env.COMMUNICATION_ENCRYPTION_KEY?.trim() ||
    process.env.JWT_SECRET?.trim();

  if (!rawKey) {
    throw new Error("Communication encryption key is not configured");
  }

  return createHash("sha256")
    .update(`nexora-comm-config:${rawKey}`)
    .digest();
}

export function encryptProviderConfig(
  config: Record<string, unknown>,
  hints?: Record<string, string>
): EncryptedPayload {
  const key = getEncryptionKey();
  const iv = randomBytes(IV_BYTES);
  const cipher = createCipheriv(ENCRYPTION_ALGORITHM, key, iv);
  const plaintext = JSON.stringify(config);

  const ciphertext = Buffer.concat([
    cipher.update(plaintext, "utf8"),
    cipher.final(),
  ]).toString("base64");

  return {
    v: 1,
    iv: iv.toString("base64"),
    tag: cipher.getAuthTag().toString("base64"),
    ciphertext,
    ...(hints && Object.keys(hints).length > 0 ? { hints } : {}),
  };
}

export function decryptProviderConfig(
  stored: unknown
): Record<string, unknown> {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return {};
  }

  const record = stored as Record<string, unknown>;
  if (
    record.v === 1 &&
    typeof record.iv === "string" &&
    typeof record.tag === "string" &&
    typeof record.ciphertext === "string"
  ) {
    const key = getEncryptionKey();
    const decipher = createDecipheriv(
      ENCRYPTION_ALGORITHM,
      key,
      Buffer.from(record.iv, "base64")
    );
    decipher.setAuthTag(Buffer.from(record.tag, "base64"));

    const plaintext = Buffer.concat([
      decipher.update(Buffer.from(record.ciphertext, "base64")),
      decipher.final(),
    ]).toString("utf8");

    const parsed = JSON.parse(plaintext) as unknown;
    return parsed && typeof parsed === "object" && !Array.isArray(parsed)
      ? (parsed as Record<string, unknown>)
      : {};
  }

  // Legacy unencrypted JSON fallback (never returned to clients).
  return record;
}

export function extractSafeProviderHints(stored: unknown): Record<string, string> {
  if (!stored || typeof stored !== "object" || Array.isArray(stored)) {
    return {};
  }

  const record = stored as Record<string, unknown>;
  if (
    record.hints &&
    typeof record.hints === "object" &&
    !Array.isArray(record.hints)
  ) {
    const hints: Record<string, string> = {};
    for (const [key, value] of Object.entries(
      record.hints as Record<string, unknown>
    )) {
      if (typeof value === "string") {
        hints[key] = value;
      }
    }
    return hints;
  }

  return {};
}
