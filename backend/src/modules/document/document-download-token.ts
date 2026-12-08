import { createHmac, timingSafeEqual } from "node:crypto";
import { Role } from "@prisma/client";
import { AppError } from "../../utils/app-error";

const DOCUMENT_DOWNLOAD_TTL_SECONDS = 5 * 60;

export interface DocumentDownloadClaims {
  documentId: string;
  organizationId: string;
  userId: string;
  role: Role;
  expiresAt: number;
}

function getSigningSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret) {
    throw new Error("Document download signing is not configured");
  }
  return secret;
}

function sign(encodedClaims: string) {
  return createHmac("sha256", getSigningSecret())
    .update(encodedClaims)
    .digest("base64url");
}

export function createDocumentDownloadToken(
  context: {
    organizationId: string;
    userId: string;
    role: Role;
  },
  documentId: string,
  now = Date.now()
) {
  const claims: DocumentDownloadClaims = {
    documentId,
    organizationId: context.organizationId,
    userId: context.userId,
    role: context.role,
    expiresAt: Math.floor(now / 1000) + DOCUMENT_DOWNLOAD_TTL_SECONDS,
  };
  const encodedClaims = Buffer.from(JSON.stringify(claims)).toString("base64url");
  return `${encodedClaims}.${sign(encodedClaims)}`;
}

export function createDocumentDownloadUrl(
  context: {
    organizationId: string;
    userId: string;
    role: Role;
  },
  documentId: string
) {
  const token = createDocumentDownloadToken(context, documentId);
  return `/api/documents/${encodeURIComponent(documentId)}/download?token=${encodeURIComponent(token)}`;
}

export function verifyDocumentDownloadToken(
  token: string,
  expectedDocumentId: string,
  now = Date.now()
): DocumentDownloadClaims {
  const [encodedClaims, providedSignature, extra] = token.split(".");
  if (!encodedClaims || !providedSignature || extra !== undefined) {
    throw new AppError("Document not found", 404);
  }

  let expectedSignature: Buffer;
  let actualSignature: Buffer;
  try {
    expectedSignature = Buffer.from(sign(encodedClaims), "base64url");
    actualSignature = Buffer.from(providedSignature, "base64url");
  } catch {
    throw new AppError("Document not found", 404);
  }

  if (
    actualSignature.length !== expectedSignature.length ||
    !timingSafeEqual(actualSignature, expectedSignature)
  ) {
    throw new AppError("Document not found", 404);
  }

  let claims: DocumentDownloadClaims;
  try {
    claims = JSON.parse(
      Buffer.from(encodedClaims, "base64url").toString("utf8")
    ) as DocumentDownloadClaims;
  } catch {
    throw new AppError("Document not found", 404);
  }

  const validRoles = Object.values(Role) as string[];
  if (
    claims.documentId !== expectedDocumentId ||
    !claims.organizationId ||
    !claims.userId ||
    !validRoles.includes(claims.role) ||
    !Number.isInteger(claims.expiresAt) ||
    claims.expiresAt <= Math.floor(now / 1000)
  ) {
    throw new AppError("Document not found", 404);
  }

  return claims;
}
