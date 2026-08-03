/**
 * Retrieves recent platform-level activity for Super Admin users.
 */

import {
  api,
} from "@/services/api";

export type PlatformActivityType =
  | "ORGANIZATION_CREATED"
  | "USER_CREATED";

export interface PlatformActivityItem {
  id: string;
  type: PlatformActivityType;
  title: string;
  description: string;
  createdAt: string;

  organization: {
    id: string;
    name: string;
  } | null;

  user: {
    id: string;
    name: string;
    role: string;
  } | null;
}

interface PlatformActivityResponse {
  success: boolean;
  data: PlatformActivityItem[];
}

export async function getPlatformActivity(): Promise<
  PlatformActivityItem[]
> {
  const response =
    await api.get<PlatformActivityResponse>(
      "/platform-dashboard/activity"
    );

  return response.data.data;
}