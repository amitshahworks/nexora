/**
 * Retrieves the most recently created organizations for the Super Admin
 * dashboard.
 */

import { api } from "@/services/api";

import type {
  Organization,
} from "@/features/organizations/types/organization.types";

export const getRecentOrganizations =
  async (): Promise<
    Organization[]
  > => {
    const response =
      await api.get<{
        success: boolean;
        data: Organization[];
      }>(
        "/platform-dashboard/organizations/recent"
      );

    return response.data.data;
  };