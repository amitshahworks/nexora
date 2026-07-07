import { api } from "@/services/api";

import type {
  UpdateOrganizationFormData,
} from "../schemas/organization.schema";

interface UpdateOrganizationInput {
  organizationId: string;
  data: UpdateOrganizationFormData;
}

export const updateOrganization = ({
  organizationId,
  data,
}: UpdateOrganizationInput) =>
  api.patch(
    `/organizations/${organizationId}`,
    data
  );