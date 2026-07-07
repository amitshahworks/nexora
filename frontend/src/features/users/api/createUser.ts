import { api } from "@/services/api";

import type {
  CreateUserFormData,
} from "../schemas/user.schema";

export const createUser = (
  data: CreateUserFormData
) =>
  api.post(
    "/users",
    data
  );