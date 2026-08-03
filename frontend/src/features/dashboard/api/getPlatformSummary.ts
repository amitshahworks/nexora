/**
 * Retrieves platform dashboard statistics for Super Admin users.
 */

import { api } from "@/services/api";

export interface PlatformSummary {
  organizations: {
    total: number;
    active: number;
    inactive: number;
  };

  users: {
    total: number;
  };

  leads: {
    total: number;
  };

  plans: {
    free: number;
    pro: number;
    enterprise: number;
  };
}

export async function getPlatformSummary() {
  const response = await api.get<{
    success: boolean;
    data: PlatformSummary;
  }>("/platform-dashboard/summary");

  return response.data.data;
}