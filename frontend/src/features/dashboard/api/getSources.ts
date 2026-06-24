import { api } from "@/services/api";

export const getSources = () => {
  return api.get("/dashboard/sources");
};