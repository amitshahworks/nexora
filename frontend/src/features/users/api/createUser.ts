import { api } from "@/services/api";

export const createUser = (
  data: unknown
) =>
  api.post(
    "/users",
    data
  );