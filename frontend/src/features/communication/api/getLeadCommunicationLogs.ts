import {
  api,
} from "@/services/api";

import type {
  CommunicationLog,
} from "../types/communication.types";

interface CommunicationLogsResponse {
  success: boolean;
  data: CommunicationLog[];
}

export async function getLeadCommunicationLogs(
  leadId: string
): Promise<CommunicationLog[]> {
  const response =
    await api.get<CommunicationLogsResponse>(
      `/communications/leads/${leadId}/logs`
    );

  return response.data.data;
}