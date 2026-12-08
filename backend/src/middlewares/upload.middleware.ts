import type { RequestHandler } from "express";
import multer from "multer";
import path from "node:path";
import fs from "node:fs";

import { AppError } from "../utils/app-error";

export const DOCUMENT_UPLOAD_DIR =
  process.env.UPLOAD_DIR?.trim() || "uploads/documents";

const parsedMaxFileSize = Number(process.env.MAX_FILE_SIZE);
export const MAX_DOCUMENT_UPLOAD_BYTES =
  Number.isFinite(parsedMaxFileSize) && parsedMaxFileSize > 0
    ? parsedMaxFileSize
    : 10 * 1024 * 1024;

const ALLOWED_DOCUMENT_EXTENSIONS = new Set([
  ".pdf",
  ".png",
  ".jpg",
  ".jpeg",
  ".webp",
  ".doc",
  ".docx",
  ".txt",
]);

const ALLOWED_DOCUMENT_MIME_TYPES = new Set([
  "application/pdf",
  "image/png",
  "image/jpeg",
  "image/webp",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  "text/plain",
]);

if (!fs.existsSync(DOCUMENT_UPLOAD_DIR)) {
  fs.mkdirSync(DOCUMENT_UPLOAD_DIR, {
    recursive: true,
  });
}

const storage = multer.diskStorage({
  destination(_req, _file, cb) {
    cb(null, DOCUMENT_UPLOAD_DIR);
  },

  filename(_req, file, cb) {
    const safeExtension = path
      .extname(file.originalname)
      .toLowerCase();
    const uniqueName =
      Date.now() +
      "-" +
      Math.round(Math.random() * 1e9) +
      safeExtension;

    cb(null, uniqueName);
  },
});

export const upload = multer({
  storage,
  limits: {
    fileSize: MAX_DOCUMENT_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!ALLOWED_DOCUMENT_EXTENSIONS.has(ext)) {
      return cb(
        new AppError(
          "Unsupported file extension. Allowed: PDF, PNG, JPG, JPEG, WEBP, DOC, DOCX, TXT",
          400
        )
      );
    }

    if (!ALLOWED_DOCUMENT_MIME_TYPES.has(file.mimetype)) {
      return cb(
        new AppError(
          "Unsupported file MIME type",
          400
        )
      );
    }

    cb(null, true);
  },
});

const singleDocumentParser = upload.single("file");

/** Wraps Multer document upload parsing so size/type errors return HTTP 400. */
export const documentUpload: RequestHandler = (req, res, next) => {
  singleDocumentParser(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof AppError) {
      return next(error);
    }

    if (error instanceof multer.MulterError) {
      const message =
        error.code === "LIMIT_FILE_SIZE"
          ? `File size exceeds the ${Math.round(MAX_DOCUMENT_UPLOAD_BYTES / (1024 * 1024))} MB limit`
          : "Invalid document upload";
      return next(new AppError(message, 400));
    }

    return next(error);
  });
};
