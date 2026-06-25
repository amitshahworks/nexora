import { api } from "@/services/api";

export const getFollowups = () =>
  api.get("/followups");

export const getTodayFollowups = () =>
  api.get("/followups/today");

export const getUpcomingFollowups = () =>
  api.get("/followups/upcoming");

export const getOverdueFollowups = () =>
  api.get("/followups/overdue");

export const createFollowup = (
  leadId: string,
  data: unknown
) =>
  api.post(
    `/leads/${leadId}/followups`,
    data
  );

export const updateFollowupStatus = (
  id: string,
  status: string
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