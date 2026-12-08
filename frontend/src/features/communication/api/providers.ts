import { api } from "@/services/api";
import type {
  CommunicationChannel,
  CommunicationLog,
  CommunicationProvider,
} from "../types/communication.types";

export interface ProviderSummary {
  id: string;
  name: string;
  channel: CommunicationChannel;
  provider: CommunicationProvider;
  isDefault: boolean;
  isActive: boolean;
  hasConfig: boolean;
  hints: Record<string, string>;
  createdAt: string;
  updatedAt: string;
}

export async function getCommunicationProviders(): Promise<ProviderSummary[]> {
  const res = await api.get("/communications/providers");
  return res.data.data;
}

export async function createCommunicationProvider(data: {
  name: string;
  channel: CommunicationChannel;
  provider: CommunicationProvider;
  isDefault?: boolean;
  isActive?: boolean;
  config?: Record<string, unknown>;
}): Promise<ProviderSummary> {
  const res = await api.post("/communications/providers", data);
  return res.data.data;
}

export async function updateCommunicationProvider(
  id: string,
  data: {
    name?: string;
    isDefault?: boolean;
    isActive?: boolean;
    config?: Record<string, unknown>;
  }
): Promise<ProviderSummary> {
  const res = await api.patch(`/communications/providers/${id}`, data);
  return res.data.data;
}

export async function deleteCommunicationProvider(id: string): Promise<void> {
  await api.delete(`/communications/providers/${id}`);
}

export async function updateVoiceCallOutcome(
  logId: string,
  data: {
    outcome:
      | "ANSWERED"
      | "NO_ANSWER"
      | "BUSY"
      | "CALLBACK_REQUESTED"
      | "INTERESTED"
      | "NOT_INTERESTED"
      | "COMPLETED";
    notes?: string;
    durationSeconds?: number;
    scheduleFollowUp?: boolean;
    followUpScheduledAt?: string;
    updateStage?: string;
    sendWhatsAppFollowUp?: boolean;
    whatsAppMessage?: string;
  }
): Promise<CommunicationLog> {
  const res = await api.patch(`/communications/logs/${logId}/outcome`, data);
  return res.data.data;
}
