import {
  api,
} from "@/services/api";

import type {
  CommunicationLog,
} from "../types/communication.types";

export interface InitiateVoiceCallInput {
  leadId: string;
  purpose?: string;
}

interface InitiateVoiceCallResponse {
  success: boolean;
  data: CommunicationLog;
}

export async function initiateVoiceCall(
  input: InitiateVoiceCallInput
): Promise<CommunicationLog> {
  const response =
    await api.post<InitiateVoiceCallResponse>(
      "/communications/voice/initiate",
      input
    );

  return response.data.data;
}