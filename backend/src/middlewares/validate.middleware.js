"use strict";
/**
 * Validates incoming request bodies using the provided Zod schema.
 *
 * Requests are rejected before reaching controllers when validation fails.
 * On success, the parsed and sanitized payload replaces the original
 * request body to ensure downstream code only works with validated data.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.validate = void 0;
const validate = (schema) => (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
        return res.status(400).json({
            success: false,
            message: "Validation failed",
            errors: result.error.flatten().fieldErrors,
        });
    }
    // Replace the request payload with the validated and parsed data.
    req.body = result.data;
    next();
};
exports.validate = validate;
//# sourceMappingURL=validate.middleware.js.map