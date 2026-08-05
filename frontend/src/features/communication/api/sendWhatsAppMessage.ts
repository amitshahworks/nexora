import {
  api,
} from "@/services/api";

import type {
  CommunicationLog,
} from "../types/communication.types";

export interface SendWhatsAppMessageInput {
  leadId: string;
  content: string;
}

interface SendWhatsAppMessageResponse {
  success: boolean;
  data: CommunicationLog;
}

export async function sendWhatsAppMessage(
  input: SendWhatsAppMessageInput
): Promise<CommunicationLog> {
  const response =
    await api.post<SendWhatsAppMessageResponse>(
      "/communications/whatsapp/send",
      input
    );

  return response.data.data;
}