import { api } from "@/services/api";

import type {
  CreateFollowUpPayload,
  FollowUp,
  FollowUpStatus,
} from "../types/followup.types";

export const getFollowups =
  async (): Promise<FollowUp[]> => {
    const response =
      await api.get(
        "/followups"
      );

    return response.data.data;
  };

export const getTodayFollowups =
  async (): Promise<FollowUp[]> => {
    const response =
      await api.get(
        "/followups/today"
      );

    return response.data.data;
  };

export const getUpcomingFollowups =
  async (): Promise<FollowUp[]> => {
    const response =
      await api.get(
        "/followups/upcoming"
      );

    return response.data.data;
  };

export const getOverdueFollowups =
  async (): Promise<FollowUp[]> => {
    const response =
      await api.get(
        "/followups/overdue"
      );

    return response.data.data;
  };

export const createFollowup = (
  leadId: string,
  data: CreateFollowUpPayload
) =>
  api.post(
    `/leads/${leadId}/followups`,
    data
  );

export const updateFollowupStatus = (
  id: string,
  status: FollowUpStatus
) =>
  api.patch(
    `/followups/${id}/status`,
    {
      status,
    }
  );

export const completeFollowup = (
  id: string
) =>
  api.patch(
    `/followups/${id}/complete`
  );

export const deleteFollowup = (
  id: string
) =>
  api.delete(
    `/followups/${id}`
  );