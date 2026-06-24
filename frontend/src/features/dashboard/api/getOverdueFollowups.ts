import { api } from "@/services/api";

export const getOverdueFollowups = () => {
  return api.get("/dashboard/followups/overdue");
};