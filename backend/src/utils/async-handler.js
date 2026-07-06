"use strict";
/**
 * Wraps async Express route handlers and forwards errors to the global
 * error middleware.
 *
 * This keeps controllers clean by removing repetitive try/catch blocks while
 * preserving Express request typing for params, body, query, and response data.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.asyncHandler = void 0;
/**
 * Converts an async controller function into a standard Express handler.
 *
 * Any rejected promise is passed to `next`, allowing AppError and unexpected
 * errors to be handled consistently by the global error middleware.
 */
const asyncHandler = (fn) => (req, res, next) => {
    Promise.resolve(fn(req, res, next)).catch(next);
};
exports.asyncHandler = asyncHandler;
//# sourceMappingURL=async-handler.js.map