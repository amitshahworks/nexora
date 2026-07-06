"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.NotificationService = void 0;
const prisma_1 = require("../../config/prisma");
const app_error_1 = require("../../utils/app-error");
class NotificationService {
    async getNotifications(organizationId, userId, page = 1, limit = 20) {
        const skip = (page - 1) * limit;
        const total = await prisma_1.prisma.notification.count({
            where: {
                organizationId,
                userId,
            },
        });
        const unreadCount = await prisma_1.prisma.notification.count({
            where: {
                organizationId,
                userId,
                isRead: false,
            },
        });
        const notifications = await prisma_1.prisma.notification.findMany({
            where: {
                organizationId,
                userId,
            },
            skip,
            take: limit,
            orderBy: {
                createdAt: "desc",
            },
        });
        return {
            notifications,
            unreadCount,
            pagination: {
                total,
                page,
                limit,
                totalPages: Math.ceil(total / limit),
            },
        };
    }
    async markAsRead(organizationId, userId, notificationId) {
        const notification = await prisma_1.prisma.notification.findFirst({
            where: {
                id: notificationId,
                organizationId,
                userId,
            },
        });
        if (!notification) {
            throw new app_error_1.AppError("Notification not found", 404);
        }
        return prisma_1.prisma.notification.update({
            where: {
                id: notificationId,
            },
            data: {
                isRead: true,
            },
        });
    }
    async markAllAsRead(organizationId, userId) {
        await prisma_1.prisma.notification.updateMany({
            where: {
                organizationId,
                userId,
                isRead: false,
            },
            data: {
                isRead: true,
            },
        });
        return {
            success: true,
        };
    }
}
exports.NotificationService = NotificationService;
//# sourceMappingURL=notification.service.js.map