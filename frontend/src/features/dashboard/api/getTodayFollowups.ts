import { api } from "@/services/api";

export const getTodayFollowups = () => {
  return api.get("/dashboard/followups/today");
};