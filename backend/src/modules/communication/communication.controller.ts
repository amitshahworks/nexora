import { createHmac, timingSafeEqual } from "node:crypto";
import { CommunicationProviderType, CommunicationStatus } from "@prisma/client";
import {
  Request,
  Response,
} from "express";

import {
  ApiResponse,
} from "../../utils/api-response";

import {
  AppError,
} from "../../utils/app-error";

import {
  asyncHandler,
} from "../../utils/async-handler";

import {
  CommunicationService,
} from "./communication.service";
import { LeadAccessContext } from "../lead/lead.helper";

export class CommunicationController {
  private communicationService =
    new CommunicationService();

  private getOrganizationId(
    req: Request
  ) {
    if (
      !req.user.organizationId
    ) {
      throw new AppError(
        "Organization context is required",
        403
      );
    }

    return req.user.organizationId;
  }

  private getAccessContext(req: Request): LeadAccessContext {
    return {
      organizationId: this.getOrganizationId(req),
      userId: req.user.userId,
      role: req.user.role,
    };
  }

  private getPublicBaseUrl(req: Request): string | undefined {
    const rawHost = req.get("x-forwarded-host")?.split(",")[0]?.trim() || req.get("host")?.trim();
    if (
      !rawHost ||
      !/^[a-zA-Z0-9.-]+(?::\d{1,5})?$/.test(rawHost) ||
      /^(localhost|127\.0\.0\.1)(:\d+)?$/i.test(rawHost)
    ) {
      return undefined;
    }
    return `https://${rawHost}`;
  }

  private getFullRequestUrl(req: Request): string {
    const base =
      this.getPublicBaseUrl(req) || `${req.protocol}://${req.get("host") || ""}`;
    return `${base}${req.originalUrl}`;
  }

  sendWhatsAppMessage =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const context = this.getAccessContext(req);

        const result =
          await this
            .communicationService
            .sendWhatsAppMessage({
              organizationId: context.organizationId,

              leadId:
                req.body.leadId,

              userId:
                req.user.userId,

              content:
                req.body.content,
            });

        return ApiResponse.success(
          res,
          result,
          200
        );
      }
    );

  initiateVoiceCall =
    asyncHandler(
      async (
        req: Request,
        res: Response
      ) => {
        const context = this.getAccessContext(req);

        const result =
          await this
            .communicationService
            .initiateVoiceCall({
              organizationId: context.organizationId,

              leadId:
                req.body.leadId,

              userId:
                req.user.userId,

              purpose:
                req.body.purpose,

              publicBaseUrl: this.getPublicBaseUrl(req),
            });

        return ApiResponse.success(
          res,
          result,
          200
        );
      }
    );

    /**
 * Returns the tenant-isolated communication history for a lead.
 */
