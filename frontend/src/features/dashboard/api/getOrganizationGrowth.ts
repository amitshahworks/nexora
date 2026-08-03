/**
 * Retrieves monthly organization growth for the Super Admin dashboard.
 */

import { api } from "@/services/api";

export interface OrganizationGrowth {
  month: string;
  year: number;
  label: string;
  created: number;
  total: number;
}

interface OrganizationGrowthResponse {
  success: boolean;
  data: OrganizationGrowth[];
}

export async function getOrganizationGrowth(
  months = 6
): Promise<OrganizationGrowth[]> {
  const response =
    await api.get<OrganizationGrowthResponse>(
      "/platform-dashboard/organizations/growth",
      {
        params: {
          months,
        },
      }
    );

  return response.data.data;
}