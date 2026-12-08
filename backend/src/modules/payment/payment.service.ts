import {
  ActivityType,
  AdmissionPaymentStatus,
  LeadStage,
  LeadStatus,
  PaymentMethod,
  Role,
} from "@prisma/client";
import { prisma } from "../../config/prisma";
import { AppError } from "../../utils/app-error";
import {
  findAccessibleLeadOrThrow,
  type LeadAccessContext,
} from "../lead/lead.helper";

export class PaymentService {
  async getLeadPayments(context: LeadAccessContext, leadId: string) {
    await findAccessibleLeadOrThrow(context, leadId);

    const payments = await prisma.admissionPayment.findMany({
      where: {
        organizationId: context.organizationId,
        leadId,
      },
      orderBy: { createdAt: "desc" },
      include: {
        recordedBy: {
          select: {
            id: true,
            name: true,
            role: true,
          },
        },
      },
    });

    let totalPaid = 0;
    let totalPending = 0;
    for (const p of payments) {
      const numericAmount = Number(p.amount);
      if (p.status === AdmissionPaymentStatus.PAID || p.status === AdmissionPaymentStatus.PARTIAL) {
        totalPaid += numericAmount;
      } else if (p.status === AdmissionPaymentStatus.PENDING) {
        totalPending += numericAmount;
      }
    }

    return {
      payments: payments.map((p) => ({
        ...p,
        amount: Number(p.amount),
      })),
      summary: {
        totalPaid,
        totalPending,
        paymentCount: payments.length,
      },
    };
  }

  async createLeadPayment(
    context: LeadAccessContext,
    leadId: string,
    input: {
      amount: number;
      currency?: string;
      status?: AdmissionPaymentStatus;
      method?: PaymentMethod;
      referenceNumber?: string;
      notes?: string;
      paidAt?: string;
      markAdmissionDone?: boolean;
    }
  ) {
    if (context.role !== Role.ADMIN && context.role !== Role.COUNSELOR) {
      throw new AppError("Forbidden", 403);
    }

    const lead = await findAccessibleLeadOrThrow(context, leadId);
    const status = input.status ?? AdmissionPaymentStatus.PENDING;
    const method = input.method ?? PaymentMethod.UPI;
    const currency = input.currency?.trim().toUpperCase() || "INR";
    const paidAt =
      input.paidAt
        ? new Date(input.paidAt)
        : status === AdmissionPaymentStatus.PAID ||
            status === AdmissionPaymentStatus.PARTIAL
          ? new Date()
          : null;

    const created = await prisma.$transaction(async (tx) => {
      const payment = await tx.admissionPayment.create({
        data: {
          organizationId: context.organizationId,
          leadId,
          recordedById: context.userId,
          amount: input.amount,
          currency,
          status,
          method,
          referenceNumber: input.referenceNumber?.trim() || null,
          notes: input.notes?.trim() || null,
          paidAt,
        },
        include: {
          recordedBy: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      await tx.leadActivity.create({
        data: {
          organizationId: context.organizationId,
          leadId,
          userId: context.userId,
          type: ActivityType.UPDATED,
          message: `Admission payment recorded: ${currency} ${input.amount.toFixed(
            2
          )} (${status} via ${method})${
            input.referenceNumber?.trim() ? ` [${input.referenceNumber.trim()}]` : ""
          }`,
        },
      });

      if (
        input.markAdmissionDone &&
        status === AdmissionPaymentStatus.PAID &&
        lead.stage !== LeadStage.ADMISSION_DONE
      ) {
        await tx.lead.update({
          where: { id: leadId },
          data: {
            stage: LeadStage.ADMISSION_DONE,
            status: LeadStatus.ADMISSION_DONE,
          },
        });
        await tx.leadActivity.create({
          data: {
            organizationId: context.organizationId,
            leadId,
            userId: context.userId,
            type: ActivityType.STATUS_CHANGED,
            message: "Lead marked ADMISSION_DONE upon full payment confirmation",
          },
        });
      }

      return payment;
    });

    return {
      ...created,
      amount: Number(created.amount),
    };
  }

  async updateLeadPayment(
    context: LeadAccessContext,
    leadId: string,
    paymentId: string,
    input: {
      status?: AdmissionPaymentStatus;
      method?: PaymentMethod;
      referenceNumber?: string;
      notes?: string;
      paidAt?: string;
      markAdmissionDone?: boolean;
    }
  ) {
    if (context.role !== Role.ADMIN && context.role !== Role.COUNSELOR) {
      throw new AppError("Forbidden", 403);
    }

    const lead = await findAccessibleLeadOrThrow(context, leadId);

    const existing = await prisma.admissionPayment.findFirst({
      where: {
        id: paymentId,
        leadId,
        organizationId: context.organizationId,
      },
    });

    if (!existing) {
      throw new AppError("Admission payment record not found", 404);
    }

    const nextStatus = input.status ?? existing.status;
    const paidAt = input.paidAt
      ? new Date(input.paidAt)
      : (nextStatus === AdmissionPaymentStatus.PAID ||
            nextStatus === AdmissionPaymentStatus.PARTIAL) &&
          !existing.paidAt
        ? new Date()
        : existing.paidAt;

    const updated = await prisma.$transaction(async (tx) => {
      const payment = await tx.admissionPayment.update({
        where: { id: existing.id },
        data: {
          status: input.status,
          method: input.method,
          referenceNumber: input.referenceNumber,
          notes: input.notes,
          paidAt,
        },
        include: {
          recordedBy: {
            select: { id: true, name: true, role: true },
          },
        },
      });

      await tx.leadActivity.create({
        data: {
          organizationId: context.organizationId,
          leadId,
          userId: context.userId,
          type: ActivityType.UPDATED,
          message: `Admission payment updated to ${nextStatus} (${payment.currency} ${Number(
            payment.amount
          ).toFixed(2)})`,
        },
      });

      if (
        input.markAdmissionDone &&
        nextStatus === AdmissionPaymentStatus.PAID &&
        lead.stage !== LeadStage.ADMISSION_DONE
      ) {
        await tx.lead.update({
          where: { id: leadId },
          data: {
            stage: LeadStage.ADMISSION_DONE,
            status: LeadStatus.ADMISSION_DONE,
          },
        });
        await tx.leadActivity.create({
          data: {
            organizationId: context.organizationId,
            leadId,
            userId: context.userId,
            type: ActivityType.STATUS_CHANGED,
            message: "Lead marked ADMISSION_DONE upon payment update",
          },
        });
      }

      return payment;
    });

    return {
      ...updated,
      amount: Number(updated.amount),
    };
  }
}
