import { api } from "@/services/api";

import type {
  OrganizationsResponse,
  Plan,
} from "../types/organization.types";

export interface GetOrganizationsParams {
  page?: number;
  limit?: number;
  search?: string;
  plan?: Plan | "";
  isActive?: string;
}

export const getOrganizations = async (
  params?: GetOrganizationsParams
): Promise<OrganizationsResponse> => {
  const response = await api.get(
    "/organizations",
    {
      params,
    }
  );

  return response.data.data;
};