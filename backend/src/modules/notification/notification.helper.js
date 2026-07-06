"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.createNotification = void 0;
const prisma_1 = require("../../config/prisma");
const createNotification = async (data) => {
    return prisma_1.prisma.notification.create({
        data,
    });
};
exports.createNotification = createNotification;
//# sourceMappingURL=notification.helper.js.map