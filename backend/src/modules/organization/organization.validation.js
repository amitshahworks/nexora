"use strict";
/**
 * Validation schemas for Organization module requests.
 *
 * All organization-related input is validated before reaching the service
 * layer. This ensures consistent API behavior and protects business logic
 * from malformed or invalid input.
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.updateOrganizationStatusSchema = exports.updateOrganizationSchema = exports.createOrganizationSchema = void 0;
const client_1 = require("@prisma/client");
const zod_1 = require("zod");
/**
 * Validates requests for creating a new organization and its first
 * administrator.
 */
exports.createOrganizationSchema = zod_1.z.object({
    organizationName: zod_1.z
        .string()
        .trim()
        .min(2, "Organization name must be at least 2 characters.")
        .max(100, "Organization name cannot exceed 100 characters."),
    adminName: zod_1.z
        .string()
        .trim()
        .min(2, "Admin name must be at least 2 characters.")
        .max(100, "Admin name cannot exceed 100 characters."),
    adminEmail: zod_1.z
        .email("Please provide a valid email address.")
        .trim()
        .toLowerCase(),
    adminPassword: zod_1.z
        .string()
        .min(8, "Password must be at least 8 characters.")
        .max(100)
        .regex(/^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[\W_]).+$/, "Password must contain uppercase, lowercase, number and special character."),
    plan: zod_1.z.nativeEnum(client_1.Plan).optional(),
});
/**
 * Validates organization update requests.
 *
 * At least one field must be supplied.
 */
exports.updateOrganizationSchema = zod_1.z
    .object({
    name: zod_1.z
        .string()
        .trim()
        .min(2)
        .max(100)
        .optional(),
    plan: zod_1.z.nativeEnum(client_1.Plan).optional(),
})
    .refine((data) => data.name !== undefined || data.plan !== undefined, {
    message: "At least one field is required.",
});
/**
 * Validates organization activation/suspension requests.
 */
exports.updateOrganizationStatusSchema = zod_1.z.object({
    isActive: zod_1.z.boolean(),
});
//# sourceMappingURL=organization.validation.js.map