"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.generateSlug = generateSlug;
/**
 * Converts an organization name into a URL-friendly slug.
 *
 * This helper performs only string normalization.
 * Slug uniqueness must be validated by the service layer before persisting
 * data because it requires a database lookup.
 */
function generateSlug(value) {
    return value
        .toLowerCase()
        .trim()
        .replace(/\s+/g, "-")
        .replace(/[^a-z0-9-]/g, "");
}
//# sourceMappingURL=slug.js.map