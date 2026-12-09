import rateLimit from "express-rate-limit";

const isTestEnv = () => process.env.NODE_ENV === "test";

export const authRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 30,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: "Too many authentication attempts, please try again later.",
  },
});

export const otpRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 12,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: "Too many verification code requests, please try again later.",
  },
});

export const csvImportRateLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 20,
  standardHeaders: "draft-8",
  legacyHeaders: false,
  skip: isTestEnv,
  message: {
    success: false,
    message: "Too many CSV import requests, please try again later.",
  },
});
