import {
  createHash,
  createHmac,
  randomBytes,
  randomInt,
  timingSafeEqual,
} from "node:crypto";
import { EmailOtpPurpose } from "@prisma/client";
import { AppError } from "../../utils/app-error";

export const OTP_EXPIRY_MS = 10 * 60 * 1000;
export const OTP_RESEND_COOLDOWN_MS = 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const RESET_SESSION_EXPIRY_MS = 15 * 60 * 1000;

const MIN_SECRET_BYTES = 32;

function getOtpHmacSecret(): string {
  const secret =
    process.env.OTP_HASH_SECRET?.trim() || process.env.JWT_SECRET?.trim();

  if (!secret || Buffer.byteLength(secret, "utf8") < MIN_SECRET_BYTES) {
    throw new AppError("OTP hashing secret is not configured securely", 500);
  }

  return secret;
}

export function generateSixDigitOtp(): string {
  return randomInt(0, 1_000_000).toString().padStart(6, "0");
}

export function hashOtp(
  purpose: EmailOtpPurpose,
  normalizedEmail: string,
  otp: string
): string {
  return createHmac("sha256", getOtpHmacSecret())
    .update(`${purpose}:${normalizedEmail}:${otp.trim()}`)
    .digest("hex");
}

export function otpHashesMatch(
  storedHash: string,
  purpose: EmailOtpPurpose,
  normalizedEmail: string,
  providedOtp: string
): boolean {
  const expectedHash = hashOtp(purpose, normalizedEmail, providedOtp);
  const storedBuf = Buffer.from(storedHash, "utf8");
  const expectedBuf = Buffer.from(expectedHash, "utf8");

  if (storedBuf.length !== expectedBuf.length) {
    return false;
  }

  return timingSafeEqual(storedBuf, expectedBuf);
}

export function generateResetSessionToken(): string {
  return randomBytes(32).toString("hex");
}

export function hashResetSessionToken(token: string): string {
  return createHash("sha256").update(token.trim()).digest("hex");
}
