import { api } from "@/services/api";

export const getTrends = () => {
  return api.get("/dashboard/trends");
};