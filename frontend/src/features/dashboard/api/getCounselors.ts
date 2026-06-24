import { api } from "@/services/api";

export const getCounselors = () => {
  return api.get("/dashboard/counselors");
};