import { CommunicationStatus } from "@prisma/client";
import type { CommunicationProviderAdapter } from "../communication-provider.interface";
import type {
  CommunicationProviderResult,
  InitiateCallInput,
  SendMessageInput,
} from "../communication.types";

function normalizeWhatsAppPhone(phone: string): string {
  return phone.replace(/[^\d]/g, "");
}

export class MetaWhatsAppProvider implements CommunicationProviderAdapter {
  async sendMessage(
    input: SendMessageInput
  ): Promise<CommunicationProviderResult> {
    const config = input.config ?? {};
    const accessToken =
      typeof config.accessToken === "string" && config.accessToken.trim()
        ? config.accessToken.trim()
        : process.env.META_WHATSAPP_ACCESS_TOKEN?.trim();
    const phoneNumberId =
      typeof config.phoneNumberId === "string" && config.phoneNumberId.trim()
        ? config.phoneNumberId.trim()
        : process.env.META_WHATSAPP_PHONE_NUMBER_ID?.trim();

    if (!accessToken || !phoneNumberId) {
      throw new Error(
        "Meta WhatsApp credentials (accessToken and phoneNumberId) are not configured"
      );
    }

    const recipient = normalizeWhatsAppPhone(input.to);
    if (!recipient) {
      throw new Error("Invalid recipient phone number for Meta WhatsApp");
    }

    const response = await fetch(
      `https://graph.facebook.com/v21.0/${encodeURIComponent(phoneNumberId)}/messages`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${accessToken}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          messaging_product: "whatsapp",
          recipient_type: "individual",
          to: recipient,
          type: "text",
          text: {
            preview_url: false,
            body: input.content,
          },
        }),
        signal: AbortSignal.timeout(4000),
      }
    );

    const payload = (await response.json().catch(() => ({}))) as {
      messages?: Array<{ id?: string }>;
      error?: { message?: string; code?: number };
    };

    if (!response.ok) {
      const codePart =
        payload.error?.code !== undefined ? ` [Meta code ${payload.error.code}]` : "";
      throw new Error(
        `${
          payload.error?.message ||
          `Meta WhatsApp API failed with status ${response.status}`
        } (HTTP ${response.status})${codePart}`
      );
    }

    const messageId = payload.messages?.[0]?.id;
    if (!messageId) {
      throw new Error("Meta WhatsApp API did not return a message ID");
    }

    return {
      providerReference: messageId,
      status: CommunicationStatus.SENT,
      metadata: {
        simulated: false,
        recipient: input.to,
        providerType: "META",
      },
    };
  }

  async initiateCall(_input: InitiateCallInput): Promise<CommunicationProviderResult> {
    throw new Error("Meta WhatsApp provider does not support outbound voice calls");
  }
}
