import { api } from "@/services/api";

interface UpdateOrganizationStatusInput {
  organizationId: string;
  isActive: boolean;
}

export const updateOrganizationStatus = ({
  organizationId,
  isActive,
}: UpdateOrganizationStatusInput) =>
  api.patch(
    `/organizations/${organizationId}/status`,
    {
      isActive,
    }
  );