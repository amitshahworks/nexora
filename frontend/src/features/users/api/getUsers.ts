import { api } from "@/services/api";

interface Params {
  page?: number;
  limit?: number;
  search?: string;
}

export const getUsers = (
  params?: Params
) =>
  api.get("/users", {
    params,
  });