import { createHmac, timingSafeEqual } from "node:crypto";
import { CommunicationStatus } from "@prisma/client";
import type { CommunicationProviderAdapter } from "../communication-provider.interface";
import type {
  CommunicationProviderResult,
  InitiateCallInput,
  SendMessageInput,
} from "../communication.types";

export function escapeXml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

export function buildTwilioGatherTwiml(input: {
  promptText: string;
  actionUrl: string;
  language?: string;
}): string {
  const safePrompt = escapeXml(input.promptText);
  const safeAction = escapeXml(input.actionUrl);
  const language = escapeXml(input.language || "en-IN");

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `  <Gather input="speech" speechTimeout="auto" language="${language}" action="${safeAction}" method="POST">`,
    `    <Say>${safePrompt}</Say>`,
    "  </Gather>",
    "  <Say>We did not catch a response. Our admissions counselor will follow up with you shortly. Goodbye.</Say>",
    "</Response>",
  ].join("\n");
}

export function buildTwilioHangupTwiml(closingText: string): string {
  const safeClosing = escapeXml(closingText);
  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    "<Response>",
    `  <Say>${safeClosing}</Say>`,
    "  <Hangup/>",
    "</Response>",
  ].join("\n");
}

/**
 * Validates Twilio webhook requests against X-Twilio-Signature using HMAC-SHA1.
 */
export function verifyTwilioRequestSignature(
  authToken: string,
  fullUrl: string,
  params: Record<string, unknown>,
  expectedSignature: string
): boolean {
  if (!authToken || !expectedSignature) return false;
  const sortedKeys = Object.keys(params).sort();
  let data = fullUrl;
  for (const key of sortedKeys) {
    const val = params[key];
    data += key + (val === undefined || val === null ? "" : String(val));
  }
  const digest = createHmac("sha1", authToken).update(data).digest("base64");
  const expectedBuf = Buffer.from(expectedSignature, "utf8");
  const actualBuf = Buffer.from(digest, "utf8");
  if (expectedBuf.length !== actualBuf.length) return false;
  return timingSafeEqual(expectedBuf, actualBuf);
}

const TWILIO_TRIAL_TEMPLATE_PREFIX =
  "https://webhooks.twilio.com/v1/Voice/Template/";

export function isTwilioTrialTemplateUrl(url: string | undefined): boolean {
  return Boolean(url?.trim().startsWith(TWILIO_TRIAL_TEMPLATE_PREFIX));
}

function formatTwilioApiError(
  responseStatus: number,
  payload: { message?: string; code?: number | string },
  prefix: string
): string {
  const codePart =
    payload.code !== undefined && payload.code !== null
      ? ` [Twilio code ${payload.code}]`
      : "";
  const detail =
    payload.message || `${prefix} failed with status ${responseStatus}`;
  return `${detail} (HTTP ${responseStatus})${codePart}`;
}

function normalizeWhatsAppAddress(phone: string): string {
  const cleaned = phone.trim().replace(/\s+/g, "");
  return cleaned.startsWith("whatsapp:") ? cleaned : `whatsapp:${cleaned}`;
}

export class TwilioCommunicationProvider implements CommunicationProviderAdapter {
  private getCredentials(config: Record<string, unknown> = {}) {
    const accountSid =
      typeof config.accountSid === "string" && config.accountSid.trim()
        ? config.accountSid.trim()
        : process.env.TWILIO_ACCOUNT_SID?.trim();
    const authToken =
      typeof config.authToken === "string" && config.authToken.trim()
        ? config.authToken.trim()
        : process.env.TWILIO_AUTH_TOKEN?.trim();
    const fromNumber =
      typeof config.fromNumber === "string" && config.fromNumber.trim()
        ? config.fromNumber.trim()
        : process.env.TWILIO_FROM_NUMBER?.trim();
    const whatsappFrom =
      typeof config.whatsappFrom === "string" && config.whatsappFrom.trim()
        ? config.whatsappFrom.trim()
        : process.env.TWILIO_WHATSAPP_FROM?.trim() || fromNumber;
    const twimlUrl =
      typeof config.twimlUrl === "string" && config.twimlUrl.trim()
        ? config.twimlUrl.trim()
        : process.env.TWILIO_VOICE_TWIML_URL?.trim();

    return {
      accountSid,
      authToken,
      fromNumber,
      whatsappFrom,
      twimlUrl,
    };
  }

