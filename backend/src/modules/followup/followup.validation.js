"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.idParamSchema = exports.updateFollowUpStatusSchema = exports.createFollowUpSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
exports.createFollowUpSchema = zod_1.z.object({
    title: zod_1.z
        .string()
        .min(2, "Title is required"),
    notes: zod_1.z
        .string()
        .optional(),
    dueDate: zod_1.z
        .string()
        .datetime(),
});
exports.updateFollowUpStatusSchema = zod_1.z.object({
    status: zod_1.z.nativeEnum(client_1.FollowUpStatus),
});
exports.idParamSchema = zod_1.z.object({
    id: zod_1.z.uuid(),
});
//# sourceMappingURL=followup.validation.js.map