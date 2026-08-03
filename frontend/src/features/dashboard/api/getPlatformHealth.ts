/**
 * Retrieves verifiable platform runtime health information for Super Admins.
 */

import {
  api,
} from "@/services/api";

export type PlatformHealthStatus =
  | "HEALTHY"
  | "DEGRADED"
  | "UNAVAILABLE";

export interface PlatformHealthService {
  status: PlatformHealthStatus;
  message: string;
}

export interface PlatformHealth {
  overallStatus:
    PlatformHealthStatus;

  services: {
    api:
      PlatformHealthService;

    database:
      PlatformHealthService;
  };

  runtime: {
    environment: string;
    uptimeSeconds: number;
    nodeVersion: string;
    checkedAt: string;
  };
}

interface PlatformHealthResponse {
  success: boolean;
  data: PlatformHealth;
}

export async function getPlatformHealth(): Promise<
  PlatformHealth
> {
  const response =
    await api.get<PlatformHealthResponse>(
      "/platform-dashboard/health"
    );

  return response.data.data;
}