  async sendMessage(
    input: SendMessageInput
  ): Promise<CommunicationProviderResult> {
    const { accountSid, authToken, whatsappFrom } = this.getCredentials(input.config);
    if (!accountSid || !authToken || !whatsappFrom) {
      throw new Error(
        "Twilio WhatsApp credentials (accountSid, authToken, whatsappFrom) are not configured"
      );
    }

    const body = new URLSearchParams({
      From: normalizeWhatsAppAddress(whatsappFrom),
      To: normalizeWhatsAppAddress(input.to),
      Body: input.content,
    });

    const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Messages.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: body.toString(),
      }
    );

    const payload = (await response.json().catch(() => ({}))) as {
      sid?: string;
      status?: string;
      message?: string;
      code?: number | string;
    };

    if (!response.ok || !payload.sid) {
      throw new Error(
        formatTwilioApiError(response.status, payload, "Twilio API")
      );
    }

    return {
      providerReference: payload.sid,
      status: CommunicationStatus.SENT,
      metadata: {
        simulated: false,
        recipient: input.to,
        twilioStatus: payload.status ?? "queued",
      },
    };
  }

  async initiateCall(
    input: InitiateCallInput
  ): Promise<CommunicationProviderResult> {
    const { accountSid, authToken, fromNumber, twimlUrl: configTwimlUrl } =
      this.getCredentials(input.config);
    if (!accountSid || !authToken || !fromNumber) {
      throw new Error(
        "Twilio Voice credentials (accountSid, authToken, fromNumber) are not configured"
      );
    }

    const effectiveTwimlUrl = input.twimlUrl?.trim() || configTwimlUrl;
    const trialTemplateMode = isTwilioTrialTemplateUrl(effectiveTwimlUrl);
    const form = new URLSearchParams({
      From: fromNumber,
      To: input.to.trim(),
    });
    if (effectiveTwimlUrl) {
      form.append("Url", effectiveTwimlUrl);
      if (!trialTemplateMode) {
        form.append("Method", "POST");
      }
    } else {
      const safePurpose = escapeXml(
        input.purpose || "Admission follow-up call"
      );
      form.append("Twiml", `<Response><Say>${safePurpose}</Say></Response>`);
    }

    if (input.statusCallbackUrl?.trim()) {
      form.append("StatusCallback", input.statusCallbackUrl.trim());
      if (!trialTemplateMode) {
        form.append("StatusCallbackMethod", "POST");
        for (const evt of ["initiated", "ringing", "answered", "completed"]) {
          form.append("StatusCallbackEvent", evt);
        }
      }
    }

    const authHeader = Buffer.from(`${accountSid}:${authToken}`).toString("base64");
    const response = await fetch(
      `https://api.twilio.com/2010-04-01/Accounts/${encodeURIComponent(accountSid)}/Calls.json`,
      {
        method: "POST",
        headers: {
          Authorization: `Basic ${authHeader}`,
          "Content-Type": "application/x-www-form-urlencoded",
        },
        body: form.toString(),
      }
    );

    const payload = (await response.json().catch(() => ({}))) as {
      sid?: string;
      status?: string;
      message?: string;
      code?: number | string;
    };

    if (!response.ok || !payload.sid) {
      throw new Error(
        formatTwilioApiError(response.status, payload, "Twilio Voice API")
      );
    }

    return {
      providerReference: payload.sid,
      status: CommunicationStatus.PROCESSING,
      metadata: {
        simulated: false,
        recipient: input.to,
        purpose: input.purpose ?? null,
        twilioStatus: payload.status ?? "queued",
      },
    };
  }
}
