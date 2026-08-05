/**
 * Retrieves organization-scoped message templates.
 */

import {
  api,
} from "@/services/api";

import type {
  MessageTemplate,
} from "../types/message-template.types";

interface MessageTemplatesResponse {
  success: boolean;
  data: MessageTemplate[];
}

export async function getMessageTemplates(): Promise<
  MessageTemplate[]
> {
  const response =
    await api.get<MessageTemplatesResponse>(
      "/message-templates"
    );

  return response.data.data;
}