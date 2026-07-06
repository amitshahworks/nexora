"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createLeadNoteSchema = exports.updateLeadStageSchema = exports.updateLeadStatusSchema = exports.assignLeadSchema = exports.updateLeadSchema = exports.createLeadSchema = void 0;
const zod_1 = require("zod");
const client_1 = require("@prisma/client");
exports.createLeadSchema = zod_1.z.object({
    name: zod_1.z.string().min(2),
    phone: zod_1.z.string().min(5),
    email: zod_1.z.email().optional(),
    source: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional(),
    assignedToId: zod_1.z.string().uuid().optional(),
    stage: zod_1.z.nativeEnum(client_1.LeadStage).optional(),
});
exports.updateLeadSchema = zod_1.z.object({
    name: zod_1.z.string().min(2).optional(),
    phone: zod_1.z.string().min(5).optional(),
    email: zod_1.z.email().optional(),
    source: zod_1.z.string().optional(),
    notes: zod_1.z.string().optional(),
});
exports.assignLeadSchema = zod_1.z.object({
    assignedToId: zod_1.z.string().uuid(),
});
exports.updateLeadStatusSchema = zod_1.z.object({
    status: zod_1.z.nativeEnum(client_1.LeadStatus),
});
exports.updateLeadStageSchema = zod_1.z.object({
    stage: zod_1.z.nativeEnum(client_1.LeadStage),
});
exports.createLeadNoteSchema = zod_1.z.object({
    note: zod_1.z.string().trim().min(1),
});
//# sourceMappingURL=lead.validation.js.map