getLeadCommunicationLogs =
  asyncHandler(
    async (
      req: Request<{
        leadId: string;
      }>,
      res: Response
    ) => {
      const context = this.getAccessContext(req);

      const logs =
        await this
          .communicationService
          .getLeadCommunicationLogs(
            context,
            req.params.leadId
          );

      return ApiResponse.success(
        res,
        logs
      );
    }
  );

  getProviders = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const providers = await this.communicationService.getProviders(organizationId);
    return ApiResponse.success(res, providers);
  });

  createProvider = asyncHandler(async (req: Request, res: Response) => {
    const organizationId = this.getOrganizationId(req);
    const provider = await this.communicationService.createProvider(
      organizationId,
      req.body
    );
    return ApiResponse.success(res, provider, 201);
  });

  updateProvider = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const organizationId = this.getOrganizationId(req);
      const provider = await this.communicationService.updateProvider(
        organizationId,
        req.params.id,
        req.body
      );
      return ApiResponse.success(res, provider);
    }
  );

  deleteProvider = asyncHandler(
    async (req: Request<{ id: string }>, res: Response) => {
      const organizationId = this.getOrganizationId(req);
      const result = await this.communicationService.deleteProvider(
        organizationId,
        req.params.id
      );
      return ApiResponse.success(res, result);
    }
  );

  updateCallOutcome = asyncHandler(
    async (req: Request<{ logId: string }>, res: Response) => {
      const context = this.getAccessContext(req);
      const updated = await this.communicationService.updateCallOutcome(
        context,
        req.params.logId,
        req.body
      );
      return ApiResponse.success(res, updated);
    }
  );

  verifyMetaWebhook = asyncHandler(async (req: Request, res: Response) => {
    const expectedToken = process.env.META_WEBHOOK_VERIFY_TOKEN?.trim();
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (expectedToken && mode === "subscribe" && token === expectedToken) {
      return res.status(200).send(typeof challenge === "string" ? challenge : "");
    }

    throw new AppError("Forbidden", 403);
  });

  private verifyMetaWebhookSignature(req: Request): boolean {
    const customSecret = process.env.META_WEBHOOK_SECRET?.trim();
    const headerSecret = req.headers["x-nexora-webhook-secret"];
    if (customSecret && typeof headerSecret === "string") {
      const actualBuf = Buffer.from(headerSecret, "utf8");
      const expectedBuf = Buffer.from(customSecret, "utf8");
      if (
        actualBuf.length === expectedBuf.length &&
        timingSafeEqual(actualBuf, expectedBuf)
      ) {
        return true;
      }
    }

    const appSecret = process.env.META_APP_SECRET?.trim();
    const hubSignature = req.get("x-hub-signature-256")?.trim();
    const rawBody = (req as Request & { rawBody?: Buffer }).rawBody;
    if (!appSecret || !hubSignature || !rawBody) {
      return false;
    }

    const expectedHex = createHmac("sha256", appSecret)
      .update(rawBody)
      .digest("hex");
    const expectedSig = `sha256=${expectedHex}`;
    const actualBuf = Buffer.from(hubSignature, "utf8");
    const expectedBuf = Buffer.from(expectedSig, "utf8");
    return (
      actualBuf.length === expectedBuf.length &&
      timingSafeEqual(actualBuf, expectedBuf)
    );
  }

  handleMetaWebhook = asyncHandler(async (req: Request, res: Response) => {
    if (!this.verifyMetaWebhookSignature(req)) {
      throw new AppError("Unauthorized webhook", 401);
    }

    const entries = Array.isArray(req.body?.entry) ? req.body.entry : [];
    for (const entry of entries) {
      const changes = Array.isArray(entry?.changes) ? entry.changes : [];
      for (const change of changes) {
        const statuses = Array.isArray(change?.value?.statuses)
          ? change.value.statuses
          : [];
        for (const item of statuses) {
          if (typeof item?.id !== "string") continue;
          const mappedStatus =
            item.status === "delivered" || item.status === "read"
              ? CommunicationStatus.DELIVERED
              : item.status === "failed"
                ? CommunicationStatus.FAILED
                : CommunicationStatus.SENT;
          const firstError = item.errors?.[0];
          const errorDetail = firstError
            ? `${firstError.title || firstError.message || "Meta WhatsApp delivery failed"}${
                firstError.code ? ` [Meta code ${firstError.code}]` : ""
              }`
            : undefined;
          await this.communicationService.handleWebhookStatusUpdate({
            provider: CommunicationProviderType.META,
            providerReference: item.id,
            status: mappedStatus,
            errorMessage: errorDetail,
            metadata: { webhookStatus: item.status },
          });
        }
      }
    }

    return ApiResponse.success(res, { received: true });
  });

  handleTwilioVoiceTurn = asyncHandler(async (req: Request, res: Response) => {
    const logId =
      typeof req.query.logId === "string" ? req.query.logId.trim() : "";
    const sig = typeof req.query.sig === "string" ? req.query.sig.trim() : "";
    const twilioSignature = req.get("x-twilio-signature")?.trim() || undefined;
    const webhookSecretHeader =
      typeof req.headers["x-nexora-webhook-secret"] === "string"
        ? req.headers["x-nexora-webhook-secret"]
        : undefined;

    if (!logId && !twilioSignature && !webhookSecretHeader) {
      throw new AppError("Missing call log identifier", 400);
    }

    const twiml = await this.communicationService.handleTwilioVoiceTurn({
      logId: logId || undefined,
      sig: sig || undefined,
      twilioSignature,
      requestUrl: this.getFullRequestUrl(req),
      rawBody:
        req.body && typeof req.body === "object"
          ? (req.body as Record<string, unknown>)
          : undefined,
      webhookSecretHeader,
      publicBaseUrl: this.getPublicBaseUrl(req),
      speechResult:
        typeof req.body?.SpeechResult === "string"
          ? req.body.SpeechResult
          : undefined,
      digits: typeof req.body?.Digits === "string" ? req.body.Digits : undefined,
      callSid:
        typeof req.body?.CallSid === "string" ? req.body.CallSid : undefined,
      fromPhone:
        typeof req.body?.From === "string" ? req.body.From : undefined,
      toPhone: typeof req.body?.To === "string" ? req.body.To : undefined,
    });

    res.set("Content-Type", "text/xml");
    return res.status(200).send(twiml);
  });

  handleTwilioWebhook = asyncHandler(async (req: Request, res: Response) => {
    const logId =
      typeof req.query.logId === "string" ? req.query.logId.trim() : undefined;
    const sig =
      typeof req.query.sig === "string" ? req.query.sig.trim() : undefined;
    const twilioSignature = req.get("x-twilio-signature")?.trim() || undefined;
    const webhookSecretHeader =
      typeof req.headers["x-nexora-webhook-secret"] === "string"
        ? req.headers["x-nexora-webhook-secret"]
        : undefined;

    const authorized = await this.communicationService.verifyTwilioWebhookAuth({
      logId,
      sig,
      twilioSignature,
      requestUrl: this.getFullRequestUrl(req),
      rawBody:
        req.body && typeof req.body === "object"
          ? (req.body as Record<string, unknown>)
          : undefined,
      webhookSecretHeader,
    });

    if (!authorized) {
      throw new AppError("Unauthorized webhook", 401);
    }

    const sid =
      typeof req.body?.MessageSid === "string"
        ? req.body.MessageSid
        : typeof req.body?.CallSid === "string"
          ? req.body.CallSid
          : null;
    const rawStatus =
      typeof req.body?.MessageStatus === "string"
        ? req.body.MessageStatus
        : typeof req.body?.CallStatus === "string"
          ? req.body.CallStatus
          : "";

    if (sid || logId) {
      const lower = rawStatus.toLowerCase();
      const mappedStatus =
        lower === "delivered" || lower === "read" || lower === "completed"
          ? CommunicationStatus.DELIVERED
          : lower === "failed" ||
              lower === "undelivered" ||
              lower === "busy" ||
              lower === "no-answer" ||
              lower === "canceled"
            ? CommunicationStatus.FAILED
            : lower === "sent"
              ? CommunicationStatus.SENT
              : CommunicationStatus.PROCESSING;

      await this.communicationService.handleWebhookStatusUpdate({
        provider: CommunicationProviderType.TWILIO,
        providerReference: sid ?? "",
        logId,
        status: mappedStatus,
        errorMessage:
          typeof req.body?.ErrorMessage === "string"
            ? req.body.ErrorMessage
            : undefined,
        metadata: {
          webhookStatus: rawStatus,
          ...(req.body?.CallDuration
            ? { durationSeconds: Number(req.body.CallDuration) }
            : {}),
        },
      });
    }

    return ApiResponse.success(res, { received: true });
  });
}
