import { api } from "@/services/api";

export const getPipeline = () => {
  return api.get("/dashboard/pipeline");
};