/**
 * JWT helper utilities.
 *
 * Token creation is centralized here so authentication-related services use
 * the same payload structure and expiration policy.
 */

import { randomUUID } from "node:crypto";
import jwt from "jsonwebtoken";
import { Role } from "@prisma/client";
import { AppError } from "./app-error";

import {
  ACCESS_TOKEN_EXPIRES_IN,
  REFRESH_TOKEN_EXPIRES_IN,
} from "../config/security";

export interface AccessTokenPayload {
  userId: string;
  organizationId: string | null;
  role: Role;
}

export interface RefreshTokenPayload {
  userId: string;
}

export interface VerifiedAccessTokenPayload extends AccessTokenPayload {
  iat: number;
  exp: number;
}

export interface VerifiedRefreshTokenPayload extends RefreshTokenPayload {
  iat: number;
  exp: number;
}

const MIN_JWT_SECRET_BYTES = 32;
const ROLE_VALUES = new Set<string>(Object.values(Role));

function getRequiredSecret(name: "JWT_SECRET" | "JWT_REFRESH_SECRET") {
  const secret = process.env[name];
  if (
    !secret ||
    Buffer.byteLength(secret, "utf8") < MIN_JWT_SECRET_BYTES
  ) {
    throw new Error(`${name} must be configured with at least 32 bytes`);
  }

  return secret;
}

export function validateJwtConfiguration() {
  getRequiredSecret("JWT_SECRET");
  getRequiredSecret("JWT_REFRESH_SECRET");
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function hasValidTimeClaims(payload: Record<string, unknown>) {
  const now = Math.floor(Date.now() / 1000);
  return (
    Number.isInteger(payload.iat) &&
    Number.isInteger(payload.exp) &&
    (payload.exp as number) > now &&
    (payload.exp as number) > (payload.iat as number)
  );
}

function invalidToken() {
  return new AppError("Invalid token", 401);
}

export function generateAccessToken(payload: AccessTokenPayload): string {
  return jwt.sign(payload, getRequiredSecret("JWT_SECRET"), {
    expiresIn: ACCESS_TOKEN_EXPIRES_IN,
  });
}

export function generateRefreshToken(payload: RefreshTokenPayload): string {
  return jwt.sign(
    { ...payload, jti: randomUUID() },
    getRequiredSecret("JWT_REFRESH_SECRET"),
    {
      expiresIn: REFRESH_TOKEN_EXPIRES_IN,
    }
  );
}

export function verifyAccessToken(token: string): VerifiedAccessTokenPayload {
  const secret = getRequiredSecret("JWT_SECRET");
  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, secret);
  } catch {
    throw invalidToken();
  }

  if (!isRecord(decoded)) {
    throw invalidToken();
  }

  const hasOrganizationId = Object.prototype.hasOwnProperty.call(
    decoded,
    "organizationId"
  );
  const organizationId = decoded.organizationId;

  if (
    typeof decoded.userId !== "string" ||
    !decoded.userId.trim() ||
    !hasOrganizationId ||
    (organizationId !== null &&
      (typeof organizationId !== "string" || !organizationId.trim())) ||
    typeof decoded.role !== "string" ||
    !ROLE_VALUES.has(decoded.role) ||
    !hasValidTimeClaims(decoded)
  ) {
    throw invalidToken();
  }

  return {
    userId: decoded.userId,
    organizationId,
    role: decoded.role as Role,
    iat: decoded.iat as number,
    exp: decoded.exp as number,
  };
}

export function verifyRefreshToken(token: string): VerifiedRefreshTokenPayload {
  const secret = getRequiredSecret("JWT_REFRESH_SECRET");
  let decoded: string | jwt.JwtPayload;

  try {
    decoded = jwt.verify(token, secret);
  } catch {
    throw new AppError("Invalid refresh token", 401);
  }

  if (
    !isRecord(decoded) ||
    typeof decoded.userId !== "string" ||
    !decoded.userId.trim() ||
    !hasValidTimeClaims(decoded)
  ) {
    throw new AppError("Invalid refresh token", 401);
  }

  return {
    userId: decoded.userId,
    iat: decoded.iat as number,
    exp: decoded.exp as number,
  };
}
