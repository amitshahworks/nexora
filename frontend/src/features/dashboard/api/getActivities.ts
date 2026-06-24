import { api } from "@/services/api";

export const getActivities = () => {
  return api.get("/dashboard/activities");
};