import { CommunicationStatus } from "@prisma/client";
import type { CommunicationProviderAdapter } from "../communication-provider.interface";
import type {
  CommunicationProviderResult,
  InitiateCallInput,
  SendMessageInput,
} from "../communication.types";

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
    };

    if (!response.ok || !payload.sid) {
      throw new Error(
        payload.message || `Twilio API failed with status ${response.status}`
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
    const { accountSid, authToken, fromNumber, twimlUrl } = this.getCredentials(
      input.config
    );
    if (!accountSid || !authToken || !fromNumber) {
      throw new Error(
        "Twilio Voice credentials (accountSid, authToken, fromNumber) are not configured"
      );
    }

    const params: Record<string, string> = {
      From: fromNumber,
      To: input.to.trim(),
    };
    if (twimlUrl) {
      params.Url = twimlUrl;
    } else {
      const safePurpose = (input.purpose || "Admission follow-up call").replace(
        /[<>&"]/g,
        ""
      );
      params.Twiml = `<Response><Say>${safePurpose}</Say></Response>`;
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
        body: new URLSearchParams(params).toString(),
      }
    );

    const payload = (await response.json().catch(() => ({}))) as {
      sid?: string;
      status?: string;
      message?: string;
    };

    if (!response.ok || !payload.sid) {
      throw new Error(
        payload.message || `Twilio Voice API failed with status ${response.status}`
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
