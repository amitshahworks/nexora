import { api } from "@/services/api";

export const createLead = (
  data: {
    name: string;
    email?: string;
    phone: string;
    source?: string;
    notes?: string;
  }
) =>
  api.post(
    "/leads",
    data
  );