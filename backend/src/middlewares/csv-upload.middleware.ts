import { RequestHandler } from "express";
import multer from "multer";
import path from "node:path";
import { TextDecoder } from "node:util";

import { AppError } from "../utils/app-error";

export const MAX_CSV_UPLOAD_BYTES = 5 * 1024 * 1024;

const csvParser = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: MAX_CSV_UPLOAD_BYTES,
    files: 1,
  },
  fileFilter: (_req, file, callback) => {
    if (path.extname(file.originalname).toLowerCase() !== ".csv") {
      return callback(new AppError("Only .csv files are allowed", 400));
    }

    // MIME types are client supplied and are not treated as proof of file type.
    callback(null, true);
  },
}).single("file");

/** Parses one CSV file into memory and converts Multer rejections to HTTP 400. */
export const csvUpload: RequestHandler = (req, res, next) => {
  csvParser(req, res, (error) => {
    if (!error) {
      return next();
    }

    if (error instanceof AppError) {
      return next(error);
    }

    if (error instanceof multer.MulterError) {
      const message = error.code === "LIMIT_FILE_SIZE"
        ? "CSV file must be 5 MB or smaller"
        : "Invalid CSV upload";
      return next(new AppError(message, 400));
    }

    return next(error);
  });
};

/** Validates the buffered bytes instead of relying on filename or MIME alone. */
export const validateCsvUploadContent: RequestHandler = (req, _res, next) => {
  try {
    const file = req.file;
    if (!file) {
      throw new AppError("CSV file is required", 400);
    }

    if (path.extname(file.originalname).toLowerCase() !== ".csv") {
      throw new AppError("Only .csv files are allowed", 400);
    }

    if (!Buffer.isBuffer(file.buffer)) {
      throw new AppError("CSV file could not be read", 400);
    }

    let contents: string;
    try {
      contents = new TextDecoder("utf-8", { fatal: true }).decode(file.buffer);
    } catch {
      throw new AppError("CSV file must contain UTF-8 text", 400);
    }

    if (!contents.trim()) {
      throw new AppError("CSV file is empty", 400);
    }

    if (/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/u.test(contents)) {
      throw new AppError("CSV file contains invalid text", 400);
    }

    return next();
  } catch (error) {
    return next(error);
  }
};
