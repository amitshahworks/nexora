import { api } from "@/services/api";

import type {
  CreateOrganizationFormData,
} from "../schemas/organization.schema";

export const createOrganization = (
  data: CreateOrganizationFormData
) =>
  api.post(
    "/organizations",
    data
  );